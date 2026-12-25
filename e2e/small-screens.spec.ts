import { expect, test, type APIRequestContext, type Locator, type Page } from "./test";
import { openSection, startedTournament } from "./helpers";

/** As long as a name may be, a single long word, two ordinary long ones, and a short one. */
const LONG = [
  "Bournemouth-Christchurch United Athletic Football Associatio",
  "Llanfairpwllgwyngyllgogerychwyrndrobwll",
  "Wolverhampton Wanderers Reserves",
  "Ants",
];
const at = (page: Page, width: number) => page.setViewportSize({ width, height: 667 });
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);
const cutOff = (element: Locator) => element.evaluate((e) => e.scrollWidth - e.clientWidth);

/** On how many lines each word of a text is: a word that is not broken is on one. */
const linesPerWord = (element: Locator) =>
  element.evaluate((e) => {
    const text = e.firstChild as Text;
    return [...text.data.matchAll(/\S+/g)].map((word) => {
      const range = document.createRange();
      range.setStart(text, word.index);
      range.setEnd(text, word.index + word[0].length);
      return range.getClientRects().length;
    });
  });

interface Match {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
}

/** A league that `winner` wins; every match ends 1-0 for the better seed below it. */
async function playedLeague(request: APIRequestContext, winner: string) {
  const names = [winner, ...LONG.filter((n) => n !== winner)];
  const league = await startedTournament(request, { format: "ROUND_ROBIN" }, names);
  const { matches, teams } = await viewOf(request, league.slug);
  const seed = new Map(teams.map((t) => [t.id, t.seed]));
  for (const m of matches) {
    const homeWins = (seed.get(m.homeTeamId) ?? 0) < (seed.get(m.awayTeamId) ?? 0);
    const saved = await request.put(`/api/t/${league.slug}/matches/${m.id}/result`, {
      headers: headersOf(league.adminUrl),
      data: { homeScore: homeWins ? 1 : 0, awayScore: homeWins ? 0 : 1 },
    });
    expect(saved.ok()).toBe(true);
  }
  return league;
}

async function viewOf(request: APIRequestContext, slug: string) {
  const { stages, teams } = (await (await request.get(`/api/t/${slug}`)).json()) as {
    stages: Array<{ matches: Match[] }>;
    teams: Array<{ id: string; seed: number }>;
  };
  return { matches: stages.flatMap((s) => s.matches), teams };
}

const headersOf = (adminUrl: string) => ({
  authorization: `Bearer ${decodeURIComponent(adminUrl.split("#token=")[1] ?? "")}`,
});

async function draft(request: APIRequestContext, names: string[]) {
  const created = await request.post("/api/tournaments", {
    data: { name: "Draft Cup", sport: "Football", config: { format: "ROUND_ROBIN" } },
  });
  const { slug, adminToken } = (await created.json()) as Record<string, string>;
  if (names.length > 0)
    await request.post(`/api/t/${slug}/teams`, {
      headers: { authorization: `Bearer ${adminToken}` },
      data: { names },
    });
  return `/t/${slug}/admin#token=${adminToken}`;
}

