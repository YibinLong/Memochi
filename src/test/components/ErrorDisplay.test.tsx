// Tests for ErrorDisplay components - basic component export and interface tests

import { describe, it, expect } from "bun:test";
import { ErrorDisplay, FullPageError, InlineError } from "../../components/ErrorDisplay";

describe("ErrorDisplay exports", () => {
  it("exports ErrorDisplay component", () => {
    expect(typeof ErrorDisplay).toBe("function");
  });

  it("exports FullPageError component", () => {
    expect(typeof FullPageError).toBe("function");
  });

  it("exports InlineError component", () => {
    expect(typeof InlineError).toBe("function");
  });
});

describe("ErrorDisplay component props", () => {
  it("accepts message prop", () => {
    const result = ErrorDisplay({ message: "Something went wrong" });
    expect(result).toBeDefined();
  });

  it("accepts title prop", () => {
    const result = ErrorDisplay({ message: "Test", title: "Custom Title" });
    expect(result).toBeDefined();
  });

  it("accepts severity prop", () => {
    const error = ErrorDisplay({ message: "Test", severity: "error" });
    expect(error).toBeDefined();

    const warning = ErrorDisplay({ message: "Test", severity: "warning" });
    expect(warning).toBeDefined();

    const info = ErrorDisplay({ message: "Test", severity: "info" });
    expect(info).toBeDefined();
  });

  it("accepts onRetry prop", () => {
    const result = ErrorDisplay({ message: "Test", onRetry: () => {} });
    expect(result).toBeDefined();
  });

  it("accepts onDismiss prop", () => {
    const result = ErrorDisplay({ message: "Test", onDismiss: () => {} });
    expect(result).toBeDefined();
  });

  it("accepts retryText prop", () => {
    const result = ErrorDisplay({
      message: "Test",
      onRetry: () => {},
      retryText: "Reload Data",
    });
    expect(result).toBeDefined();
  });

  it("accepts isRetrying prop", () => {
    const result = ErrorDisplay({
      message: "Test",
      onRetry: () => {},
      isRetrying: true,
    });
    expect(result).toBeDefined();
  });

  it("accepts details prop", () => {
    const result = ErrorDisplay({
      message: "Test",
      details: "Stack trace here",
    });
    expect(result).toBeDefined();
  });
});

describe("FullPageError component props", () => {
  it("accepts message prop", () => {
    const result = FullPageError({ message: "Page failed to load" });
    expect(result).toBeDefined();
  });

  it("accepts title prop", () => {
    const result = FullPageError({ message: "Test", title: "Loading Error" });
    expect(result).toBeDefined();
  });

  it("accepts onRetry prop", () => {
    const result = FullPageError({ message: "Test", onRetry: () => {} });
    expect(result).toBeDefined();
  });

  it("accepts isRetrying prop", () => {
    const result = FullPageError({
      message: "Test",
      onRetry: () => {},
      isRetrying: true,
    });
    expect(result).toBeDefined();
  });

  it("accepts details prop", () => {
    const result = FullPageError({
      message: "Test",
      details: "Technical details here",
    });
    expect(result).toBeDefined();
  });
});

describe("InlineError component props", () => {
  it("accepts message prop", () => {
    const result = InlineError({ message: "Field is required" });
    expect(result).toBeDefined();
  });

  it("accepts onRetry prop", () => {
    const result = InlineError({ message: "Test", onRetry: () => {} });
    expect(result).toBeDefined();
  });

  it("accepts isRetrying prop", () => {
    const result = InlineError({
      message: "Test",
      onRetry: () => {},
      isRetrying: true,
    });
    expect(result).toBeDefined();
  });
});
