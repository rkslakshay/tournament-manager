import { expect, test, type Page } from "./test";

/**
 * Open a page as on a slow connection: it can be read and typed into, but none of its scripts has
 * arrived. They arrive when the returned function is called.
 */
async function openWithoutScripts(page: Page, url: string) {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto(url, { waitUntil: "commit" });
  return arrive;
}

const name = (page: Page) => page.getByLabel("Tournament name");
const sport = (page: Page) => page.getByRole("combobox", { name: "Sport" });
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });
/** Drawn from what the form knows, so it shows that the scripts run and have the typed text. */
const preview = (page: Page) => page.locator("aside[aria-label=Preview]");

test("a name typed before the scripts arrive stays, through every sport, to the tournament", async ({
  page,
}) => {
  const arrive = await openWithoutScripts(page, "/new?start=scratch");
  await name(page).fill("Typed Early Cup");
  arrive();
  for (const choice of ["Chess", "Volleyball", "Football"]) {
    await sport(page).fill(choice);
    await expect(name(page)).toHaveValue("Typed Early Cup");
    await expect(sport(page)).toHaveValue(choice);
  }
  await expect(preview(page)).toContainText("Typed Early Cup");

  await next(page).click();
  await expect(page.getByRole("heading", { name: /Step 2/ })).toBeAttached();
  await next(page).click();
  await page.getByRole("button", { name: "Create tournament" }).click();
  await expect(page.getByLabel("Admin link")).toHaveValue(/\/t\/typed-early-cup-/);
});

test("every field typed into early counts, with the rules of the sport", async ({ page }) => {
  const arrive = await openWithoutScripts(page, "/new?start=scratch");
  await name(page).fill("Early Open");
  await sport(page).fill("Volleyball");
  await page.getByLabel("About how many teams or players?").fill("12");
  arrive();
  await expect(preview(page)).toContainText("Early Open");
  await expect(preview(page)).toContainText("Volleyball");
  await expect(preview(page)).toContainText("Teams12");
  await expect(page.getByLabel("About how many teams or players?")).toHaveValue("12");
  await next(page).click();
  await expect(page.getByRole("combobox", { name: /match/i }).first()).toHaveValue("BO5");
});

test("only with the keyboard: typed on both sides of the moment the scripts arrive", async ({
  page,
}) => {
  const arrive = await openWithoutScripts(page, "/new?start=scratch");
  await name(page).focus();
  await page.keyboard.type("Key");
  // Next does nothing yet; it must not send the form away with the text.
  await page.keyboard.press("Enter");
  arrive();
  await expect(preview(page)).toContainText("Key");
  await expect(name(page)).toBeFocused();
  await page.keyboard.type("board Cup");
  await page.keyboard.press("Tab");
  await expect(sport(page)).toBeFocused();
  await page.keyboard.type("Chess");
  await expect(name(page)).toHaveValue("Keyboard Cup");
  // On to the number: in WebKit, Enter belongs to the open list of suggestions of the sport.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Step 2/ })).toBeAttached();
});

test("pressing Next before the scripts arrive loses nothing", async ({ page }) => {
  const arrive = await openWithoutScripts(page, "/new?start=scratch");
  await name(page).fill("Impatient Cup");
  await next(page).click();
  arrive();
  await expect(preview(page)).toContainText("Impatient Cup");
  await expect(page).toHaveURL(/start=scratch/);
});

test("a form left empty still says what is missing, and typing takes it away", async ({ page }) => {
  const arrive = await openWithoutScripts(page, "/new?start=scratch");
  await sport(page).fill("Chess");
  arrive();
  await expect(preview(page)).toContainText("Chess");
  await next(page).click();
  await expect(page.getByText("Name is required")).toBeVisible();
  await expect(name(page)).toHaveAttribute("aria-invalid", "true");
  await name(page).fill("Named at last");
  await expect(page.getByText("Name is required")).toHaveCount(0);
  await next(page).click();
  await expect(page.getByRole("heading", { name: /Step 2/ })).toBeAttached();
});

test("the search of real competitions finds what was typed early", async ({ page }) => {
  const arrive = await openWithoutScripts(page, "/competitions");
  await page.getByRole("searchbox").fill("wimbledon");
  arrive();
  await expect(page.getByRole("heading", { name: "Results", exact: true })).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("wimbledon");
  await expect(page).toHaveURL(/q=wimbledon/);
});

test("choices made early count together: a list, a box and a slider", async ({ page }) => {
  const arrive = await openWithoutScripts(page, "/competitions");
  await page.getByRole("searchbox").fill("cup");
  const filters = page.getByRole("search");
  const phone = filters.getByText("Filters", { exact: true });
  if (await phone.isVisible()) await phone.click();
  await filters
    .getByLabel("Sport", { exact: true })
    .locator("visible=true")
    .selectOption("Cricket");
  await filters.getByRole("checkbox").locator("visible=true").check();
  arrive();
  await expect(page).toHaveURL(/q=cup/);
  await expect(page).toHaveURL(/sport=Cricket/);
  await expect(page).toHaveURL(/verified=/);
  await expect(page.getByRole("searchbox")).toHaveValue("cup");
  await expect(filters.getByRole("checkbox").locator("visible=true")).toBeChecked();

  const arriveAgain = await openWithoutScripts(page, "/");
  await page.getByRole("slider").fill("20");
  arriveAgain();
  await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "20 teams");
  await expect(page.getByRole("slider")).toHaveValue("20");
});