for (const width of [320, 375, 768]) {
  test(`a saved result never covers the next match (${width}px)`, async ({ page, request }) => {
    const { adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
      ...["Ants", "Bees", "Cats", "Dogs", "Eels", "Foxes"],
    ]);
    // As low as the part of a phone above its keyboard, so that the page can scroll.
    await page.setViewportSize({ width, height: 360 });
    await page.goto(adminUrl);
    await openSection(page, "Results");
    const bar = page.getByRole("navigation", { name: "Sections" });
    for (let saved = 1; saved <= 4; saved++) {
      const form = page.getByRole("form").first();
      await form.getByRole("spinbutton").nth(0).fill("2");
      await form.getByRole("spinbutton").nth(1).fill("1");
      // The bar of sections is at the top of the screen, as it is while results are typed in.
      await bar.evaluate((e) =>
        window.scrollTo(0, (e.parentElement as HTMLElement).offsetTop + 120),
      );
      await form.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText(`${saved} of 15 matches played`)).toBeVisible();
      const message = page.getByRole("status").filter({ hasText: "Result saved" }).locator("..");
      // Again until it holds: the message of the save before may still be leaving.
      await expect(async () => {
        const [said, sections] = [await message.boundingBox(), await bar.boundingBox()];
        expect(sections!.y).toBe(0);
        expect(said!.y).toBeGreaterThanOrEqual(0);
        expect(said!.y + said!.height).toBeLessThanOrEqual(sections!.height);
        expect(said!.x + said!.width).toBeLessThanOrEqual(width);
      }).toPass({ timeout: 3_000 });
    }
    // What lies under the message can still be pressed.
    await bar.getByRole("button", { name: "Teams", exact: true }).click();
    await expect(bar.getByRole("button", { name: "Teams", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });
}

test("the same message twice stays for its full time", async ({ page, request }) => {
  const { adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
    "Cats",
    "Dogs",
  ]);
  await page.goto(adminUrl);
  await openSection(page, "Results");
  const save = async () => {
    const form = page.getByRole("form").first();
    await form.getByRole("spinbutton").nth(0).fill("2");
    await form.getByRole("spinbutton").nth(1).fill("1");
    await form.getByRole("button", { name: "Save" }).click();
  };
  const message = page.getByRole("status").filter({ hasText: "Result saved" });
  await save();
  await expect(message).toBeVisible();
  const first = await message.elementHandle();
  await save();
  await expect(page.getByText("2 of 6 matches played")).toBeVisible();
  await expect.poll(() => first?.evaluate((e) => e.isConnected)).toBe(false);
  await expect(message).toBeVisible();
  await expect(message).toHaveCount(0, { timeout: 8_000 });
});

