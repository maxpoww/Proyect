import { describe, expect, it } from "vitest";
import { PayloadSchema } from "./route";

describe("waitlist PayloadSchema", () => {
  it("accepts a valid email", () => {
    const result = PayloadSchema.safeParse({ email: "user@example.com" });
    expect(result.success).toBe(true);
  });

  it("rejects malformed email", () => {
    const result = PayloadSchema.safeParse({ email: "not-an-email" });
    expect(result.success).toBe(false);
  });

  it("rejects email longer than 254 chars", () => {
    const longLocal = "x".repeat(250);
    const result = PayloadSchema.safeParse({ email: `${longLocal}@a.co` });
    expect(result.success).toBe(false);
  });

  it("rejects empty payload", () => {
    const result = PayloadSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
