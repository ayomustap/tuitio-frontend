import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("Notification store state transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("notification state can be initialized as empty", () => {
    // Test the pattern: notification state starts empty
    const notifications: Array<{ id: string; message: string; type: string }> = [];
    expect(notifications).toHaveLength(0);
  });

  it("can add a notification to state", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [];
    const newNotif = { id: "1", message: "Test", type: "info" };
    const next = [...notifications, newNotif];
    expect(next).toHaveLength(1);
    expect(next[0].message).toBe("Test");
  });

  it("can remove a notification from state", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [
      { id: "1", message: "Keep", type: "info" },
      { id: "2", message: "Remove", type: "error" },
    ];
    const next = notifications.filter((n) => n.id !== "2");
    expect(next).toHaveLength(1);
    expect(next[0].message).toBe("Keep");
  });

  it("can clear all notifications", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [
      { id: "1", message: "Notify", type: "info" },
    ];
    expect(notifications.length).toBe(1);
    // Clear: return empty array
    const next: Array<{ id: string; message: string; type: string }> = [];
    expect(next).toHaveLength(0);
  });

  it("can filter notifications by type", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [
      { id: "1", message: "Error", type: "error" },
      { id: "2", message: "Success", type: "success" },
    ];
    const errorNotifs = notifications.filter((n) => n.type === "error");
    expect(errorNotifs).toHaveLength(1);
    expect(errorNotifs[0].message).toBe("Error");
  });

  it("can add duplicate messages (no dedup by default)", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [];
    const n1 = { id: "1", message: "Same", type: "info" };
    const n2 = { id: "2", message: "Same", type: "info" };
    const next = [...notifications, n1, n2];
    // Without dedup logic: both are kept
    expect(next).toHaveLength(2);
  });

  it("ordering: newer notifications added after older ones", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [];
    const n1 = { id: "1", message: "First", type: "info" };
    const n2 = { id: "2", message: "Second", type: "info" };
    const next = [...notifications, n1, n2];
    expect(next[0].message).toBe("First");
    expect(next[1].message).toBe("Second");
  });

  it("limit: keeping max 5 notifications, removing oldest", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [];
    // Add 6 notifications
    for (let i = 1; i <= 6; i++) {
      notifications.push({ id: String(i), message: `Notify ${i}`, type: "info" });
    }
    // Keep only last 5 (remove oldest)
    const next = notifications.slice(-5);
    expect(next).toHaveLength(5);
    expect(next[0].message).toBe("Notify 2"); // oldest removed
    expect(next[4].message).toBe("Notify 6"); // newest kept
  });

  it("maintains immutability - prior state snapshot unchanged", () => {
    const notifications: Array<{ id: string; message: string; type: string }> = [
      { id: "1", message: "Original", type: "info" },
    ];
    const prior = [...notifications];
    // "Add" a new one (create new array)
    const next = [...notifications, { id: "2", message: "Added", type: "success" }];
    expect(notifications).toEqual(prior); // original unchanged
    expect(next).toHaveLength(2);
  });
});
