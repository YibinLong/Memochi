// Toast Store Tests
// Tests for Story 10.3: Toast Notifications and Feedback

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useToastStore } from "../stores/toastStore";

describe("Toast Store", () => {
  // Reset store before each test
  beforeEach(() => {
    useToastStore.setState({ toasts: [] });
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("addToast", () => {
    it("adds a toast to the store", () => {
      const { addToast } = useToastStore.getState();

      addToast("Test message", "info");

      const { toasts } = useToastStore.getState();
      expect(toasts).toHaveLength(1);
      expect(toasts[0].message).toBe("Test message");
      expect(toasts[0].type).toBe("info");
    });

    it("returns a unique toast ID", () => {
      const { addToast } = useToastStore.getState();

      const id1 = addToast("Toast 1");
      const id2 = addToast("Toast 2");

      expect(id1).toBeTruthy();
      expect(id2).toBeTruthy();
      expect(id1).not.toBe(id2);
    });

    it("auto-dismisses toast after default duration", () => {
      const { addToast } = useToastStore.getState();

      addToast("Test message");

      expect(useToastStore.getState().toasts).toHaveLength(1);

      // Fast forward past default duration (3000ms)
      vi.advanceTimersByTime(3000);

      expect(useToastStore.getState().toasts).toHaveLength(0);
    });

    it("respects custom duration", () => {
      const { addToast } = useToastStore.getState();

      addToast("Test message", "info", 5000);

      // Fast forward 3000ms - toast should still be there
      vi.advanceTimersByTime(3000);
      expect(useToastStore.getState().toasts).toHaveLength(1);

      // Fast forward remaining 2000ms
      vi.advanceTimersByTime(2000);
      expect(useToastStore.getState().toasts).toHaveLength(0);
    });

    it("limits maximum number of toasts to 5", () => {
      const { addToast } = useToastStore.getState();

      for (let i = 0; i < 7; i++) {
        addToast(`Toast ${i}`);
      }

      const { toasts } = useToastStore.getState();
      expect(toasts).toHaveLength(5);
      // Should keep the most recent 5 toasts
      expect(toasts[0].message).toBe("Toast 2");
      expect(toasts[4].message).toBe("Toast 6");
    });
  });

  describe("removeToast", () => {
    it("removes a specific toast by ID", () => {
      const { addToast, removeToast } = useToastStore.getState();

      const toastId = addToast("Test message");
      addToast("Another message");

      expect(useToastStore.getState().toasts).toHaveLength(2);

      removeToast(toastId);

      const { toasts } = useToastStore.getState();
      expect(toasts).toHaveLength(1);
      expect(toasts[0].message).toBe("Another message");
    });

    it("does nothing if toast ID not found", () => {
      const { addToast, removeToast } = useToastStore.getState();

      addToast("Test message");

      removeToast("non-existent-id");

      expect(useToastStore.getState().toasts).toHaveLength(1);
    });
  });

  describe("clearAllToasts", () => {
    it("removes all toasts", () => {
      const { addToast, clearAllToasts } = useToastStore.getState();

      addToast("Toast 1");
      addToast("Toast 2");
      addToast("Toast 3");

      expect(useToastStore.getState().toasts).toHaveLength(3);

      clearAllToasts();

      expect(useToastStore.getState().toasts).toHaveLength(0);
    });
  });

  describe("convenience methods", () => {
    it("success creates toast with success type", () => {
      const { success } = useToastStore.getState();

      success("Success message");

      const { toasts } = useToastStore.getState();
      expect(toasts[0].type).toBe("success");
      expect(toasts[0].message).toBe("Success message");
    });

    it("error creates toast with error type and longer duration", () => {
      const { error } = useToastStore.getState();

      error("Error message");

      const { toasts } = useToastStore.getState();
      expect(toasts[0].type).toBe("error");
      expect(toasts[0].duration).toBe(5000); // Errors stay longer
    });

    it("info creates toast with info type", () => {
      const { info } = useToastStore.getState();

      info("Info message");

      const { toasts } = useToastStore.getState();
      expect(toasts[0].type).toBe("info");
    });

    it("warning creates toast with warning type", () => {
      const { warning } = useToastStore.getState();

      warning("Warning message");

      const { toasts } = useToastStore.getState();
      expect(toasts[0].type).toBe("warning");
      expect(toasts[0].duration).toBe(4000); // Warnings have 4s default
    });
  });

  describe("toast properties", () => {
    it("stores createdAt timestamp", () => {
      const before = Date.now();
      const { addToast } = useToastStore.getState();

      addToast("Test message");

      const { toasts } = useToastStore.getState();
      const after = Date.now();
      // Timestamp should be between before and after
      expect(toasts[0].createdAt).toBeGreaterThanOrEqual(before);
      expect(toasts[0].createdAt).toBeLessThanOrEqual(after);
    });

    it("stores correct duration", () => {
      const { addToast } = useToastStore.getState();

      addToast("Test message", "info", 10000);

      const { toasts } = useToastStore.getState();
      expect(toasts[0].duration).toBe(10000);
    });
  });
});
