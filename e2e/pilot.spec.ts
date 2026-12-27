import { readFile } from "node:fs/promises";
import { expect, test } from "./test";
import { openSection, startedTournament } from "./helpers";
import type { Page } from "./test";

const LEAGUE = { format: "ROUND_ROBIN" };

/** The organizer lets somebody in; returns the address of the helper's link. */
async function addHelper(page: Page, name: string, role: string): Promise<string> {
  await openSection(page, "Helpers");
  await page.getByLabel("Name of the helper").fill(name);
  await page.getByLabel("What they may do").selectOption({ label: role });
  await page.getByRole("button", { name: "Make a link" }).click();
  const link = page.getByLabel(`Link for ${name}`);
  await expect(link).toBeVisible();
  const { pathname, hash } = new URL(await link.inputValue());
  return pathname + hash;
}

test("a scorekeeper enters results and nothing else, until the owner stops the link", async ({
  page,
  request,
  browser,
}) => {
  const names = ["Ants", "Bees", "Cats"];
  const { slug, adminUrl } = await startedTournament(request, LEAGUE, names);
  await page.goto(adminUrl);
  const link = await addHelper(page, "Sam", "Scorekeeper");

  const context = await browser.newContext();
  const sam = await context.newPage();
  await sam.goto(link);
  await expect(sam.getByText("You are helping as scorekeeper")).toBeVisible();
  await expect(sam).toHaveURL(new RegExp(`/t/${slug}/admin$`));
  await expect(sam.getByLabel(/ score$/).first()).toBeVisible();
  for (const name of ["Forfeit…", "Remove tournament…", "Replace admin link…", "Make a link"])
    await expect(sam.getByRole("button", { name })).toHaveCount(0);
  await expect(sam.getByRole("heading", { name: "Schedule" })).toHaveCount(0);
  const scores = sam.getByLabel(/ score$/);
  await scores.nth(0).fill("2");
  await scores.nth(1).fill("1");
  await sam.getByRole("button", { name: /^Save/ }).first().click();
  await expect(sam.getByRole("status")).toContainText("Result saved");

  // The organizer sees who did it, and stops the link.
  await openSection(page, "History");
  const history = page.locator("details").filter({ hasText: "History of changes" });
  if ((await history.getAttribute("open")) === null) await history.locator("summary").click();
  await expect(history.getByText(", by Sam")).toBeVisible();
  await openSection(page, "Helpers");
  await page.getByRole("button", { name: "Remove Sam" }).click();
  await page.getByRole("button", { name: "Remove helper" }).click();
  await expect(page.getByText("The link of Sam has stopped working.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Sam" })).toHaveCount(0);

  await sam.reload();
  await expect(sam.getByRole("heading", { name: "Admin link needed" })).toBeVisible();
  await context.close();
});

test("a co-organizer runs the tournament, but cannot remove it or let others in", async ({
  page,
  request,
  browser,
}) => {
  const { adminUrl } = await startedTournament(request, LEAGUE, ["Ants", "Bees"]);
  await page.goto(adminUrl);
  const link = await addHelper(page, "Kim", "Co-organizer");
  // The owner tries the link on their own device, and is the owner again afterwards.
  await page.goto(link);
  await expect(page.getByText("You are helping as co-organizer")).toBeVisible();
  await expect(page).not.toHaveURL(/token/);
  await page.reload();
  await expect(page.getByText("You are managing this tournament")).toBeVisible();
  const context = await browser.newContext();
  const kim = await context.newPage();
  await kim.goto(link);
  await expect(kim.getByText("You are helping as co-organizer")).toBeVisible();
  await expect(kim.getByRole("button", { name: "Forfeit…" }).first()).toBeVisible();
  await expect(kim.getByRole("heading", { name: "Schedule", includeHidden: true })).toHaveCount(1);
  await expect(
    kim.getByRole("heading", { name: "Helpers", exact: true, includeHidden: true }),
  ).toHaveCount(0);
  await expect(
    kim.getByRole("button", { name: "Remove tournament…", includeHidden: true }),
  ).toHaveCount(0);
  await context.close();
});

