import { expect, test, type Page } from "./test";
import { openSection, startedTournament } from "./helpers";

test("a result entered in admin appears on an open public page without reload", async ({
  browser,
  request,
}) => {
  // Arrange through the API: a started 2-team league.
  const created = await request.post("/api/tournaments", {
    data: { name: "Realtime Derby", sport: "Football", config: { format: "ROUND_ROBIN" } },
  });
  const { slug, adminToken } = (await created.json()) as { slug: string; adminToken: string };
  const auth = { Authorization: `Bearer ${adminToken}` };
  await request.post(`/api/t/${slug}/teams`, {
    data: { names: ["Rovers", "United"] },
    headers: auth,
  });
  await request.post(`/api/t/${slug}/start`, { headers: auth });

  const viewerContext = await browser.newContext();
  const organizerContext = await browser.newContext();
  const viewer = await viewerContext.newPage();
  const organizer = await organizerContext.newPage();

  await viewer.goto(`/t/${slug}`);
  await expect(viewer.locator("[data-live-mode='live']")).toBeVisible();
  // Marker that would vanish if the page reloaded.
  await viewer.evaluate(() => ((window as unknown as { marker: string }).marker = "no-reload"));
  await expect(viewer.getByRole("table", { name: "League" }).getByRole("row").nth(1)).toContainText(
    "0",
  );

  await organizer.goto(`/t/${slug}/admin?token=${encodeURIComponent(adminToken)}`);
  const form = organizer.getByRole("form", { name: /Rovers vs United|United vs Rovers/ });

  // Going live shows up for the viewer.
  await form.getByRole("button", { name: "Mark live" }).click();
  await expect(viewer.getByRole("heading", { name: "Live now" })).toBeVisible();

  // The final score shows up too, and the derived table updates.
  await form.getByLabel("Rovers score").fill("2");
  await form.getByLabel("United score").fill("1");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(organizer.getByRole("status")).toContainText("Result saved");

  await expect(viewer.getByRole("heading", { name: "Live now" })).toHaveCount(0);
  const leader = viewer.getByRole("table", { name: "League" }).getByRole("row").nth(1);
  await expect(leader).toContainText("Rovers");
  await expect(leader.getByRole("cell").last()).toHaveText("3");
  await expect(viewer.getByText("Champion: Rovers")).toBeVisible();
  expect(await viewer.evaluate(() => (window as unknown as { marker?: string }).marker)).toBe(
    "no-reload",
  );

  await viewerContext.close();
  await organizerContext.close();
});

test("a hidden tab disconnects, and catches up when it is shown again", async ({ page }) => {
  const names = ["Reds", "Blues"];
  const { slug, adminUrl } = await startedTournament(
    page.request,
    { format: "ROUND_ROBIN" },
    names,
  );
  const setVisibility = (state: "hidden" | "visible") =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  let requests = 0;
  page.on("request", (r) => {
    if (r.url().includes(`/api/t/${slug}`)) requests += 1;
  });

  await page.goto(`/t/${slug}`);
  await expect(page.locator("[data-live-mode='live']")).toBeVisible();
  await setVisibility("hidden");
  const before = requests;

  // A change that a connected page would refetch for at once.
  const headers = { authorization: `Bearer ${decodeURIComponent(adminUrl.split("#token=")[1]!)}` };
  const view = await (await page.request.get(`/api/t/${slug}`)).json();
  const matchId = view.stages[0].matches[0].id as string;
  const live = await page.request.put(`/api/t/${slug}/matches/${matchId}/status`, {
    headers,
    data: { status: "LIVE" },
  });
  expect(live.ok()).toBe(true);
  await page.waitForTimeout(1500);
  expect(requests).toBe(before);
  await expect(page.getByRole("heading", { name: "Live now" })).toHaveCount(0);

  await setVisibility("visible");
  await expect(page.getByRole("heading", { name: "Live now" })).toBeVisible();
});

test("a result saved while the page is still connecting is not missed", async ({
  page,
  request,
}) => {
  const { slug, headers } = await startedTournament(request, { format: "SINGLE_ELIM" }, [
    "Ants",
    "Bees",
  ]);
  // The page is made before the result, and listens for changes only after it.
  let connect = () => {};
  const saved = new Promise<void>((resolve) => (connect = resolve));
  await page.route("**/events", async (route) => {
    await saved;
    await route.continue();
  });
  await page.goto(`/t/${slug}`);
  const view = await (await request.get(`/api/t/${slug}`)).json();
  const match = view.stages[0].matches[0];
  const response = await request.put(`/api/t/${slug}/matches/${match.id}/result`, {
    headers,
    data: { homeScore: 2, awayScore: 0 },
  });
  expect(response.ok()).toBe(true);
  connect();
  await expect(page.getByText("Champion: Ants")).toBeVisible();
});

