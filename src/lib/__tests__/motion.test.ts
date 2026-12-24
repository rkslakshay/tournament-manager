import { describe, expect, it } from "vitest";
import { between } from "../motion";

describe("between", () => {
  it("starts and ends exactly at the two values", () => {
    expect(between(0, 37, 0)).toBe(0);
    expect(between(0, 37, 1)).toBe(37);
    expect(between(9, 4, 1)).toBe(4);
  });

  it("covers most of the way early, always in whole numbers", () => {
    expect(between(0, 100, 0.5)).toBe(88);
    expect(Number.isInteger(between(0, 7, 0.3))).toBe(true);
  });
});
