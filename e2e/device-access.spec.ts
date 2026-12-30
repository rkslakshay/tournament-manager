import { expect, test, type Page } from "./test";
import { openSection, startedTournament } from "./helpers";

async function markFirstMatchLive(page: Page) {
  await page.getByRole("button", { name: "Mark live" }).first().click();
}

test("opening a wrong admin link does not lose the access this device has", async ({
  page,
  request,
}) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  await page.goto(adminUrl);
  await expect(page.getByRole("button", { name: "Mark live" })).toBeVisible();

  // Links made before codes moved behind the # are still understood.
  await page.goto(`/t/${slug}/admin?token=wrong`);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("not valid");
  await markFirstMatchLive(page);
  await expect(page.getByRole("status")).toHaveText("Match is live");
  await page.reload();
  await expect(page.getByRole("button", { name: "End live" })).toBeVisible();
});

test("the code leaves the address at once, without asking the server for the page again", async ({
  page,
  request,
}) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  const asked: string[] = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (pathname === `/t/${slug}/admin`) asked.push(r.resourceType());
  });
  const clean = new RegExp(`/t/${slug}/admin$`);
  await page.goto(adminUrl);
  await expect(page).toHaveURL(clean);
  await page.getByLabel("Ants score").fill("2");
  // The link opened again on the same page.
  await page.evaluate((hash) => (window.location.hash = hash), adminUrl.split("#")[1] ?? "");
  await expect(page).toHaveURL(clean);
  await expect(page.getByLabel("Ants score")).toHaveValue("2");
  // It stays away when the page is drawn again, and when somebody goes elsewhere and back.
  await page.getByRole("link", { name: "Public page" }).click();
  await expect(page).toHaveURL(new RegExp(`/t/${slug}$`));
  await page.goBack();
  await expect(page).toHaveURL(clean);
  await expect(page.getByLabel("Ants score")).toBeVisible();
  expect(asked.filter((kind) => kind !== "document")).toEqual([]);
});

test("a link from before codes moved behind the # leaves no code in the history", async ({
  page,
  request,
}) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  await page.goto(adminUrl.replace("#", "?"));
  await expect(page.getByLabel("Ants score")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/t/${slug}/admin$`));
  const token = decodeURIComponent(adminUrl.split("#token=")[1] ?? "");
  const kept = await page.evaluate(() => JSON.stringify(window.history.state));
  expect(kept.includes(token)).toBe(false);
});

test("a shared computer can be made to forget a tournament", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  await page.goto(adminUrl);
  await openSection(page, "Access");
  // Kept where the organizer finds it again: a mail of their own with exactly this link in it.
  const mail = await page.getByRole("link", { name: "Email it to myself" }).getAttribute("href");
  expect(mail).toMatch(/^mailto:\?/);
  expect(new URL(mail ?? "").searchParams.get("body")).toContain(adminUrl);
  await page.getByRole("button", { name: "Remove from this device" }).click();
  const dialog = page.getByRole("dialog", { name: "Remove from this device?" });
  await expect(dialog).toContainText("only way back in");
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "Admin link needed" })).toBeVisible();

  await page.getByRole("link", { name: "contact", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Contact", exact: true })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Demo tournaments" })).toBeVisible();
  await expect(page.getByText("Match Day Cup")).toHaveCount(0);
  await page.goto(`/t/${slug}/admin`);
  await expect(page.getByRole("heading", { name: "Admin link needed" })).toBeVisible();
  // The saved link still works.
  await page.goto(adminUrl);
  await expect(page.getByRole("button", { name: "Mark live" })).toBeVisible();
});

test("replacing the admin link stops every old one, on other devices too", async ({
  page,
  request,
  browser,
}) => {
  const { adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  const helper = await (await browser.newContext()).newPage();
  for (const p of [page, helper]) {
    await p.goto(adminUrl);
    await expect(p.getByRole("button", { name: "Mark live" })).toBeVisible();
    await expect(p).toHaveURL(/\/admin$/);
  }

  const dialog = page.getByRole("dialog", { name: "Replace the admin link?" });
  await openSection(page, "Access");
  await page.getByRole("button", { name: "Replace admin link…" }).click();
  await expect(dialog).toContainText("every old admin link stops working");
  await dialog.getByRole("button", { name: "Make a new link" }).click();
  const newUrl = await dialog.getByLabel("New admin link").inputValue();
  const stop = dialog.getByRole("button", { name: "Stop all old links" });
  await expect(stop).toBeDisabled();
  await dialog.getByLabel("I have saved the new link").check();

  // The reply to the last step is lost: the server has switched, the page does not know yet.
  await page.route("**/admin-link", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await stop.click();
  await expect(dialog.getByRole("alert")).toContainText("Please try again");
  await page.unroute("**/admin-link");
  await stop.click();
  await expect(page.getByRole("status")).toContainText("All old links have stopped working");

  // This device goes on with the new code.
  await openSection(page, "Results");
  await markFirstMatchLive(page);
  await expect(page.getByRole("status")).toHaveText("Match is live");
  // The helper's open page is refused at the next action, and forgets the old code.
  await helper.getByRole("button", { name: "End live" }).click();
  await expect(helper.getByRole("main").getByRole("alert")).toContainText("it was replaced");
  await expect(helper.getByRole("heading", { name: "Admin link needed" })).toBeVisible();
  // The old link itself, as found in a browser history, is refused on opening.
  await helper.goto("/");
  await helper.goto(adminUrl);
  await expect(helper.getByRole("heading", { name: "Admin link needed" })).toBeVisible();
  // Pasting the new link into the same page works without a reload.
  await helper.goto(newUrl);
  await expect(helper.getByRole("button", { name: "End live" })).toBeVisible();
  await helper.context().close();
});
