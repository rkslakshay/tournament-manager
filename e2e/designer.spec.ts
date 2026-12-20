import { expect, test, type Page } from "@playwright/test";
import { openSection } from "./helpers";

/** The stages: boxes joined by lines, or on a phone a list in which each one opens in place. */
const stages = (page: Page) =>
  page
    .getByRole("group", { name: /Stages and who goes through/ })
    .or(page.getByRole("list", { name: "Stages" }));
const onPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 640;

/** Create a badminton tournament with a format built from stages, and open its admin page. */
async function createCustom(page: Page) {
  await page.goto("/new?start=scratch");
  await page.getByLabel("Tournament name").fill("Shuttle Cup");
  await page.getByLabel("Sport").fill("Badminton");
  await page.getByLabel("About how many teams or players?").fill("8");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: /Custom format/ }).check();
  await page.getByRole("button", { name: "Use League, then semi-finals" }).click();
}

test("organizer designs a format, sees mistakes, and plays it in games", async ({ page }) => {
  await createCustom(page);
  const shape = stages(page);
  const boxes = onPhone(page) ? shape.locator("[aria-expanded]") : shape.getByRole("button");
  await expect(shape).toContainText("Play-offs");
  // The sport brings its own rule: every match is a best of three.
  await expect(shape).toContainText("Best of 3");
  await expect(page.getByText("This works with 8 teams.")).toBeVisible();

  // A mistake is explained, and stops the next step.
  await shape.getByRole("button", { name: /^Play-offs/ }).click();
  await page.getByLabel("To place").fill("9");
  await expect(
    page.getByText("Play-offs: Place 9 of League is chosen, but it has 8 teams."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Fix the points above");
  await page.getByLabel("To place").fill("2");
  await expect(page.getByText("This works with 8 teams.")).toBeVisible();
  await expect(page.getByRole("list", { name: "The format in words" })).toContainText(
    "The top 2 go on to Play-offs.",
  );

  // Stages can be added, moved and removed.
  await page.getByRole("button", { name: "Add: Double elimination" }).click();
  await expect(boxes).toHaveCount(3);
  await page.getByRole("button", { name: "Remove stage" }).click();
  await expect(boxes).toHaveCount(2);
  await shape.getByRole("button", { name: /^Play-offs/ }).click();
  await page.getByLabel("Stage name").fill("Grand final");

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Custom format: League, then Grand final")).toBeVisible();
  await page.getByRole("button", { name: "Create tournament" }).click();
  await page.getByRole("link", { name: "Open admin page" }).click();

  // Three players: one round of matches, then the final between the best two.
  await page
    .getByRole("textbox", { name: "Add teams" })
    .fill("Ann | North | 1500\nBob | South | 1600\nCem | North | 1400");
  await page.getByRole("button", { name: "Add 3 teams" }).click();
  await expect(page.getByText("South, 1600")).toBeVisible();
  await page.getByRole("button", { name: "Sort by rating" }).click();
  await expect(page.getByRole("status")).toHaveText("Seeds updated");
  await expect(page.getByRole("listitem").filter({ hasText: "South, 1600" })).toContainText(/^⋮⋮1/);
  await openSection(page, "Start");
  await page.getByRole("button", { name: "Start tournament" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Start" }).click();

  // The first game leaves the match open; the second decides it.
  const form = page.getByRole("form", { name: /Ann vs Bob|Bob vs Ann/ });
  await form.getByLabel("Ann, game 1").fill("21");
  await form.getByLabel("Bob, game 1").fill("15");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Result saved");
  await expect(page.getByText("0 of 4 matches played")).toBeVisible();
  await expect(form).toContainText("Live");
  await form.getByLabel("Ann, game 2").fill("21");
  await form.getByLabel("Bob, game 2").fill("19");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("1 of 4 matches played")).toBeVisible();

  let played = 1;
  for (const [winner, loser] of [
    ["Ann", "Cem"],
    ["Bob", "Cem"],
    ["Bob", "Ann"],
  ] as const) {
    const next = page.getByRole("form", {
      name: new RegExp(`${winner}.* ${loser}|${loser}.* ${winner}`),
    });
    for (const game of [1, 2]) {
      await next.getByLabel(`${winner}, game ${game}`).fill("21");
      await next.getByLabel(`${loser}, game ${game}`).fill("10");
    }
    await next.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(`${++played} of 4 matches played`)).toBeVisible();
  }

  await page.getByRole("link", { name: "Public page" }).click();
  await expect(page.getByText("Champion: Bob")).toBeVisible();
  await expect(page.getByText("1 to 2: Grand final")).toBeVisible();
  await page.getByRole("tab", { name: "Fixtures" }).click();
  await expect(page.getByText(/^(Game scores: )?21–10, 21–10$/).first()).toBeVisible();
  await page.getByRole("tab", { name: "Format" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("1 for a win, 0 for a loss.");
});

test("the format can change until the start", async ({ page }) => {
  await createCustom(page);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Create tournament" }).click();
  await page.getByRole("link", { name: "Open admin page" }).click();
  await page.getByRole("textbox", { name: "Add teams" }).fill("Ann\nBob\nCem");
  await page.getByRole("button", { name: "Add 3 teams" }).click();

  await openSection(page, "Start");
  // Four semi-finalists do not fit three players.
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Play-offs: Place 4 of League is chosen, but it has 3 teams",
  );
  await expect(page.getByRole("button", { name: "Start tournament" })).toBeDisabled();

  await openSection(page, "Format");
  await page.getByRole("button", { name: "Change format" }).click();
  await page.getByRole("radio", { name: /Round robin/ }).check();
  await page.getByRole("button", { name: "Save format" }).click();
  await expect(page.getByRole("status")).toHaveText("Format changed");
  await openSection(page, "Start");
  await expect(page.getByRole("button", { name: "Start tournament" })).toBeEnabled();
});

test("a ready-made format is fitted to the teams that turn up", async ({ page }) => {
  await createCustom(page);
  await page.getByRole("button", { name: "Start from another template" }).click();
  await page.getByRole("button", { name: "Use League with promotion and relegation" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Create tournament" }).click();
  await page.getByRole("link", { name: "Open admin page" }).click();
  await page.getByRole("textbox", { name: "Add teams" }).fill("A\nB\nC\nD\nE\nF");
  await page.getByRole("button", { name: "Add 6 teams" }).click();
  await openSection(page, "Start");
  await page.getByRole("button", { name: "Fit it to 6 teams" }).click();
  await expect(page.getByRole("status")).toHaveText("Format fitted to 6 teams");
  await expect(page.getByRole("button", { name: /^Fit it/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start tournament" })).toBeEnabled();
});

test("the front page leads into the designer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Esports Swiss" }).click();
  await page.getByRole("slider").fill("20");
  await expect(page.getByText("20 teams", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Use this shape" }).click();
  await page.getByLabel("Tournament name").fill("LAN party");
  await page.getByLabel("Sport").fill("Esports");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  // The shape is chosen already, so the list of ordinary formats is not shown again.
  await expect(page.getByRole("radio", { name: /Custom format/ })).toHaveCount(0);
  await expect(stages(page)).toContainText("Swiss stage");
});