/** Keeps the numbers of played matches the page has shown, in order, in `<html data-shown>`. */
const noteWhatIsShown = (page: Page) =>
  page.evaluate(() => {
    const seen = () => /(\d) of 6 matches played/.exec(document.body.innerText)?.[1] ?? "";
    const note = () => {
      const { shown = "" } = document.documentElement.dataset;
      if (!shown.endsWith(seen())) document.documentElement.dataset.shown = shown + seen();
    };
    document.documentElement.dataset.shown = seen();
    new MutationObserver(note).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });

test("an older answer that arrives late does not bring back an older score", async ({
  page,
  request,
}) => {
  const { slug, headers } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
    "Cats",
    "Dogs",
  ]);
  const save = async (index: number) => {
    const view = await (await request.get(`/api/t/${slug}`)).json();
    const { id } = view.stages[0].matches[index];
    const response = await request.put(`/api/t/${slug}/matches/${id}/result`, {
      headers,
      data: { homeScore: 2, awayScore: 1 },
    });
    expect(response.ok()).toBe(true);
  };
  const played = (n: number) => page.getByText(`${n} of 6 matches played`);
  const first = page.waitForResponse(`**/api/t/${slug}`);
  await page.goto(`/t/${slug}`);
  await first;

  // The answer with one result is made at once, but stays on its way until two are shown.
  let deliver = () => {};
  const shown = new Promise<void>((resolve) => (deliver = resolve));
  let made = () => {};
  const answered = new Promise<void>((resolve) => (made = resolve));
  await page.route(
    `**/api/t/${slug}`,
    async (route) => {
      const response = await route.fetch();
      made();
      await shown;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await save(0);
  await answered;
  await save(1);
  await expect(played(2)).toBeVisible();

  await noteWhatIsShown(page);
  const late = page.waitForResponse(`**/api/t/${slug}`);
  deliver();
  await (await late).finished();
  await save(2);
  await expect(played(3)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-shown", "23");
});

test("a saved result does not disappear behind an answer from before it", async ({
  page,
  request,
}) => {
  const { slug, headers, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
    "Cats",
    "Dogs",
  ]);
  const first = page.waitForResponse(`**/api/t/${slug}`);
  await page.goto(adminUrl);
  await openSection(page, "Results");
  await first;

  // Another organizer marks a match live. The answer with that is held back, as are all after it.
  const held: Array<() => Promise<void>> = [];
  await page.route(`**/api/t/${slug}`, async (route) => {
    const response = await route.fetch();
    held.push(() => route.fulfill({ response }));
  });
  const view = await (await request.get(`/api/t/${slug}`)).json();
  await request.put(`/api/t/${slug}/matches/${view.stages[0].matches[5].id}/status`, {
    headers,
    data: { status: "LIVE" },
  });
  await expect.poll(() => held.length).toBe(1);

  const form = page.getByRole("form").first();
  await form.getByRole("spinbutton").nth(0).fill("2");
  await form.getByRole("spinbutton").nth(1).fill("1");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Result saved")).toBeVisible();
  await expect(page.getByText("1 of 6 matches played")).toBeVisible();
  await noteWhatIsShown(page);
  const late = page.waitForResponse(`**/api/t/${slug}`);
  await held[0]!();
  await (await late).finished();
  // Two drawings later the page would have shown it.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect(page.locator("html")).toHaveAttribute("data-shown", "1");
});

test("a result whose answer is lost is shown as what it is: saved", async ({ page, request }) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
    "Cats",
    "Dogs",
  ]);
  // Without live updates, so that only what the page does itself counts.
  await page.route("**/events", (route) => route.abort());
  await page.goto(adminUrl);
  await openSection(page, "Results");
  await page.route(`**/api/t/${slug}/matches/*/result`, async (route) => {
    await route.fetch();
    await route.abort();
  });
  const form = page.getByRole("form").first();
  await form.getByRole("spinbutton").nth(0).fill("2");
  await form.getByRole("spinbutton").nth(1).fill("1");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("No answer from the server")).toBeVisible();
  await expect(page.getByText("1 of 6 matches played")).toBeVisible({ timeout: 3_000 });
});
