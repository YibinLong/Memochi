import { describe, expect, it } from "bun:test";

describe("Example Test Suite", () => {
  it("should pass a basic test", () => {
    expect(1 + 1).toBe(2);
  });

  it("should handle strings", () => {
    const greeting = "Hello, Memochi!";
    expect(greeting).toContain("Memochi");
  });

  it("should work with arrays", () => {
    const cards = ["card1", "card2", "card3"];
    expect(cards).toHaveLength(3);
    expect(cards[0]).toBe("card1");
  });
});
