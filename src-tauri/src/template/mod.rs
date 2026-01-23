// Template rendering engine for Anki-compatible card templates
// Supports: {{FieldName}}, {{FrontSide}}, {{cloze:FieldName}}, {{#FieldName}}...{{/FieldName}}

use crate::db::models::FieldDefinition;
use regex_lite::Regex;
use std::collections::HashMap;

/// Context for rendering templates
pub struct RenderContext<'a> {
    /// Field definitions (name and order)
    pub fields: &'a [FieldDefinition],
    /// Field values in order matching fields
    pub field_values: &'a [String],
    /// For back template: the rendered front side
    pub front_side: Option<&'a str>,
    /// For cloze cards: which cloze number to reveal (1-based)
    pub cloze_ordinal: Option<i32>,
}

/// Renders an Anki-compatible template with field substitution
///
/// Supports:
/// - {{FieldName}} - Basic field substitution
/// - {{FrontSide}} - Insert rendered front template (for back templates)
/// - {{cloze:FieldName}} - Cloze deletion rendering
/// - {{#FieldName}}...{{/FieldName}} - Conditional sections (show if field non-empty)
/// - {{^FieldName}}...{{/FieldName}} - Inverted conditional (show if field empty)
pub fn render_template(template: &str, context: &RenderContext) -> String {
    let mut result = template.to_string();

    // Build field value map for easy lookup
    let field_map: HashMap<String, String> = context
        .fields
        .iter()
        .zip(context.field_values.iter())
        .map(|(def, val)| (def.name.to_lowercase(), val.clone()))
        .collect();

    // 1. Process conditional sections first (they can contain other placeholders)
    result = process_conditionals(&result, &field_map);

    // 2. Process cloze deletions
    result = process_cloze(&result, &field_map, context.cloze_ordinal);

    // 3. Replace {{FrontSide}} placeholder
    if let Some(front_side) = context.front_side {
        result = result.replace("{{FrontSide}}", front_side);
        // Case-insensitive replacement
        let re = Regex::new(r"(?i)\{\{FrontSide\}\}").unwrap();
        result = re.replace_all(&result, front_side).to_string();
    }

    // 4. Replace basic field placeholders {{FieldName}}
    result = process_field_substitution(&result, &field_map);

    result
}

/// Process conditional sections: {{#FieldName}}...{{/FieldName}} and {{^FieldName}}...{{/FieldName}}
fn process_conditionals(template: &str, field_map: &HashMap<String, String>) -> String {
    let mut result = template.to_string();

    // Process positive conditionals: {{#FieldName}}content{{/FieldName}}
    result = process_conditional_type(&result, field_map, '#', false);

    // Process inverted conditionals: {{^FieldName}}content{{/FieldName}}
    result = process_conditional_type(&result, field_map, '^', true);

    result
}

/// Process a specific type of conditional (positive # or inverted ^)
fn process_conditional_type(
    template: &str,
    field_map: &HashMap<String, String>,
    marker: char,
    inverted: bool,
) -> String {
    let mut result = template.to_string();

    // Find opening tags like {{#FieldName}} or {{^FieldName}}
    // The pattern needs to match exactly: {{ + marker + word + }}
    let open_pattern = format!(r"\{{\{{{}(\w+)\}}\}}", regex_lite::escape(&marker.to_string()));
    let open_re = Regex::new(&open_pattern).unwrap();

    // Keep processing until no more matches (handles nested/multiple conditionals)
    loop {
        let Some(caps) = open_re.captures(&result) else {
            break;
        };

        let full_match = caps.get(0).unwrap();
        let field_name = caps.get(1).unwrap().as_str();
        let start_pos = full_match.start();
        let after_open = full_match.end();

        // Find the matching closing tag {{/FieldName}}
        let close_tag = format!("{{{{/{}}}}}", field_name);
        let Some(close_pos) = result[after_open..].find(&close_tag) else {
            // No matching close tag, leave as-is and continue
            break;
        };

        let content_end = after_open + close_pos;
        let close_end = content_end + close_tag.len();
        let content = &result[after_open..content_end];

        // Check if field is empty
        let field_value = field_map
            .get(&field_name.to_lowercase())
            .map(|s| s.as_str())
            .unwrap_or("");
        let is_empty = is_field_empty(field_value);

        // Determine what to replace with
        let replacement = if inverted {
            // Inverted: show content if empty
            if is_empty { content } else { "" }
        } else {
            // Normal: show content if non-empty
            if is_empty { "" } else { content }
        };

        // Replace the entire conditional block
        result = format!("{}{}{}", &result[..start_pos], replacement, &result[close_end..]);
    }

    result
}

/// Check if a field value is considered "empty"
/// A field is empty if it's blank or contains only whitespace/HTML tags
fn is_field_empty(value: &str) -> bool {
    if value.is_empty() {
        return true;
    }

    // Strip HTML tags and check if anything remains
    let tag_re = Regex::new(r"<[^>]*>").unwrap();
    let stripped = tag_re.replace_all(value, "").trim().to_string();
    stripped.is_empty()
}

