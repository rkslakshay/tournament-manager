import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { openSection } from "./helpers";

const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true }).click();
const origin = (page: Page) =>
  page.getByRole("complementary", { name: "Where this format comes from" });

/** From the create page to a competition's own page, as a first-time organizer would go. */
async function find(page: Page, search: string, name: string) {
  await page.goto("/new");
  await expect(
    page.getByRole("heading", { name: "How would you like to create your tournament?" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Choose a real-world league or competition/ }).click();
  await page.getByLabel("Search by name, sport or country").fill(search);
  await page.getByRole("region", { name: "Results" }).getByRole("link", { name }).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

/** Create what the wizard shows, add teams, start, and return the slug and the admin code. */
async function createAndStart(page: Page, teams: number) {
  await page.getByRole("button", { name: "Create tournament" }).click();
  await page.getByRole("link", { name: "Open admin page" }).click();
  await openSection(page, "Teams");
  await page
    .getByRole("textbox", { name: "Add teams" })
    .fill(Array.from({ length: teams }, (_, i) => `Team ${i + 1}`).join("\n"));
  await page.getByRole("button", { name: /^Add \d+ teams$/ }).click();
  await openSection(page, "Start");
  await page.getByRole("button", { name: "Start tournament" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("Fixtures are live")).toBeVisible();
  const slug = new URL(page.url()).pathname.split("/")[2] as string;
  const token = await page.evaluate((s) => localStorage.getItem(`tm-admin-token:${s}`), slug);
  return { slug, headers: { authorization: `Bearer ${token}` } };
}

interface View {
  teams: { id: string; seed: number }[];
  stages: {
    specId: string;
    standings: { teamId: string; points: number; netRunRate?: number }[] | null;
    matches: { id: string; status: string; homeTeamId: string; awayTeamId: string }[];
  }[];
  championTeamId: string | null;
}

/** Team 1 beats everyone, Team 2 everyone else, and so on, until nothing is left to play. */
async function playOut(
  request: APIRequestContext,
  { slug, headers }: { slug: string; headers: Record<string, string> },
  balls = 0,
): Promise<View> {
  for (;;) {
    const view = (await (await request.get(`/api/t/${slug}`)).json()) as View;
    const open = view.stages.flatMap((s) => s.matches).filter((m) => m.status === "SCHEDULED");
    if (open.length === 0) return view;
    const seed = new Map(view.teams.map((t) => [t.id, t.seed]));
    for (const m of open) {
      const home = (seed.get(m.homeTeamId) ?? 99) < (seed.get(m.awayTeamId) ?? 99);
      const batted = { balls, allOut: false };
      const saved = await request.put(`/api/t/${slug}/matches/${m.id}/result`, {
        headers,
        data: {
          homeScore: home ? 150 : 100,
          awayScore: home ? 100 : 150,
          ...(balls > 0 && { innings: { quota: balls, home: batted, away: batted } }),
        },
      });
      expect(saved.ok(), await saved.text()).toBe(true);
    }
  }
}

test("cricket: search, import The Hundred, play it to a champion", async ({ page, request }) => {
  await find(page, "hundred", "The Hundred");
  await expect(page.getByText("Official regulations reviewed")).toBeVisible();
  await expect(page.getByText("Win 4, tie or no result 2, loss 0.")).toBeVisible();
  await expect(page.getByRole("link", { name: /resources\.ecb\.co\.uk/ })).toHaveAttribute(
    "href",
    /^https:\/\/resources\.ecb\.co\.uk\//,
  );
  await expect(page.getByText(/Which opponents a team meets once more/)).toBeVisible();
  await page.getByRole("link", { name: "Use this format" }).click();

  await expect(origin(page)).toContainText("Based on: The Hundred");
  await expect(origin(page)).toContainText("No custom modifications.");
  await expect(page.getByLabel("Sport")).toHaveValue("Cricket");
  await page.getByLabel("Tournament name").fill("Office Hundred");
  await next(page);
  await expect(page.getByText("This works with 8 teams.")).toBeVisible();
  await expect(page.getByText(/^4 for a win, 2 for a draw, 0 for a loss/)).toBeVisible();
  // The format is chosen already, so the six ordinary ones are not offered again.
  await expect(page.getByRole("radio", { name: /Round robin/ })).toHaveCount(0);
  await next(page);
  // Before anything is created, everything that is not as in the real competition is shown.
  await expect(origin(page).getByText(/Which opponents a team meets once more/)).toBeVisible();
  await expect(page.getByText("Points, then Net run rate, then Matches between")).toBeVisible();

  const admin = await createAndStart(page, 8);
  const view = await playOut(request, admin, 100);
  const [group, eliminator, final] = view.stages;
  // Eight matches each: everyone once, then one rival again.
  expect(group?.matches).toHaveLength(32);
  expect(group?.standings?.[0]?.points).toBe(32);
  expect(group?.standings?.at(-1)?.points).toBe(0);
  expect(group?.standings?.[0]?.netRunRate).toBeGreaterThan(0);
  const place = (n: number) => group?.standings?.[n - 1]?.teamId;
  expect(eliminator?.matches[0]).toMatchObject({ homeTeamId: place(2), awayTeamId: place(3) });
  expect(final?.matches[0]).toMatchObject({ homeTeamId: place(1), awayTeamId: place(2) });
  expect(view.championTeamId).toBe(place(1));

  // Once it is over, the organizer can keep the format for next season.
  await page.reload();
  await openSection(page, "Format");
  await page.getByRole("button", { name: "Save as my template" }).click();
  await page.getByLabel("Template name").fill("Office Hundred rules");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText('Saved "Office Hundred rules"')).toBeVisible();

  await page.goto(`/t/${admin.slug}`);
  await page.getByRole("tab", { name: "Format" }).click();
  await expect(page.getByText("Based on: The Hundred")).toBeVisible();
});

test("football: import the Premier League, customize it, keep it as a template", async ({
  page,
  request,
}) => {
  await find(page, "premier league", "Premier League");
  await page.getByRole("link", { name: "Use this format" }).click();
  await page.getByLabel("Tournament name").fill("Village Premier League");
  // Relegation follows the number of teams.
  await page.getByLabel("About how many teams or players?").fill("6");
  await expect(origin(page)).toContainText("Custom modifications: 6 teams instead of 20.");
  await next(page);
  await expect(page.getByText(/30 matches with 6 teams/)).toBeVisible();
  await page.getByText("Points and tiebreakers").click();
  await page.getByLabel("Win", { exact: true }).fill("2");
  await expect(origin(page)).toContainText("Points: 2 / 1 / 0 instead of 3 / 1 / 0");
  await next(page);

  await page.getByRole("button", { name: "Save as my template" }).click();
  await page.getByLabel("Template name").fill("Village rules");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText('Saved "Village rules"')).toBeVisible();

  const admin = await createAndStart(page, 6);
  const view = await playOut(request, admin);
  expect(view.stages[0]?.matches).toHaveLength(30);
  expect(view.stages[0]?.standings?.map((r) => r.points)).toEqual([20, 16, 12, 8, 4, 0]);
  await page.goto(`/t/${admin.slug}`);
  await page.getByRole("tab", { name: "Format" }).click();
  await expect(page.getByText(/6 teams instead of 20; Points: 2 \/ 1 \/ 0/)).toBeVisible();

  // The template is the organizer's version, and the official format is still as it was.
  await page.goto("/new?start=template");
  await expect(page.getByText("Your version of: Premier League")).toBeVisible();
  await page.getByRole("link", { name: "Use Village rules" }).click();
  await expect(origin(page)).toContainText("Points: 2 / 1 / 0 instead of 3 / 1 / 0");
  await page.goto("/new?competition=premier-league");
  await expect(origin(page)).toContainText("No custom modifications.");
  await page.goto("/competitions");
  await expect(page.getByRole("region", { name: "Used on this device" })).toContainText(
    "Premier League",
  );
});

test("several stages: the T20 World Cup runs groups, Super Eights and a knockout", async ({
  page,
  request,
}) => {
  await find(page, "t20", "ICC Men's T20 World Cup");
  await page.getByRole("link", { name: "Use this format" }).click();
  await page.getByLabel("Tournament name").fill("World Cup at home");
  await next(page);
  await expect(page.getByText(/3 stages, 55 matches with 20 teams/)).toBeVisible();
  await next(page);
  const view = await playOut(request, await createAndStart(page, 20), 120);
  const count = (id: string) =>
    view.stages.filter((s) => s.specId === id).flatMap((s) => s.matches).length;
  expect([count("s1"), count("s2"), count("s3")]).toEqual([40, 12, 3]);
  expect(view.teams.find((t) => t.id === view.championTeamId)?.seed).toBe(1);
});

test("a hand-made change survives, and an impossible one is refused", async ({ page }) => {
  await page.goto("/new?competition=indian-premier-league");
  await page.getByLabel("Tournament name").fill("My IPL");
  await page.getByLabel("About how many teams or players?").fill("3");
  await next(page);
  // Third plays fourth, but there is no fourth.
  await expect(page.getByText("To fix before you can start:")).toBeVisible();
  await next(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Fix the points above");
  // Dropping the imported stages also drops the claim that they are based on the IPL.
  await page.getByRole("button", { name: "Start from another template" }).click();
  await page.getByRole("button", { name: "Start with just a league" }).click();
  await expect(origin(page)).toHaveCount(0);
});

test("library: search, filters, empty result, and back to the same list", async ({
  page,
}, testInfo) => {
  await page.goto("/competitions");
  const results = page.getByRole("region", { name: /Results|All competitions/ });
  const filters =
    testInfo.project.name === "mobile"
      ? page.locator("details").filter({ hasText: "Filters" })
      : page.getByRole("search");
  if (testInfo.project.name === "mobile") await page.getByText("Filters", { exact: true }).click();
  const choose = (label: string, value: string) =>
    filters.getByLabel(label, { exact: true }).locator("visible=true").selectOption(value);

  await choose("Sport", "Cricket");
  await expect(results.getByRole("link")).toHaveCount(6);
  await choose("Country", "India");
  await expect(results.getByRole("link")).toHaveCount(1);
  await results.getByRole("link", { name: "Indian Premier League" }).click();
  await expect(page.getByText("Partially verified", { exact: true })).toBeVisible();
  await expect(page.getByText("Not confirmed by an official source.").first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/sport=Cricket&country=India/);
  await expect(results.getByRole("link")).toHaveCount(1);

  await page.getByLabel("Search by name, sport or country").fill("quidditch");
  await expect(page.getByText("No competition matches.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(results.getByText("Premier League", { exact: true })).toBeVisible();
});

test("the logo: horizontal at the top of every page, complete on the landing page", async ({
  page,
  request,
}) => {
  const broken: string[] = [];
  page.on("response", (r) => {
    if (/\/brand\/|icon|favicon/.test(r.url()) && r.status() >= 400) broken.push(r.url());
  });
  for (const path of ["/", "/new", "/competitions", "/competitions/mls", "/t/nope"]) {
    await page.goto(path);
    const logo = page.getByRole("banner").getByRole("img", { name: "Podium" });
    await expect(logo).toHaveAttribute("src", /podium-horizontal\.webp/);
    const size = await logo.evaluate((img: HTMLImageElement) => ({
      natural: img.naturalWidth / img.naturalHeight,
      shown: img.clientWidth / img.clientHeight,
    }));
    expect(size.shown, path).toBeCloseTo(size.natural, 1);
  }
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("img", { name: "Podium" })).toHaveAttribute(
    "src",
    /podium-logo\.webp/,
  );
  for (const icon of ["/favicon.ico", "/manifest.webmanifest", "/brand/icon-32.png"])
    expect((await request.get(icon)).ok(), icon).toBe(true);
  expect(broken).toEqual([]);
});

test("pages do not jump while they load", async ({ page }) => {
  for (const path of ["/", "/new", "/competitions", "/competitions/the-hundred"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const shift = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let sum = 0;
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as (PerformanceEntry & { value: number })[])
              sum += e.value;
          }).observe({ type: "layout-shift", buffered: true });
          setTimeout(() => resolve(sum), 300);
        }),
    );
    expect(shift, path).toBeLessThan(0.05);
  }
});
