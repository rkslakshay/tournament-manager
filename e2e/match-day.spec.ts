import { expect, test } from "@playwright/test";
import { openSection, openTeam, startedTournament } from "./helpers";

test("organizer finds the next match, and fixes a wrong result and a wrong name", async ({
  page,
  request,
}) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Loins",
    "Sharks",
    "Eagles",
  ]);
  await page.goto(adminUrl);

  // Only open matches are listed, with the place and time.
  await expect(page.getByText("0 of 3 matches played")).toBeVisible();
  const forms = page.getByRole("form", { name: / vs / });
  await expect(forms).toHaveCount(3);
  await expect(forms.first()).toContainText("Court 1");

  const form = page.getByRole("form", { name: /Loins vs Sharks|Sharks vs Loins/ });
  await form.getByLabel("Loins score").fill("9");
  await form.getByLabel("Sharks score").fill("0");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Result saved");
  await expect(page.getByRole("status")).toBeInViewport();
  await expect(forms).toHaveCount(2);

  // Wrong match: clear it, after a confirmation.
  await page.getByRole("button", { name: "Finished (1)" }).click();
  await page.getByRole("button", { name: "Clear…" }).click();
  const dialog = page.getByRole("dialog", { name: "Clear this result?" });
  // Pressing Enter by reflex must not destroy anything.
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Clear result" }).click();
  // The message keeps the old score, so a mistaken clear can be undone by typing it again.
  await expect(page.getByRole("status")).toHaveText(
    /Cleared (Loins 9–0 Sharks|Sharks 0–9 Loins)\. To undo, enter it again\./,
  );
  await expect(page.getByText("0 of 3 matches played")).toBeVisible();
  await page.getByRole("button", { name: "To play (3)" }).click();
  await expect(form.getByLabel("Loins score")).toHaveValue("");

  // Misspelt name, noticed after the start.
  await openTeam(page, "Loins");
  const row = page.getByRole("listitem").filter({ has: page.getByLabel("New name for Loins") });
  await row.getByLabel("New name for Loins").fill("Lions");
  await row.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByRole("status")).toHaveText("Renamed Loins to Lions");

  // A player looks up only their own matches.
  await page.goto(`/t/${slug}`);
  await page.getByRole("tab", { name: "Fixtures" }).click();
  await expect(page.locator("time")).toHaveCount(3);
  await page.getByLabel("Show").selectOption({ label: "Lions" });
  await expect(page.locator("time")).toHaveCount(2);

  // The home page leads back to the tournament on this device.
  await page.goto("/");
  await page
    .getByRole("region", { name: "Your tournaments" })
    .getByRole("link", { name: /Match Day Cup/ })
    .click();
  await expect(page.getByText("0 of 3 matches played")).toBeVisible();
});

test("a Swiss game can end in a draw", async ({ page, request }) => {
  const { adminUrl } = await startedTournament(request, { format: "SWISS", swissRounds: 1 }, [
    "Ann",
    "Bob",
  ]);
  await page.goto(adminUrl);
  const form = page.getByRole("form", { name: / vs / });
  await expect(form.getByText("Decided in")).toHaveCount(0);
  await form.getByLabel("Ann score").fill("1");
  await form.getByLabel("Bob score").fill("1");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Result saved");
});

test("clearing a shoot-out keeps who won it, so it can be entered again", async ({
  page,
  request,
}) => {
  const { adminUrl } = await startedTournament(request, { format: "SINGLE_ELIM" }, [
    "Ants",
    "Bees",
  ]);
  await page.goto(adminUrl);
  await page.getByLabel("Ants score").fill("1");
  await page.getByLabel("Bees score").fill("1");
  await page.getByLabel("Decided in").selectOption("PENALTIES");
  await page.getByLabel("Shoot-out winner").selectOption({ label: "Bees" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: /^Finished/ }).click();
  await page.getByRole("button", { name: "Clear…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear result" }).click();
  await expect(page.getByRole("status")).toContainText("(Bees won on penalties)");
});

test("a team leaves halfway, and comes back", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "SWISS", swissRounds: 2 }, [
    "Ann",
    "Bob",
    "Cem",
    "Dia",
  ]);
  await page.goto(adminUrl);
  await expect(page.getByText("0 of 2 matches played")).toBeVisible();
  await openTeam(page, "Ann");
  await page.getByRole("button", { name: "Withdraw Ann" }).click();
  const dialog = page.getByRole("dialog", { name: "Withdraw Ann?" });
  await expect(dialog).toContainText("Results it already has stay.");
  await dialog.getByRole("button", { name: "Withdraw team" }).click();
  await expect(page.getByRole("status")).toContainText("Ann has withdrawn");
  await openSection(page, "Results");
  await expect(page.getByText("1 of 2 matches played")).toBeVisible();

  // The next round is paired when the last match ends, and Ann's match in it is settled at once.
  const form = page.getByRole("form", { name: / vs / });
  await form.getByRole("spinbutton").first().fill("2");
  await form.getByRole("spinbutton").last().fill("1");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("3 of 4 matches played")).toBeVisible();
  await expect(form).toHaveCount(1);
  await expect(form).not.toHaveAccessibleName(/Ann/);

  await page.goto(`/t/${slug}`);
  await expect(page.getByRole("row", { name: /Ann/ }).first()).toContainText("withdrawn");
  await page.goto(adminUrl);
  await openTeam(page, "Ann");
  await page.getByRole("button", { name: "Let Ann back in" }).click();
  // The match it lost while it was away can be played after all.
  const back = page.getByRole("dialog", { name: "Let Ann back in?" });
  await expect(back.getByRole("checkbox")).toBeChecked();
  await back.getByRole("button", { name: "Let back in" }).click();
  await expect(page.getByRole("status")).toContainText("Ann is back");
});