/// Process basic field substitution: {{FieldName}}
fn process_field_substitution(template: &str, field_map: &HashMap<String, String>) -> String {
    // Match all {{word}} patterns
    let field_re = Regex::new(r"\{\{(\w+)\}\}").unwrap();

    field_re
        .replace_all(template, |caps: &regex_lite::Captures| {
            let field_name = caps.get(1).unwrap().as_str();
            let lower_name = field_name.to_lowercase();

            // Skip special placeholders (FrontSide is already processed)
            if lower_name == "frontside" {
                return caps.get(0).unwrap().as_str().to_string();
            }

            // Look up the field value
            field_map
                .get(&lower_name)
                .cloned()
                .unwrap_or_else(String::new)
        })
        .to_string()
}

/// Process cloze deletions: {{cloze:FieldName}}
fn process_cloze(
    template: &str,
    field_map: &HashMap<String, String>,
    cloze_ordinal: Option<i32>,
) -> String {
    let cloze_field_re = Regex::new(r"(?i)\{\{cloze:(\w+)\}\}").unwrap();

    cloze_field_re
        .replace_all(template, |caps: &regex_lite::Captures| {
            let field_name = caps.get(1).unwrap().as_str().to_lowercase();
            let field_value = field_map.get(&field_name).map(|s| s.as_str()).unwrap_or("");

            if field_value.is_empty() {
                String::new()
            } else {
                render_cloze_field(field_value, cloze_ordinal)
            }
        })
        .to_string()
}

/// Render a field value containing cloze deletions
pub fn render_cloze_field(field_value: &str, active_ordinal: Option<i32>) -> String {
    // Match cloze patterns: {{c1::answer}} or {{c1::answer::hint}}
    let cloze_re = Regex::new(r"\{\{c(\d+)::([^}:]+)(?:::([^}]+))?\}\}").unwrap();

    cloze_re
        .replace_all(field_value, |caps: &regex_lite::Captures| {
            let ordinal: i32 = caps.get(1).unwrap().as_str().parse().unwrap_or(1);
            let answer = caps.get(2).unwrap().as_str();
            let hint = caps.get(3).map(|m| m.as_str()).unwrap_or("");

            match active_ordinal {
                None => {
                    // No active ordinal = question side, hide all clozes
                    render_cloze_hidden(hint, ordinal)
                }
                Some(active) if ordinal == active => {
                    // This is the active cloze - show the answer
                    render_cloze_revealed(answer, ordinal)
                }
                Some(_) => {
                    // Not the active cloze - show it revealed (context)
                    render_cloze_context(answer, ordinal)
                }
            }
        })
        .to_string()
}

/// Render a hidden cloze (question side)
fn render_cloze_hidden(hint: &str, ordinal: i32) -> String {
    let display_text = if hint.is_empty() { "..." } else { hint };
    format!(
        r#"<span class="cloze cloze-hidden" data-cloze="{}">[{}]</span>"#,
        ordinal, display_text
    )
}

/// Render a revealed cloze (answer side - the active cloze)
fn render_cloze_revealed(answer: &str, ordinal: i32) -> String {
    format!(
        r#"<span class="cloze cloze-revealed" data-cloze="{}">{}</span>"#,
        ordinal, answer
    )
}

/// Render a context cloze (answer side - not the active cloze, shown for context)
fn render_cloze_context(answer: &str, ordinal: i32) -> String {
    format!(
        r#"<span class="cloze cloze-context" data-cloze="{}">{}</span>"#,
        ordinal, answer
    )
}

/// Extract all cloze ordinals from a field value
pub fn extract_cloze_ordinals(field_value: &str) -> Vec<i32> {
    let cloze_re = Regex::new(r"\{\{c(\d+)::").unwrap();
    let mut ordinals: Vec<i32> = cloze_re
        .captures_iter(field_value)
        .filter_map(|cap| cap.get(1).and_then(|m| m.as_str().parse().ok()))
        .collect();

    ordinals.sort();
    ordinals.dedup();
    ordinals
}

/// Render a complete card (front and back)
pub fn render_card(
    qfmt: &str,
    afmt: &str,
    fields: &[FieldDefinition],
    field_values: &[String],
    cloze_ordinal: Option<i32>,
) -> (String, String) {
    // Render front side
    let front = render_template(
        qfmt,
        &RenderContext {
            fields,
            field_values,
            front_side: None,
            cloze_ordinal: None, // Question side hides all clozes
        },
    );

    // Render back side with front side available for {{FrontSide}}
    let back = render_template(
        afmt,
        &RenderContext {
            fields,
            field_values,
            front_side: Some(&front),
            cloze_ordinal, // Answer side reveals the active cloze
        },
    );

    (front, back)
}

