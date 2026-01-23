// Tests for ErrorBoundary component - basic component export tests

import { describe, it, expect } from "bun:test";
import { ErrorBoundary, withErrorBoundary } from "../../components/ErrorBoundary";

describe("ErrorBoundary", () => {
  it("exports ErrorBoundary component", () => {
    expect(typeof ErrorBoundary).toBe("function");
  });

  it("exports withErrorBoundary HOC", () => {
    expect(typeof withErrorBoundary).toBe("function");
  });
});

describe("withErrorBoundary HOC", () => {
  it("returns a function component", () => {
    const TestComponent = () => null;
    const Wrapped = withErrorBoundary(TestComponent);
    expect(typeof Wrapped).toBe("function");
  });

  it("accepts optional fallback parameter", () => {
    const TestComponent = () => null;
    const fallback = "Error fallback" as unknown as React.ReactNode;
    const Wrapped = withErrorBoundary(TestComponent, fallback);
    expect(typeof Wrapped).toBe("function");
  });
});

describe("ErrorBoundary class structure", () => {
  it("is a React component class", () => {
    // ErrorBoundary is a class component
    expect(ErrorBoundary.prototype).toBeDefined();
    expect(ErrorBoundary.prototype.render).toBeDefined();
  });

  it("has static getDerivedStateFromError", () => {
    expect(typeof ErrorBoundary.getDerivedStateFromError).toBe("function");
  });
});
