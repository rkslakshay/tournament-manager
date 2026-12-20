import { expect, test } from "@playwright/test";
import { openSection, openTeam, startedTournament } from "./helpers";

const onPhone = (page: { viewportSize(): { width: number } | null }) =>
  (page.viewportSize()?.width ?? 0) < 640;

test("cricket: overs give the net run rate, rain is a no result, points can be taken away", async ({
  page,
  request,
}) => {
  const { slug, adminUrl } = await startedTournament(
    request,
    {
      format: "ROUND_ROBIN",
      overs: 20,
      tiebreakers: ["points", "wins", "netRunRate", "headToHead", "seed", "alphabetical"],
      points: { win: 2, draw: 1, loss: 0 },
    },
    ["Ants", "Bees", "Cats"],
  );
  await page.goto(adminUrl);
  const form = page.getByRole("form", { name: /Ants vs Bees|Bees vs Ants/ });
  await form.getByLabel("Ants score").fill("160");
  await form.getByLabel("Bees score").fill("120");
  // Twenty overs and seven balls is not a number of overs.
  await form.getByLabel("Ants overs").fill("19.7");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel("Ants overs").fill("20");
  await form.getByLabel("Bees overs").fill("15");
  await form.getByRole("checkbox", { name: /all out.*Bees/ }).check();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Result saved");

  const rain = page.getByRole("form", { name: /Bees vs Cats|Cats vs Bees/ });
  await rain.getByRole("button", { name: "No result" }).click();
  await expect(page.getByText("2 of 3 matches played")).toBeVisible();

  await openTeam(page, "Cats");
  const team = page.getByRole("listitem").filter({ has: page.getByLabel("New name for Cats") });
  await team.getByLabel("Points", { exact: true }).fill("2");
  await team.getByLabel("Reason").fill("Late for two matches");
  await team.getByRole("button", { name: "Save points" }).click();
  await expect(page.getByRole("status")).toContainText("Cats: −2 points");

  await openSection(page, "History");
  if (!onPhone(page)) await page.getByText("History of changes").click();
  await expect(page.getByText("Late for two matches").last()).toBeVisible();

  await page.goto(`/t/${slug}`);
  const table = page.getByRole("table", { name: "League" });
  // All out counts as the full 20 overs: 160/20 - 120/20.
  await expect(table.getByRole("row", { name: /Ants/ })).toContainText("+2.000");
  await expect(table.getByRole("row", { name: /Cats/ })).toContainText("−1");
  await expect(page.getByText(/Cats.*Late for two matches/)).toBeVisible();
});

test("a player follows one team, and can share it", async ({ page, request }) => {
  const { slug } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
    "Cats",
  ]);
  await page.goto(`/t/${slug}`);
  await page.getByRole("table").getByRole("button", { name: "Bees" }).click();
  await expect(page.getByRole("heading", { name: "Bees" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Next match" })).toBeVisible();
  await expect(page).toHaveURL(/\?team=/);
  const shared = page.url();

  // The choice is kept on this device, and the link opens the same team on another one.
  await page.goto(`/t/${slug}`);
  await expect(page.getByRole("button", { name: "All matches" })).toBeVisible();
  const other = await (await page.context().browser()!.newContext()).newPage();
  await other.goto(shared);
  await expect(other.getByRole("heading", { name: "Bees" })).toBeVisible();
  await other.context().close();
});

test("a phone shows a bracket one round at a time", async ({ page, request }) => {
  test.skip(!onPhone(page), "wide screens draw the whole bracket");
  const names = Array.from({ length: 16 }, (_, i) => `Team ${i + 1}`);
  const { slug } = await startedTournament(request, { format: "SINGLE_ELIM" }, names);
  await page.goto(`/t/${slug}`);
  const rounds = page.getByRole("group", { name: "Rounds" });
  await expect(rounds.getByRole("button", { pressed: true })).toHaveText("Round of 16");
  await page.getByRole("button", { name: /^Next: / }).click();
  await expect(rounds.getByRole("button", { pressed: true })).toHaveText("Quarter-finals");
  // Nothing on the page is wider than the screen.
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(wide).toBe(false);
});

test("pages carry their security headers", async ({ request }) => {
  const home = (await request.get("/")).headers();
  expect(home["x-content-type-options"]).toBe("nosniff");
  expect(home["x-powered-by"]).toBeUndefined();
  // Only the pages an organizer acts on refuse to be framed by another site.
  expect(home["content-security-policy"]).toBeUndefined();
  for (const path of ["/new", "/t/demo-league/admin"])
    expect((await request.get(path)).headers()["content-security-policy"]).toBe(
      "frame-ancestors 'none'",
    );
});
