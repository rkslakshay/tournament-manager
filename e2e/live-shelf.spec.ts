import { expect, test, type APIRequestContext, type Locator, type Page } from "./test";
import { startedTournament } from "./helpers";

/** The dashboard of a device that manages `count` tournaments, each with a live match. */
async function dashboardWithLive(page: Page, request: APIRequestContext, count: number) {
  for (let i = 0; i < count; i++) {
    const { slug, headers, adminUrl } = await startedTournament(
      request,
      { format: "ROUND_ROBIN" },
      ["Ants", "Bees"],
    );
    const view = await (await request.get(`/api/t/${slug}`)).json();
    const live = await request.put(
      `/api/t/${slug}/matches/${view.stages[0].matches[0].id}/status`,
      { headers, data: { status: "LIVE" } },
    );
    expect(live.ok()).toBe(true);
    await page.goto(adminUrl);
    await expect(page.getByText("You are managing this tournament")).toBeVisible();
  }
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Live now" })).toBeVisible();
}

const shelfOf = (page: Page) =>
  page.getByRole("list", { name: "Live now, scroll sideways for more" });

/** Which cards are completely in view. */
const inView = (shelf: Locator) =>
  shelf.evaluate((list) => {
    const frame = list.getBoundingClientRect();
    return [...list.children].flatMap((card, i) => {
      const { left, right } = card.getBoundingClientRect();
      return left >= frame.left - 1 && right <= frame.right + 1 ? [i] : [];
    });
  });

/** Where a list or the page rests: in one place for a quarter of a second, if it is pulled back. */
const rest = (scroller: Locator, side: "scrollLeft" | "scrollTop" = "scrollLeft") =>
  scroller.evaluate(
    (list, side) =>
      new Promise<number>((resolve) => {
        let at = list[side];
        let since = performance.now();
        const look = (now: number) => {
          if (list[side] !== at) [at, since] = [list[side], now];
          if (now - since > 250) resolve(at);
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
    side,
  );

for (const reducedMotion of ["no-preference", "reduce"] as const)
  test(`arrow keys move through the live matches of a phone, card by card (motion: ${reducedMotion})`, async ({
    page,
    request,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 320, height: 667 });
    await dashboardWithLive(page, request, 3);
    const shelf = shelfOf(page);
    await expect(shelf).toHaveAttribute("tabindex", "0");
    await shelf.focus();
    await expect(shelf).toBeFocused();

    // Before the first there is nothing.
    await page.keyboard.press("ArrowLeft");
    expect(await rest(shelf)).toBe(0);
    expect(await inView(shelf)).toEqual([0]);

    for (const card of [1, 2]) {
      await page.keyboard.press("ArrowRight");
      expect(await rest(shelf)).toBeGreaterThan(0);
      expect(await inView(shelf)).toEqual([card]);
    }
    // After the last neither, and it does not start again.
    const end = await rest(shelf);
    await page.keyboard.press("ArrowRight");
    expect(await rest(shelf)).toBe(end);
    expect(await inView(shelf)).toEqual([2]);

    for (const card of [1, 0]) {
      await page.keyboard.press("ArrowLeft");
      await rest(shelf);
      expect(await inView(shelf)).toEqual([card]);
    }
    await expect(shelf).toBeFocused();
    const outline = await shelf.evaluate((e) => {
      const { outlineStyle, outlineWidth } = getComputedStyle(e);
      return { outlineStyle, wide: parseFloat(outlineWidth) >= 2 };
    });
    expect(outline).toEqual({ outlineStyle: "solid", wide: true });
  });

test("up and down still move the page, not the live matches", async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 500 });
  await dashboardWithLive(page, request, 2);
  const shelf = shelfOf(page);
  await shelf.focus();
  await page.keyboard.press("ArrowRight");
  const sideways = await rest(shelf);
  expect(sideways).toBeGreaterThan(0);
  const whole = page.locator("html");
  await page.evaluate(() => window.scrollTo(0, 100));
  const start = await rest(whole, "scrollTop");
  await page.keyboard.press("ArrowDown");
  const lower = await rest(whole, "scrollTop");
  expect(lower).toBeGreaterThan(start);
  await page.keyboard.press("ArrowUp");
  expect(await rest(whole, "scrollTop")).toBeLessThan(lower);
  expect(await rest(shelf)).toBe(sideways);
});

test("a wide screen shows all live matches, with no stop for the keyboard", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboardWithLive(page, request, 2);
  await expect(shelfOf(page)).toHaveCount(0);
  await expect(page.locator("ul[tabindex]")).toHaveCount(0);
  expect(await inView(page.getByRole("region", { name: "Live now" }).getByRole("list"))).toEqual([
    0, 1,
  ]);
});
