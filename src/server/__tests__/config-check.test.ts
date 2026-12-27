import { describe, expect, it } from "vitest";
import { operatorContact } from "@/lib/operator";
import { configProblems } from "@/server/config-check";

const good = {
  VERCEL: "1",
  DATABASE_URL: "postgresql://x",
  NEXT_PUBLIC_SITE_URL: "https://podium.example",
  OPERATOR_CONTACT: "me@club.example",
};

describe("the check of the settings at the start", () => {
  it("finds nothing wrong with good ones, or with a computer at home", () => {
    expect(configProblems(good)).toEqual([]);
    expect(configProblems({ ...good, CREATE_CODE: "spring-pilot" })).toEqual([]);
    expect(configProblems({ DATABASE_URL: "file:./dev.db" })).toEqual([]);
  });

  it.each([
    ["DATABASE_URL", undefined],
    ["CREATE_CODE", "short"],
    ["CREATE_CODE", "spring-pilot "],
    ["RATE_LIMIT_CREATE_PER_HOUR", "many"],
    ["RATE_LIMIT_SIGN_UPS_PER_HOUR", "0"],
    ["NEXT_PUBLIC_SITE_URL", "http://podium.example"],
    ["OPERATOR_CONTACT", undefined],
    ["OPERATOR_CONTACT", "javascript:alert(1)"],
  ])("names %s when it is %s, but never the value", (name, value) => {
    const problems = configProblems({ ...good, [name]: value });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^${name} `));
    if (value && value.length > 1) expect(problems[0]).not.toContain(value.trim());
  });
});

describe("the contact of the operator", () => {
  it("is an email or https address and nothing else", () => {
    expect(operatorContact("https://club.example/help")?.href).toBe("https://club.example/help");
    for (const wrong of [undefined, "", "me", "http://club.example", "a@b.c?subject=x", "a b@c.de"])
      expect(operatorContact(wrong)).toBeNull();
  });
});
