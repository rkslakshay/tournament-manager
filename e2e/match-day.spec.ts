import { expect, test, type APIRequestContext } from "@playwright/test";

/** A started tournament, created through the API. */
async function startedTournament(
  request: APIRequestContext,
  config: Record<string, unknown>,
  names: string[],
) {
  const created = await request.post("/api/tournaments", {
    data: { name: "Match Day Cup", sport: "Football", config },
  });
  const { slug, adminToken } = (await created.json()) as { slug: string; adminToken: string };
  const headers = { authorization: `Bearer ${adminToken}` };
  await request.post(`/api/t/${slug}/teams`, { headers, data: { names } });
  expect((await request.post(`/api/t/${slug}/start`, { headers })).ok()).toBe(true);
  await request.post(`/api/t/${slug}/schedule`, {
    headers,
    data: { venues: ["Court 1"], startTime: "2027-01-10T04:30:00Z", slotMinutes: 30 },
  });
  return { slug, adminUrl: `/t/${slug}/admin?token=${encodeURIComponent(adminToken)}` };
}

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
  await page.getByRole("dialog").getByRole("button", { name: "Clear result" }).click();
  await expect(page.getByRole("status")).toHaveText("Result cleared");
  await expect(page.getByText("0 of 3 matches played")).toBeVisible();
  await page.getByRole("button", { name: "To play (3)" }).click();
  await expect(form.getByLabel("Loins score")).toHaveValue("");

  // Misspelt name, noticed after the start.
  await page.getByText("Edit team names").click();
  const row = page.getByRole("listitem").filter({ has: page.getByLabel("New name for Loins") });
  await row.getByRole("textbox").fill("Lions");
  await row.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByRole("status")).toHaveText("Renamed to Lions");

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
