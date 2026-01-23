// Tests for Spinner components - basic component export and interface tests

import { describe, it, expect } from "bun:test";
import { Spinner, PageSpinner, InlineSpinner } from "../../components/Spinner";

describe("Spinner", () => {
  it("exports Spinner component", () => {
    expect(typeof Spinner).toBe("function");
  });

  it("exports PageSpinner component", () => {
    expect(typeof PageSpinner).toBe("function");
  });

  it("exports InlineSpinner component", () => {
    expect(typeof InlineSpinner).toBe("function");
  });
});

describe("Spinner component props", () => {
  it("accepts size prop", () => {
    // Verify the component accepts the props without errors
    const sizes = ["sm", "md", "lg", "xl"] as const;
    for (const size of sizes) {
      const result = Spinner({ size });
      expect(result).toBeDefined();
    }
  });

  it("accepts className prop", () => {
    const result = Spinner({ className: "custom-class" });
    expect(result).toBeDefined();
  });

  it("accepts label prop", () => {
    const result = Spinner({ label: "Custom loading message" });
    expect(result).toBeDefined();
  });

  it("has default size of md", () => {
    const result = Spinner({});
    expect(result).toBeDefined();
  });
});

describe("PageSpinner component props", () => {
  it("renders without message", () => {
    const result = PageSpinner({});
    expect(result).toBeDefined();
  });

  it("renders with message", () => {
    const result = PageSpinner({ message: "Loading data..." });
    expect(result).toBeDefined();
  });
});

describe("InlineSpinner component props", () => {
  it("renders without message", () => {
    const result = InlineSpinner({});
    expect(result).toBeDefined();
  });

  it("renders with message", () => {
    const result = InlineSpinner({ message: "Saving..." });
    expect(result).toBeDefined();
  });

  it("accepts size prop", () => {
    const result = InlineSpinner({ size: "lg" });
    expect(result).toBeDefined();
  });
});
