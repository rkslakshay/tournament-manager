import { expect, test, type Page } from "@playwright/test";
import { openSection, startedTournament } from "./helpers";

const TEAMS = ["Ants", "Bees", "Cats", "Dogs"];
/** Animations that move or show something right now. Endless ones are the dot of a live match. */
const running = (page: Page) =>
  page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === "running" && a.timeline).length,
  );

test("with less motion asked for, nothing moves and everything is there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "From first whistle to the podium.",
  );
  expect(await running(page)).toBe(0);
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("heading", { name: "Demo tournaments" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { name: "Demo tournaments" })).toBeVisible();
  expect(await running(page)).toBe(0);
});

test("the theme can be switched again at once, and leaves nothing behind", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const html = page.locator("html");
  const button = page.getByRole("button", { name: "Switch between light and dark" });
  await button.click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await button.evaluate((b: HTMLElement) => {
    b.click();
    b.click();
  });
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).not.toHaveAttribute("data-switching");
});

test("a result moves the rows of the table and says which way", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, TEAMS);
  const token = decodeURIComponent(adminUrl.split("token=")[1] ?? "");
  await page.goto(`/t/${slug}`);
  await expect(page.locator("[data-live-mode=live]")).toBeVisible();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(4);
  await expect(page.locator("[data-moved]")).toHaveCount(0);

  const view = await (await request.get(`/api/t/${slug}`)).json();
  const last = await rows.last().getAttribute("data-move");
  const match = view.stages[0].matches.find(
    (m: { homeTeamId: string; awayTeamId: string }) =>
      m.homeTeamId === last || m.awayTeamId === last,
  );
  const home = match.homeTeamId === last;
  const saved = await request.put(`/api/t/${slug}/matches/${match.id}/result`, {
    headers: { authorization: `Bearer ${token}` },
    data: { homeScore: home ? 3 : 0, awayScore: home ? 0 : 3, expectedVersion: match.version },
  });
  expect(saved.ok()).toBe(true);
  // The team that was last leads now, and the one it beat is last.
  await expect(rows.first()).toHaveAttribute("data-move", last ?? "");
  await expect(rows.first()).toHaveAttribute("data-moved", "up");
  await expect(rows.last()).toHaveAttribute("data-moved", "down");
  await expect(page.locator("[data-moved]")).toHaveCount(0, { timeout: 10_000 });
});

test("a message can be sent away, and a closing question keeps its words", async ({
  page,
  request,
}) => {
  const { adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, TEAMS);
  await page.goto(adminUrl);
  await openSection(page, "Results");
  const form = page.getByRole("form").first();
  await form.getByRole("spinbutton").nth(0).fill("2");
  await form.getByRole("spinbutton").nth(1).fill("1");
  await form.getByRole("button", { name: "Save" }).click();
  const message = page.getByRole("status").filter({ hasText: "Result saved" });
  await expect(message).toBeVisible();
  await page.getByRole("button", { name: "Dismiss message" }).click();
  await expect(message).toHaveCount(0);

  await page.getByRole("button", { name: "Forfeit…" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
});
