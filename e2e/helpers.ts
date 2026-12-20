import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** A started and scheduled tournament, created through the API. */
export async function startedTournament(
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
  return { slug, adminUrl: `/t/${slug}/admin#token=${encodeURIComponent(adminToken)}` };
}

/** Small screens show one section of the admin page at a time; wide ones show all of them. */
export async function openSection(page: Page, name: string) {
  const tab = page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("button", { name, exact: true });
  await expect(page.getByText("You are managing this tournament")).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) < 1024) await tab.click();
}

/** Open the settings of one team after the start. */
export async function openTeam(page: Page, name: string) {
  await openSection(page, "Teams");
  const panel = page.locator("details").filter({ hasText: "Teams: names, points, withdrawals" });
  const summary = panel.locator("summary").first();
  if ((await panel.first().getAttribute("open")) === null) await summary.click();
  await panel.locator("li summary").filter({ hasText: name }).click();
}