test("teams sign up on the public page and the organizer decides", async ({
  page,
  request,
  browser,
}) => {
  const created = await request.post("/api/tournaments", {
    data: { name: "Open Cup", sport: "Football", config: LEAGUE },
  });
  const { slug, adminToken } = (await created.json()) as { slug: string; adminToken: string };
  const context = await browser.newContext();
  const visitor = await context.newPage();
  await visitor.goto(`/t/${slug}`);
  await expect(visitor.getByRole("heading", { name: "Take part" })).toHaveCount(0);

  await page.goto(`/t/${slug}/admin#token=${encodeURIComponent(adminToken)}`);
  await page.getByRole("button", { name: "Open sign-up" }).click();
  // The visitor's page follows without a reload.
  const field = visitor.getByLabel("Name of your team or player");
  await expect(field).toBeVisible({ timeout: 15_000 });
  const signUp = visitor.getByRole("button", { name: "Sign up" });
  await signUp.click();
  await expect(visitor.getByText("Enter the name of your team or player")).toBeVisible();
  for (const name of ["Ants", "Bees", "Wasps"]) {
    await field.fill(name);
    await signUp.click();
    await expect(visitor.getByText(`${name} is signed up.`)).toBeVisible();
  }
  await field.fill("ants");
  await signUp.click();
  await expect(visitor.getByText("A team with this name has already signed up")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Waiting for you: 3" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Decline Wasps" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for you: 2" })).toBeVisible();
  await page.getByRole("button", { name: "Accept all" }).click();
  await expect(page.getByRole("heading", { name: "Nobody is waiting" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Teams by seed" }).getByRole("listitem")).toHaveCount(
    2,
  );
  await expect(visitor.getByRole("listitem").filter({ hasText: "Bees" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Close sign-up" }).click();
  await expect(visitor.getByRole("heading", { name: "Take part" })).toHaveCount(0, {
    timeout: 15_000,
  });
  await context.close();
});

test("a backup file brings the tournament back, and another edition starts from it", async ({
  page,
  request,
}, info) => {
  const { slug, headers, adminUrl } = await startedTournament(request, LEAGUE, ["Ants", "Bees"]);
  const view = (await (await request.get(`/api/t/${slug}`)).json()) as {
    stages: Array<{ matches: Array<{ id: string }> }>;
  };
  await request.put(`/api/t/${slug}/matches/${view.stages[0]?.matches[0]?.id}/result`, {
    headers,
    data: { homeScore: 4, awayScore: 3 },
  });
  await page.goto(adminUrl);
  await openSection(page, "Backup");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download backup" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe(`${slug}.podium.json`);
  const saved = info.outputPath("backup.podium.json");
  await file.saveAs(saved);
  expect(await readFile(saved, "utf8")).not.toContain(headers.authorization.slice(7));

  await page.goto("/new");
  await page.getByRole("link", { name: "Restore a tournament" }).click();
  const input = page.getByLabel("Backup file");
  await input.setInputFiles({
    name: "holiday.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByText("This file is not a Podium backup")).toBeVisible();
  await expect(page.getByRole("button", { name: "Restore" })).toBeDisabled();
  await input.setInputFiles(saved);
  await expect(page.getByText("Football, 2 teams, 1 of 1 matches played")).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("heading", { name: "Tournament created" })).toBeVisible();
  await page.getByRole("link", { name: "View public page" }).click();
  await expect(page).not.toHaveURL(new RegExp(slug));
  await expect(page.getByText("Ants").first()).toBeVisible();

  await page.goto(`/t/${slug}/admin`);
  await openSection(page, "Backup");
  await page.getByRole("button", { name: "Start again with these teams" }).click();
  await expect(page.getByRole("list", { name: "Teams by seed" }).getByRole("listitem")).toHaveCount(
    2,
  );
  expect(page.url()).not.toContain(slug);
});

test("a site for invited people asks for the code only when it is needed", async ({ page }) => {
  // The server of these tests is open to all, so its refusal is played here.
  await page.route("**/api/tournaments", async (route) => {
    if (route.request().headers()["x-podium-invite"] === "spring%20trial") return route.fallback();
    await route.fulfill({
      status: 403,
      json: { error: { code: "INVITE_REQUIRED", message: "New tournaments are by invitation" } },
    });
  });
  const create = async () => {
    await page.goto("/new?start=scratch");
    await page.getByLabel("Tournament name").fill("Invited Cup");
    await page.getByLabel("Sport").fill("Football");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "Create tournament" }).click();
  };
  await create();
  await expect(page.getByText("New tournaments are by invitation")).toBeVisible();
  await page.getByLabel("Invite code").fill(" spring trial ");
  await page.getByRole("button", { name: "Create tournament" }).click();
  await expect(page.getByRole("heading", { name: "Tournament created" })).toBeVisible();
  // Remembered on this device.
  await create();
  await expect(page.getByRole("heading", { name: "Tournament created" })).toBeVisible();
});
