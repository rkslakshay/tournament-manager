import { expect, test } from "./test";
import { startedTournament } from "./helpers";

const TEAMS = ["Ants", "Bees", "Cats", "Dogs"];
const phone = (project: string) => project === "mobile";

test("the theme follows the system until it is chosen, and the choice stays", async ({ page }) => {
  const html = page.locator("html");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  // A page that was not found is built in the browser, without the script in its head.
  expect((await page.goto("/t/nothing-here"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await expect(html).toHaveAttribute("data-theme", "dark");
});

test("the dashboard lists what this device manages", async ({ page, request }, info) => {
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Your first tournament starts here" }),
  ).toBeVisible();

  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, TEAMS);
  await page.goto(adminUrl);
  await expect(page.getByText("You are managing this tournament")).toBeVisible();
  await page.goto("/");
  if (phone(info.project.name)) await page.getByRole("button", { name: "Menu" }).click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Dashboard" })
    .filter({ visible: true })
    .click();
  await expect(page.getByText("0 of 6 played")).toBeVisible();
  const chips = page.getByRole("group", { name: "Which tournaments" });
  await chips.getByRole("button", { name: "Finished" }).click();
  await expect(page.getByText("No tournaments here right now.")).toBeVisible();
  await chips.getByRole("button", { name: "Running" }).click();
  await expect(page.getByRole("link", { name: "Public page of Match Day Cup" })).toBeVisible();
  await page.getByRole("link", { name: "Match Day Cup", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/t/${slug}/admin`));
});

test("a tournament that was not finished can be continued", async ({ page }) => {
  await page.goto("/new?start=scratch");
  await page.getByLabel("Tournament name").fill("Half a Cup");
  await page.getByLabel("Sport").fill("Chess");
  await page.getByLabel("About how many teams or players?").fill("12");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: /Swiss system/ }).check();
  await page.reload();
  await page.getByRole("button", { name: "Continue with it" }).click();
  await expect(page.getByLabel("Tournament name")).toHaveValue("Half a Cup");
  await expect(page.getByLabel("About how many teams or players?")).toHaveValue("12");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("radio", { name: /Swiss system/ })).toBeChecked();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Create tournament" }).click();
  await expect(page.getByRole("heading", { name: "Tournament created" })).toBeVisible();
  await page.goto("/new?start=scratch");
  await expect(page.getByLabel("Tournament name")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Continue with it" })).toHaveCount(0);
});

test("a bracket can be made smaller and larger", async ({ page, request }, info) => {
  test.skip(phone(info.project.name), "phones show one round at a time");
  const { slug } = await startedTournament(
    request,
    { format: "SINGLE_ELIM" },
    Array.from({ length: 32 }, (_, i) => `Team ${i + 1}`),
  );
  await page.goto(`/t/${slug}`);
  await page.getByRole("tab", { name: "Bracket" }).click();
  const size = page.getByRole("group", { name: "Bracket size" });
  const width = async () =>
    (await page.getByText("Final", { exact: true }).first().boundingBox())!.x;
  const before = await width();
  await size.getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(width).toBeLessThan(before);
  await size.getByRole("button", { name: "Full size" }).click();
  await expect.poll(width).toBe(before);
});

test("a double elimination has one size control for all its brackets", async ({
  page,
  request,
}, info) => {
  test.skip(phone(info.project.name), "phones show one round at a time");
  const { slug } = await startedTournament(
    request,
    { format: "DOUBLE_ELIM" },
    Array.from({ length: 8 }, (_, i) => `Team ${i + 1}`),
  );
  await page.goto(`/t/${slug}`);
  await page.getByRole("tab", { name: "Bracket" }).click();
  await expect(page.getByRole("heading", { name: "Losers bracket" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Bracket size" })).toHaveCount(1);
});

test("a dashboard that cannot load does not say it is empty", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Red Lions",
    "Blue Sharks",
  ]);
  await page.goto(adminUrl);
  await expect(page.getByText("You are managing this tournament")).toBeVisible();
  await page.route(`**/api/t/${slug}`, (route) => route.abort());
  await page.goto("/dashboard");
  const failed = page.getByRole("heading", { name: "Your tournaments could not be loaded" });
  await expect(failed).toBeVisible();
  await expect(page.getByText("Your first tournament starts here")).toHaveCount(0);
  await page.unroute(`**/api/t/${slug}`);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(failed).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Tournaments", exact: true })).toBeVisible();
});

test("Share copies the public address, never the admin one", async ({
  page,
  request,
  context,
  browserName,
}) => {
  // Playwright can allow reading the clipboard in Chromium only. WebKit even uses the clipboard of
  // the computer, with whatever somebody has copied there. So elsewhere: what the page hands over.
  const real = browserName === "chromium";
  if (real) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  else
    await page.addInitScript(() => {
      let copied = "";
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => void (copied = text),
          readText: async () => copied,
        },
      });
    });
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Red Lions",
    "Blue Sharks",
  ]);
  await page.goto(adminUrl);
  await page.getByRole("button", { name: "Copy public link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${new URL(page.url()).origin}/t/${slug}`,
  );
});
