// `npm run inspection`: plays a whole tournament through the real screens and photographs every
// important page, into docs/inspection/desktop and docs/inspection/mobile. Uses its own production
// build, database file and port, and cleans up afterwards.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium, devices } from "@playwright/test";
import { openPanel, openSection, startDemoServer } from "./demo-server.mjs";

const OUT = "docs/inspection";
const DEVICES = {
  desktop: { viewport: { width: 1280, height: 860 } },
  mobile: { ...devices["Pixel 7"], deviceScaleFactor: 2 },
};
const TEAMS = ["Red Lions", "Blue Sharks", "Green Eagles", "Golden Baers"];

async function journey(browser, base, brokenBase, device) {
  const context = await browser.newContext({ ...DEVICES[device], colorScheme: "light" });
  const page = await context.newPage();
  const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
  const shot = async (name, { fullPage = false } = {}) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${OUT}/${device}/${name}.png`, fullPage });
    console.log(`  ${device}/${name}.png`);
  };
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  const enter = async (home, away, homeScore, awayScore) => {
    const form = page.getByRole("form", {
      name: new RegExp(`${home} vs ${away}|${away} vs ${home}`),
    });
    await form.getByLabel(`${home} score`).fill(String(homeScore));
    await form.getByLabel(`${away} score`).fill(String(awayScore));
    return form;
  };
  const save = async (form) => {
    await form.getByRole("button", { name: /Save|Update/ }).click();
    await page.getByRole("status").filter({ hasText: "Result saved" }).waitFor();
  };

  // Create
  await page.goto(base, { waitUntil: "networkidle" });
  await shot("01-home", { fullPage: true });
  await page.goto(`${base}/new?start=scratch`);
  await page.getByLabel("Tournament name").fill("Sunday Cup");
  await page.getByLabel("Sport").fill("Football");
  await shot("02-create-basics");
  await button("Next").click();
  await shot("03-create-format", { fullPage: true });
  await button("Next").click();
  await shot("04-create-review");
  await button("Create tournament").click();
  const link = page.getByLabel("Admin link");
  const adminUrl = await link.inputValue();
  // Never photograph a real token, not even a throwaway one.
  await link.evaluate((el) => {
    el.value = el.value.replace(/token=.*/, "token=••••••••••••••••");
  });
  await shot("05-save-admin-link");

  // Teams and start
  const slug = new URL(adminUrl).pathname.split("/")[2];
  await page.goto(adminUrl);
  await page.getByRole("textbox", { name: "Add teams" }).fill(TEAMS.join("\n"));
  await shot("06-add-teams");
  await button("Add 4 teams").click();
  await page.getByRole("status").waitFor();
  await shot("07-teams-and-preview", { fullPage: true });
  const viewer = await context.newPage();
  await viewer.goto(`${base}/t/${slug}`, { waitUntil: "networkidle" });
  await viewer.screenshot({ path: `${OUT}/${device}/08-overview-before-start.png` });
  await openSection(page, "Start");
  await button("Start tournament").click();
  await shot("09-confirm-start");
  await page.getByRole("dialog").getByRole("button", { name: "Start" }).click();
  await page.getByText("0 of 6 matches played").waitFor();
  await openSection(page, "Schedule");
  await page.getByLabel("First match starts").fill("2027-01-10T10:00");
  await button("Auto-schedule").click();
  await page.getByRole("status").filter({ hasText: "Schedule updated" }).waitFor();
  await top();
  await button("Dismiss message").click();
  await openSection(page, "Results");
  await shot("10-admin-dashboard");

  // Results
  await enter("Red Lions", "Golden Baers", 2, 1);
  await shot("11-enter-result");
  await save(await enter("Red Lions", "Golden Baers", 2, 1));
  await shot("12-result-saved");
  await save(await enter("Blue Sharks", "Green Eagles", 1, 1));
  await save(await enter("Red Lions", "Green Eagles", 3, 0));
  await button("Mark live").first().click();
  await page.getByRole("status").filter({ hasText: "Match is live" }).waitFor();

  // Fixing mistakes
  await button(/^Finished/).click();
  await top();
  await button("Clear…").first().click();
  await shot("13-clear-result");
  await page.getByRole("dialog").getByRole("button", { name: "Clear result" }).click();
  await page.getByRole("status").filter({ hasText: "Cleared" }).waitFor();
  await shot("14-result-cleared");
  await button(/^To play/).click();
  await save(await enter("Red Lions", "Golden Baers", 2, 1));
  const panel = await openPanel(page, "Teams", "Teams: names, points, withdrawals");
  await panel.locator("li summary").filter({ hasText: "Golden Baers" }).click();
  await page.getByLabel("New name for Golden Baers").fill("Golden Bears");
  await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await shot("15-edit-team-names");
  await page
    .getByRole("listitem")
    .filter({ has: page.getByLabel("New name for Golden Baers") })
    .getByRole("button", { name: "Rename" })
    .click();
  await page.getByRole("status").filter({ hasText: "Renamed" }).waitFor();
  await panel.locator("li summary").filter({ hasText: "Green Eagles" }).click();
  await button("Withdraw Green Eagles…").click();
  await shot("24-withdraw-team");
  await button("Cancel").click();
  await openPanel(page, "History", "History of changes");
  await page
    .getByText(/^Cleared .* vs /)
    .first()
    .waitFor();
  await page.getByText("History of changes").evaluate((el) => el.scrollIntoView());
  await shot("29-history");
  await openSection(page, "Access");
  await button("Remove from this device").click();
  await shot("16-remove-from-device");
  await button("Cancel").click();

  // What everybody else sees
  await viewer.bringToFront();
  await viewer.goto(`${base}/t/${slug}`, { waitUntil: "networkidle" });
  const publicShot = async (name) => {
    await viewer.waitForTimeout(350);
    await viewer.screenshot({ path: `${OUT}/${device}/${name}.png` });
    console.log(`  ${device}/${name}.png`);
  };
  await publicShot("17-overview-and-standings");
  await viewer.getByRole("tab", { name: "Fixtures" }).click();
  await viewer.getByLabel("Show").selectOption({ label: "Red Lions" });
  await publicShot("18-fixtures-one-team");
  await viewer.goto(`${base}/t/demo-cup`, { waitUntil: "networkidle" });
  await publicShot("19-bracket");
  await viewer.goto(`${base}/t/demo-premier-t20`, { waitUntil: "networkidle" });
  await viewer.getByRole("tab", { name: "Format" }).click();
  await publicShot("25-format-in-pictures-and-words");
  await viewer.goto(base, { waitUntil: "networkidle" });
  await viewer.getByRole("heading", { name: "Your tournaments" }).waitFor();
  await publicShot("20-your-tournaments");

  // The designer
  await viewer.goto(`${base}/new?start=scratch`);
  await viewer.getByLabel("Tournament name").fill("Sunday Cup");
  await viewer.getByLabel("Sport").fill("Football");
  await viewer.getByRole("button", { name: "Next", exact: true }).click();
  await viewer.getByRole("radio", { name: /Custom format/ }).check();
  await viewer.screenshot({ path: `${OUT}/${device}/26-ready-made-formats.png`, fullPage: true });
  await viewer.getByRole("button", { name: "Use Cup and plate" }).click();
  await viewer.waitForTimeout(350);
  await viewer.screenshot({ path: `${OUT}/${device}/27-designer.png`, fullPage: true });
  await viewer.getByRole("button", { name: /^Cup/ }).click();
  await viewer.getByLabel("To place").first().fill("6");
  await viewer.waitForTimeout(350);
  await viewer.screenshot({ path: `${OUT}/${device}/28-designer-problem.png`, fullPage: true });
  console.log(`  ${device}/26 to 28`);

  // When something is wrong
  const stranger = await browser.newContext({ ...DEVICES[device], colorScheme: "light" });
  const other = await stranger.newPage();
  for (const [name, url] of [
    ["21-error-try-again", `${brokenBase}/t/demo-league`],
    ["22-not-found", `${base}/t/no-such-cup`],
    ["23-admin-link-needed", `${base}/t/${slug}/admin`],
  ]) {
    await other.goto(url, { waitUntil: "networkidle" });
    await other.waitForTimeout(350);
    await other.screenshot({ path: `${OUT}/${device}/${name}.png` });
    console.log(`  ${device}/${name}.png`);
  }
  await stranger.close();
  await context.close();
}

rmSync(OUT, { recursive: true, force: true });
for (const device of Object.keys(DEVICES)) mkdirSync(`${OUT}/${device}`, { recursive: true });
const server = await startDemoServer({ port: 3218, dbName: "inspection.db" });
// The same build without a database, for the error page.
const broken = spawn("npx", ["next", "start", "-p", "3219"], {
  env: { ...process.env, DATABASE_URL: "file:./missing/none.db", NEXT_DIST_DIR: ".next-e2e" },
  shell: true,
  stdio: "ignore",
});
let failed = false;
const browser = await chromium.launch();
try {
  await new Promise((r) => setTimeout(r, 4000));
  for (const device of Object.keys(DEVICES))
    await journey(browser, server.base, "http://localhost:3219", device);
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  await browser.close();
  server.stop();
  if (process.platform === "win32")
    spawnSync("taskkill", ["/pid", String(broken.pid), "/T", "/F"], { stdio: "ignore" });
  else broken.kill();
}
process.exit(failed ? 1 : 0);
