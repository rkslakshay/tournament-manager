import { expect, test, type Page } from "@playwright/test";
import { startedTournament } from "./helpers";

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

  await page.goto(`/t/${slug}/admin?token=wrong`);
  await markFirstMatchLive(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("not valid");
  await markFirstMatchLive(page);
  await expect(page.getByRole("status")).toHaveText("Match is live");
  await page.reload();
  await expect(page.getByRole("button", { name: "End live" })).toBeVisible();
});

test("a shared computer can be made to forget a tournament", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  await page.goto(adminUrl);
  await page.getByRole("button", { name: "Remove from this device" }).click();
  const dialog = page.getByRole("dialog", { name: "Remove from this device?" });
  await expect(dialog).toContainText("only way back in");
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "Admin link needed" })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Demo tournaments" })).toBeVisible();
  await expect(page.getByText("Match Day Cup")).toHaveCount(0);
  await page.goto(`/t/${slug}/admin`);
  await expect(page.getByRole("heading", { name: "Admin link needed" })).toBeVisible();
  // The saved link still works.
  await page.goto(adminUrl);
  await expect(page.getByRole("button", { name: "Mark live" })).toBeVisible();
});
