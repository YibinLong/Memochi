// Tests for Skeleton components - basic component export and interface tests

import { describe, it, expect } from "bun:test";
import {
  Skeleton,
  SkeletonText,
  SkeletonDeckCard,
  SkeletonCardRow,
  SkeletonStatCard,
  SkeletonDeckList,
  SkeletonCardList,
  SkeletonStatsGrid,
} from "../../components/Skeleton";

describe("Skeleton exports", () => {
  it("exports Skeleton component", () => {
    expect(typeof Skeleton).toBe("function");
  });

  it("exports SkeletonText component", () => {
    expect(typeof SkeletonText).toBe("function");
  });

  it("exports SkeletonDeckCard component", () => {
    expect(typeof SkeletonDeckCard).toBe("function");
  });

  it("exports SkeletonCardRow component", () => {
    expect(typeof SkeletonCardRow).toBe("function");
  });

  it("exports SkeletonStatCard component", () => {
    expect(typeof SkeletonStatCard).toBe("function");
  });

  it("exports SkeletonDeckList component", () => {
    expect(typeof SkeletonDeckList).toBe("function");
  });

  it("exports SkeletonCardList component", () => {
    expect(typeof SkeletonCardList).toBe("function");
  });

  it("exports SkeletonStatsGrid component", () => {
    expect(typeof SkeletonStatsGrid).toBe("function");
  });
});

describe("Skeleton component props", () => {
  it("accepts className prop", () => {
    const result = Skeleton({ className: "h-4 w-20" });
    expect(result).toBeDefined();
  });

  it("accepts animation prop", () => {
    const pulse = Skeleton({ animation: "pulse" });
    expect(pulse).toBeDefined();

    const wave = Skeleton({ animation: "wave" });
    expect(wave).toBeDefined();
  });
});

describe("SkeletonText component props", () => {
  it("accepts default props", () => {
    const result = SkeletonText({});
    expect(result).toBeDefined();
  });

  it("accepts lines prop", () => {
    const result = SkeletonText({ lines: 3 });
    expect(result).toBeDefined();
  });

  it("accepts width prop as string", () => {
    const result = SkeletonText({ width: "80%" });
    expect(result).toBeDefined();
  });

  it("accepts width prop as array", () => {
    const result = SkeletonText({ width: ["100%", "80%", "60%"] });
    expect(result).toBeDefined();
  });
});

describe("SkeletonDeckList component props", () => {
  it("accepts default props", () => {
    const result = SkeletonDeckList({});
    expect(result).toBeDefined();
  });

  it("accepts count prop", () => {
    const result = SkeletonDeckList({ count: 3 });
    expect(result).toBeDefined();
  });
});

describe("SkeletonCardList component props", () => {
  it("accepts default props", () => {
    const result = SkeletonCardList({});
    expect(result).toBeDefined();
  });

  it("accepts count prop", () => {
    const result = SkeletonCardList({ count: 5 });
    expect(result).toBeDefined();
  });
});

describe("Component renders", () => {
  it("SkeletonDeckCard renders", () => {
    const result = SkeletonDeckCard();
    expect(result).toBeDefined();
  });

  it("SkeletonCardRow renders", () => {
    const result = SkeletonCardRow();
    expect(result).toBeDefined();
  });

  it("SkeletonStatCard renders", () => {
    const result = SkeletonStatCard();
    expect(result).toBeDefined();
  });

  it("SkeletonStatsGrid renders", () => {
    const result = SkeletonStatsGrid();
    expect(result).toBeDefined();
  });
});
