import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn()", () => {
  it("joins truthy classes and drops falsy", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });

  it("lets later Tailwind classes win conflicts (twMerge)", () => {
    expect(cn("text-sm", "text-lg")).toBe("text-lg");
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
