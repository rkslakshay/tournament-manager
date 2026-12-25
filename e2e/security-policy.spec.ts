import { expect, test as plain, type Page } from "@playwright/test";
import { startedTournament } from "./helpers";
import { test } from "./test";

const NAMES = ["Ants", "Bees", "Cats", "Dogs"];
const LEAGUE = { format: "ROUND_ROBIN" };

const policyOf = async (page: Page, path: string) => {
  const response = await page.goto(path);
  return response!.headers()["content-security-policy"] ?? "";
};

test("pages that show what people typed run only marked scripts, with a new mark each time", async ({
  page,
  request,
}) => {
  const { slug } = await startedTournament(request, LEAGUE, NAMES);
  for (const path of [`/t/${slug}`, `/t/${slug}/admin`, "/dashboard", "/new", "/t/none"]) {
    const policy = await policyOf(page, path);
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce, path).toBeTruthy();
    expect(policy.match(/script-src [^;]*/)![0], path).not.toContain("unsafe");
    // Only a tournament's public page may be shown inside another site.
    expect(policy.includes("frame-ancestors 'none'"), path).toBe(!/^\/t\/[^/]+$/.test(path));
    expect(await policyOf(page, path), path).not.toContain(nonce!);
  }
});

test("pages made at build time have a policy too", async ({ page }) => {
  for (const path of ["/", "/privacy", "/competitions", "/competitions/premier-league"]) {
    const policy = await policyOf(page, path);
    expect(policy, path).toContain("script-src 'self' 'unsafe-inline'");
    expect(policy, path).toContain("frame-ancestors 'none'");
  }
});

test("the theme is set before the page is drawn, light and dark", async ({ page, request }) => {
  const { slug } = await startedTournament(request, LEAGUE, NAMES);
  for (const scheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`/t/${slug}`, { waitUntil: "commit" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
  }
});

// Here refusals are what is wanted.
plain("scripts that slip into a page do not run", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, LEAGUE, NAMES);
  for (const path of [adminUrl, `/t/${slug}`, "/dashboard"]) {
    await page.goto(path);
    await page.evaluate(() => {
      const holder = document.createElement("div");
      holder.innerHTML = `<img src="/none.png" onerror="window.broken = 'attribute'">`;
      const inline = document.createElement("script");
      inline.textContent = "window.broken = 'inline'";
      const foreign = document.createElement("script");
      foreign.src = "https://example.invalid/x.js";
      document.body.append(holder, inline, foreign);
    });
    const sent = await page.evaluate(() =>
      fetch("https://example.invalid/", { mode: "no-cors" }).then(
        () => "sent",
        () => "refused",
      ),
    );
    await page.waitForLoadState("networkidle");
    expect(sent, path).toBe("refused");
    expect(await page.evaluate(() => "broken" in window), path).toBe(false);
  }
});
