import { expect, test } from "@playwright/test";

test.use({ timezoneId: "Asia/Kolkata", locale: "en-US" });

test("kick-off times are shown in the viewer's time zone, not the server's", async ({
  page,
  request,
}) => {
  const created = await request.post("/api/tournaments", {
    data: { name: "Time Zone Cup", sport: "Football", config: { format: "SINGLE_ELIM" } },
  });
  const { slug, adminToken } = (await created.json()) as { slug: string; adminToken: string };
  const headers = { authorization: `Bearer ${adminToken}` };
  await request.post(`/api/t/${slug}/teams`, { headers, data: { names: ["Reds", "Blues"] } });
  await request.post(`/api/t/${slug}/start`, { headers });
  const scheduled = await request.post(`/api/t/${slug}/schedule`, {
    headers,
    data: { venues: ["Court 1"], startTime: "2027-01-10T04:30:00Z", slotMinutes: 30 },
  });
  expect(scheduled.ok()).toBe(true);
  // The "Live now" strip is rendered on the server; the Fixtures tab only in the browser.
  const { stages } = (await (await request.get(`/api/t/${slug}`)).json()) as {
    stages: Array<{ matches: Array<{ id: string }> }>;
  };
  const live = await request.put(`/api/t/${slug}/matches/${stages[0]?.matches[0]?.id}/status`, {
    headers,
    data: { status: "LIVE" },
  });
  expect(live.ok()).toBe(true);

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`/t/${slug}`);
  await expect(page.getByRole("heading", { name: "Live now" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Live now" }).locator("time")).toContainText(
    "10:00 AM",
  );
  await page.getByRole("tab", { name: "Fixtures" }).click();
  await expect(page.locator("time")).toHaveCount(2);
  await expect(page.locator("time").last()).toContainText("10:00 AM");
  expect(errors).toEqual([]);
});