/// Apply CSS styling to rendered card content
pub fn apply_card_styling(content: &str, css: &str, is_dark_mode: bool) -> String {
    let mode_class = if is_dark_mode { "nightMode" } else { "" };
    format!(
        r#"<style>{}</style>
<div class="card {}">
  {}
</div>"#,
        css, mode_class, content
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_fields() -> Vec<FieldDefinition> {
        vec![
            FieldDefinition {
                name: "Front".to_string(),
                ord: 0,
            },
            FieldDefinition {
                name: "Back".to_string(),
                ord: 1,
            },
        ]
    }

    #[test]
    fn test_basic_field_substitution() {
        let fields = make_fields();
        let values = vec!["Hello".to_string(), "World".to_string()];

        let result = render_template(
            "{{Front}} {{Back}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: None,
            },
        );

        assert_eq!(result, "Hello World");
    }

    #[test]
    fn test_case_insensitive_field() {
        let fields = make_fields();
        let values = vec!["Hello".to_string(), "World".to_string()];

        let result = render_template(
            "{{front}} {{BACK}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: None,
            },
        );

        assert_eq!(result, "Hello World");
    }

    #[test]
    fn test_frontside_substitution() {
        let fields = make_fields();
        let values = vec!["Question".to_string(), "Answer".to_string()];

        let result = render_template(
            "{{FrontSide}}<hr>{{Back}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: Some("Question"),
                cloze_ordinal: None,
            },
        );

        assert_eq!(result, "Question<hr>Answer");
    }

    #[test]
    fn test_positive_conditional() {
        let fields = make_fields();
        let values = vec!["Hello".to_string(), "".to_string()];

        let result = render_template(
            "{{#Front}}Has front{{/Front}}{{#Back}}Has back{{/Back}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: None,
            },
        );

        assert_eq!(result, "Has front");
    }

    #[test]
    fn test_inverted_conditional() {
        let fields = make_fields();
        let values = vec!["Hello".to_string(), "".to_string()];

        let result = render_template(
            "{{^Front}}No front{{/Front}}{{^Back}}No back{{/Back}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: None,
            },
        );

        assert_eq!(result, "No back");
    }

    #[test]
    fn test_cloze_question_side() {
        let fields = vec![FieldDefinition {
            name: "Text".to_string(),
            ord: 0,
        }];
        let values = vec!["The capital of {{c1::France}} is {{c2::Paris}}.".to_string()];

        let result = render_template(
            "{{cloze:Text}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: None,
            },
        );

        assert!(result.contains("[...]"));
        assert!(result.contains("cloze-hidden"));
    }

    #[test]
    fn test_cloze_answer_side() {
        let fields = vec![FieldDefinition {
            name: "Text".to_string(),
            ord: 0,
        }];
        let values = vec!["The capital of {{c1::France}} is {{c2::Paris}}.".to_string()];

        let result = render_template(
            "{{cloze:Text}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: Some(1),
            },
        );

        assert!(result.contains("France"));
        assert!(result.contains("cloze-revealed"));
        assert!(result.contains("Paris")); // Context cloze
        assert!(result.contains("cloze-context"));
    }

    #[test]
    fn test_cloze_with_hint() {
        let fields = vec![FieldDefinition {
            name: "Text".to_string(),
            ord: 0,
        }];
        let values = vec!["The capital of {{c1::France::country}} is Paris.".to_string()];

        let result = render_template(
            "{{cloze:Text}}",
            &RenderContext {
                fields: &fields,
                field_values: &values,
                front_side: None,
                cloze_ordinal: None,
            },
        );

        assert!(result.contains("[country]"));
    }

    #[test]
    fn test_extract_cloze_ordinals() {
        let text = "{{c1::one}} and {{c2::two}} and {{c1::another one}}";
        let ordinals = extract_cloze_ordinals(text);
        assert_eq!(ordinals, vec![1, 2]);
    }

    #[test]
    fn test_render_card() {
        let fields = make_fields();
        let values = vec!["Question".to_string(), "Answer".to_string()];

        let (front, back) = render_card(
            "{{Front}}",
            "{{FrontSide}}<hr>{{Back}}",
            &fields,
            &values,
            None,
        );

        assert_eq!(front, "Question");
        assert_eq!(back, "Question<hr>Answer");
    }

    #[test]
    fn test_is_field_empty() {
        assert!(is_field_empty(""));
        assert!(is_field_empty("   "));
        assert!(is_field_empty("<br>"));
        assert!(is_field_empty("<div></div>"));
        assert!(is_field_empty("  <p>  </p>  "));
        assert!(!is_field_empty("hello"));
        assert!(!is_field_empty("<p>hello</p>"));
    }

    #[test]
    fn test_apply_card_styling() {
        let result = apply_card_styling("content", ".card { color: black; }", false);
        assert!(result.contains("<style>.card { color: black; }</style>"));
        assert!(result.contains("content"));
        assert!(!result.contains("nightMode"));

        let dark_result = apply_card_styling("content", "", true);
        assert!(dark_result.contains("nightMode"));
    }
}
