import { describe, expect, it } from "vitest";
import { addTeamsBody, teamName } from "@/lib/api-schemas";
import { isCleanText } from "@/lib/text";
import { REAL_NAMES } from "./real-names";

describe("isCleanText", () => {
  it.each(REAL_NAMES)("accepts %s", (name) => {
    expect(isCleanText(name)).toBe(true);
    expect(teamName.parse(name)).toBe(name);
  });

  it("accepts tabs and line breaks, which pasted text can have", () => {
    expect(isCleanText("Red\tLions\r\n")).toBe(true);
  });

  it.each([
    ["NUL", "Ants\0"],
    ["the first half of an emoji", "Ants \ud83d"],
    ["the second half", "\ude00 Ants"],
    ["the halves in the wrong order", "\ude00\ud83d"],
    ["an escape sequence", "\x1b[31mAnts"],
    ["a backspace", "Ants\b"],
    ["DEL", "Ants\x7f"],
    ["a C1 control character", "Ants\x9b"],
  ])("refuses %s", (_, name) => {
    expect(isCleanText(name)).toBe(false);
    expect(teamName.safeParse(name).success).toBe(false);
    expect(
      addTeamsBody.safeParse({ names: ["Bees", { name: "Cats", region: name }] }).success,
    ).toBe(false);
  });
});
