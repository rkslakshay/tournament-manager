import { expect, type APIRequestContext } from "@playwright/test";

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