for (const width of [320, 375, 768]) {
  test(`seeding shows whole team names and can be reordered (${width}px)`, async ({
    page,
    request,
    browserName,
  }) => {
    await at(page, width);
    await page.goto(await draft(request, ["Red Lions", ...LONG]));
    await openSection(page, "Teams");
    const rows = page.getByRole("list", { name: "Teams by seed" }).getByRole("listitem");
    await expect(rows).toHaveCount(5);
    for (const name of ["Red Lions", ...LONG]) {
      const text = rows.getByText(name, { exact: true });
      expect(await cutOff(text)).toBeLessThanOrEqual(0);
      expect(await text.evaluate((e) => getComputedStyle(e).textOverflow)).toBe("clip");
      expect((await text.boundingBox())!.width).toBeGreaterThan(90);
    }
    expect(await pageWidth(page)).toBe(width);
    await page.getByRole("button", { name: "Move Red Lions down" }).click();
    await expect(rows.nth(1)).toContainText("Red Lions");
    // WebKit on Windows carries what is dragged through the clipboard of the computer.
    if (browserName === "webkit")
      await page.getByRole("button", { name: "Move Red Lions up" }).click();
    // eslint-disable-next-line no-restricted-syntax -- the other browsers leave the clipboard alone
    else await rows.nth(1).dragTo(rows.nth(0));
    await expect(rows.nth(0)).toContainText("Red Lions");
  });

  test(`long names leave place and points in view (${width}px)`, async ({ page, request }) => {
    const { slug } = await playedLeague(request, "Wolverhampton Wanderers Reserves");
    await at(page, width);
    await page.goto(`/t/${slug}`);
    const table = page.getByRole("table", { name: "League" });
    expect(await cutOff(table.locator(".."))).toBeLessThanOrEqual(0);
    const first = table.locator("tbody tr").first();
    await expect(first.locator("th")).toContainText("Wolverhampton Wanderers Reserves");
    expect(await linesPerWord(first.locator("th button"))).toEqual([1, 1, 1]);
    await expect(first.locator("td").first()).toHaveText("1");
    await expect(first.locator("td").last()).toHaveText("9");
    for (const cell of await table.locator("tbody td").filter({ visible: true }).all()) {
      const box = (await cell.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    expect(await pageWidth(page)).toBe(width);
  });
}

test("a team name that is too long is named, with the limit", async ({ page, request }) => {
  await page.goto(await draft(request, []));
  await openSection(page, "Teams");
  const field = page.getByRole("textbox", { name: "Add teams" });
  const list = `Ants\n${"Extraordinarily Long ".repeat(3)}Name`;
  await field.fill(list);
  await page.getByRole("button", { name: "Add 2 teams" }).click();
  await expect(page.getByText(/^“Extraordinarily Long Ext…” has 67 characters/)).toHaveText(
    /A team name can have at most 60\. Shorten it/,
  );
  await expect(field).toHaveValue(list);
  await field.fill(`Ants\n${"x".repeat(60)}`);
  await page.getByRole("button", { name: "Add 2 teams" }).click();
  await expect(page.getByText("2 team(s) added")).toBeVisible();
});

test("a long winner does not widen the dashboard, and live matches move with the arrow keys", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 667 });
  const won = await playedLeague(request, LONG[0] as string);
  await page.goto(won.adminUrl);
  await expect(page.getByText("You are managing this tournament")).toBeVisible();
  for (let i = 0; i < 2; i++) {
    const cup = await startedTournament(request, { format: "ROUND_ROBIN" }, ["Ants", "Bees"]);
    const [match] = (await viewOf(request, cup.slug)).matches;
    const live = await request.put(`/api/t/${cup.slug}/matches/${match?.id}/status`, {
      headers: headersOf(cup.adminUrl),
      data: { status: "LIVE" },
    });
    expect(live.ok()).toBe(true);
    await page.goto(cup.adminUrl);
    await expect(page.getByText("You are managing this tournament")).toBeVisible();
  }
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Latest results" })).toBeVisible();
  expect(await pageWidth(page)).toBe(320);

  const shelf = page.getByRole("list", { name: "Live now, scroll sideways for more" });
  await expect(shelf).toHaveAttribute("tabindex", "0");
  await shelf.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => shelf.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
  // Wide screens show them all: nothing to scroll, so no stop for the keyboard either.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(shelf).toHaveCount(0);

  // Every total is a term with its value, and a list of terms holds nothing else.
  const totals = page.locator("dl > div");
  await expect(totals).toHaveCount(4);
  const parts = await totals.evaluateAll((all) =>
    all.map((e) => [...e.children].map((c) => c.tagName + ":" + c.textContent)),
  );
  expect(parts.map((p) => p.map((x) => x.split(":")[0]))).toEqual(Array(4).fill(["DT", "DD"]));
  await expect(totals.nth(3).locator("dd")).toHaveText("6 of 8");
});

test("the size buttons of a bracket are called what they show", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { slug } = await startedTournament(request, { format: "SINGLE_ELIM" }, LONG);
  await page.goto(`/t/${slug}`);
  await page.getByRole("tab", { name: "Bracket" }).click();
  const size = page.getByRole("group", { name: "Bracket size" });
  await expect(size.getByRole("button", { name: "100%, back to full size" })).toHaveText("100%");
  await size.getByRole("button", { name: "Zoom out" }).click();
  await size.getByRole("button", { name: "85%, back to full size" }).click();
  await expect(size.getByRole("button", { name: "100%, back to full size" })).toBeVisible();
});

for (const width of [320, 375]) {
  test(`the podium does not break ordinary words (${width}px)`, async ({ page, request }) => {
    const { slug } = await playedLeague(request, "Wolverhampton Wanderers Reserves");
    await at(page, width);
    await page.goto(`/t/${slug}`);
    await expect(page.getByText(/^Champion:/)).toBeVisible();
    const step = page.getByRole("listitem").filter({ hasText: "1st" }).last();
    const name = step.getByText("Wolverhampton Wanderers Reserves");
    expect(await linesPerWord(name)).toEqual([1, 1, 1]);
    expect(await name.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
    expect(await pageWidth(page)).toBe(width);
  });
}
