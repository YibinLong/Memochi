// Performance monitoring and profiling module

use std::time::{Duration, Instant};
use std::sync::atomic::{AtomicBool, Ordering};
use std::collections::HashMap;

/// Global flag to enable/disable performance logging
static PERF_LOGGING_ENABLED: AtomicBool = AtomicBool::new(false);

/// Enable performance logging
pub fn enable_performance_logging() {
    PERF_LOGGING_ENABLED.store(true, Ordering::Relaxed);
}

/// Disable performance logging
pub fn disable_performance_logging() {
    PERF_LOGGING_ENABLED.store(false, Ordering::Relaxed);
}

/// Check if performance logging is enabled
pub fn is_performance_logging_enabled() -> bool {
    PERF_LOGGING_ENABLED.load(Ordering::Relaxed)
}

/// Performance timer for measuring operation durations
pub struct PerfTimer {
    name: String,
    start: Instant,
    log_threshold_ms: Option<u64>,
}

impl PerfTimer {
    /// Create a new performance timer with a name
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_string(),
            start: Instant::now(),
            log_threshold_ms: None,
        }
    }

    /// Create a timer that only logs if duration exceeds threshold
    pub fn with_threshold(name: &str, threshold_ms: u64) -> Self {
        Self {
            name: name.to_string(),
            start: Instant::now(),
            log_threshold_ms: Some(threshold_ms),
        }
    }

    /// Get elapsed duration
    pub fn elapsed(&self) -> Duration {
        self.start.elapsed()
    }

    /// Get elapsed milliseconds
    pub fn elapsed_ms(&self) -> u128 {
        self.start.elapsed().as_millis()
    }

    /// Get elapsed microseconds
    pub fn elapsed_us(&self) -> u128 {
        self.start.elapsed().as_micros()
    }

    /// Log the elapsed time (if logging is enabled and threshold met)
    pub fn log(&self) {
        if !is_performance_logging_enabled() {
            return;
        }

        let elapsed_ms = self.elapsed_ms();

        if let Some(threshold) = self.log_threshold_ms {
            if elapsed_ms < threshold as u128 {
                return;
            }
        }

        eprintln!("[PERF] {}: {}ms", self.name, elapsed_ms);
    }

    /// Finish timing and return the duration in milliseconds
    pub fn finish(self) -> u128 {
        let elapsed = self.elapsed_ms();
        self.log();
        elapsed
    }
}

impl Drop for PerfTimer {
    fn drop(&mut self) {
        // Auto-log on drop if we haven't already
    }
}

/// Performance metrics aggregator
#[derive(Debug, Default)]
pub struct PerfMetrics {
    pub metrics: HashMap<String, MetricStats>,
}

#[derive(Debug, Clone)]
pub struct MetricStats {
    pub count: u64,
    pub total_ms: f64,
    pub min_ms: f64,
    pub max_ms: f64,
    pub avg_ms: f64,
}

impl Default for MetricStats {
    fn default() -> Self {
        Self {
            count: 0,
            total_ms: 0.0,
            min_ms: f64::MAX,
            max_ms: 0.0,
            avg_ms: 0.0,
        }
    }
}

impl PerfMetrics {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn record(&mut self, name: &str, duration_ms: f64) {
        let stats = self.metrics.entry(name.to_string()).or_default();
        stats.count += 1;
        stats.total_ms += duration_ms;
        stats.min_ms = stats.min_ms.min(duration_ms);
        stats.max_ms = stats.max_ms.max(duration_ms);
        stats.avg_ms = stats.total_ms / stats.count as f64;
    }

    pub fn get_report(&self) -> String {
        let mut report = String::from("=== Performance Report ===\n");

        let mut entries: Vec<_> = self.metrics.iter().collect();
        entries.sort_by(|a, b| b.1.total_ms.partial_cmp(&a.1.total_ms).unwrap());

        for (name, stats) in entries {
            report.push_str(&format!(
                "{}: count={}, total={:.2}ms, avg={:.2}ms, min={:.2}ms, max={:.2}ms\n",
                name, stats.count, stats.total_ms, stats.avg_ms, stats.min_ms, stats.max_ms
            ));
        }

        report
    }
}

/// Macro for easy performance timing
#[macro_export]
macro_rules! perf_time {
    ($name:expr, $block:expr) => {{
        let _timer = $crate::performance::PerfTimer::new($name);
        let result = $block;
        _timer.finish();
        result
    }};
}

/// Macro for timing with a threshold (only log if exceeds)
#[macro_export]
macro_rules! perf_time_threshold {
    ($name:expr, $threshold_ms:expr, $block:expr) => {{
        let _timer = $crate::performance::PerfTimer::with_threshold($name, $threshold_ms);
        let result = $block;
        _timer.finish();
        result
    }};
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::thread;

    #[test]
    fn test_perf_timer() {
        let timer = PerfTimer::new("test_operation");
        thread::sleep(Duration::from_millis(10));
        let elapsed = timer.elapsed_ms();
        assert!(elapsed >= 10, "Expected at least 10ms, got {}ms", elapsed);
    }

    #[test]
    fn test_perf_metrics() {
        let mut metrics = PerfMetrics::new();
        metrics.record("operation_a", 10.0);
        metrics.record("operation_a", 20.0);
        metrics.record("operation_b", 5.0);

        let stats_a = metrics.metrics.get("operation_a").unwrap();
        assert_eq!(stats_a.count, 2);
        assert_eq!(stats_a.total_ms, 30.0);
        assert_eq!(stats_a.avg_ms, 15.0);
        assert_eq!(stats_a.min_ms, 10.0);
        assert_eq!(stats_a.max_ms, 20.0);
    }

    #[test]
    fn test_logging_toggle() {
        disable_performance_logging();
        assert!(!is_performance_logging_enabled());

        enable_performance_logging();
        assert!(is_performance_logging_enabled());

        disable_performance_logging();
        assert!(!is_performance_logging_enabled());
    }
}
