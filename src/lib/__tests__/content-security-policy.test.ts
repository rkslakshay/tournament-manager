import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { contentSecurityPolicy, THEME_SCRIPT_HASH } from "../content-security-policy";
import { THEME_SCRIPT } from "../theme";

it("allows the theme script as it is now", () => {
  const hash = createHash("sha256").update(THEME_SCRIPT).digest("base64");
  expect(THEME_SCRIPT_HASH).toBe(`sha256-${hash}`);
});

it("allows unmarked inline scripts only where no nonce is possible", () => {
  const strict = contentSecurityPolicy({ nonce: "abc" });
  expect(strict).toContain(`script-src 'self' 'nonce-abc' '${THEME_SCRIPT_HASH}';`);
  expect(contentSecurityPolicy()).toContain("script-src 'self' 'unsafe-inline';");
});

it("refuses frames unless asked", () => {
  expect(contentSecurityPolicy()).toContain("frame-ancestors 'none'");
  expect(contentSecurityPolicy({ nonce: "abc", framable: true })).not.toContain("frame-ancestors");
});
