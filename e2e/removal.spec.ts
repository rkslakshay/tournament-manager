import { expect, test } from "@playwright/test";
import { openSection, startedTournament } from "./helpers";

test("an organizer removes a tournament, on purpose only, and it is gone everywhere", async ({
  page,
  request,
  browser,
}) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/t/${slug}`);
  await expect(visitor.getByRole("heading", { name: "Match Day Cup" })).toBeVisible();
  await expect(visitor.getByText("Updates automatically")).toBeVisible();

  await page.goto(adminUrl);
  await openSection(page, "Access");
  const open = page.getByRole("button", { name: "Remove tournament…" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Remove this tournament for good?" });
  await expect(dialog).toContainText("cannot be undone");
  const confirm = dialog.getByRole("button", { name: "Remove for good" });
  await expect(confirm).toBeDisabled();
  // Enter by reflex, or a second click where the first one was, only closes it.
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();

  await open.click();
  const name = dialog.getByLabel("Type Match Day Cup to confirm");
  await name.fill("Match Day");
  await expect(confirm).toBeDisabled();
  await name.press("Enter");
  await expect(dialog).toBeVisible();
  await name.fill("Match Day Cup");
  await confirm.click();

  await expect(page.getByRole("heading", { name: "Tournament removed" })).toBeVisible();
  // The visitor did nothing and learns it too.
  await expect(visitor.getByRole("heading", { name: "Tournament removed" })).toBeVisible();
  expect((await request.get(`/t/${slug}`)).status()).toBe(404);
  expect((await request.get(`/api/t/${slug}`)).status()).toBe(404);

  await page.goto("/dashboard");
  await expect(page.getByText("Your first tournament starts here")).toBeVisible();
});

test("a device that still holds the link of a removed tournament shows no error", async ({
  page,
  request,
}) => {
  const { slug, adminUrl } = await startedTournament(request, { format: "ROUND_ROBIN" }, [
    "Ants",
    "Bees",
  ]);
  await page.goto(adminUrl);
  await expect(page.getByText("You are managing this tournament")).toBeVisible();
  const token = decodeURIComponent(adminUrl.split("#token=")[1]!);
  const removed = await request.delete(`/api/t/${slug}`, {
    headers: { authorization: `Bearer ${token}` },
    data: { name: "Match Day Cup" },
  });
  expect(removed.status()).toBe(204);
  await expect(page.getByRole("heading", { name: "Tournament removed" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("Your first tournament starts here")).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("tournament pages ask search engines to stay away, and the site explains itself", async ({
  page,
  request,
}) => {
  const { slug } = await startedTournament(request, { format: "ROUND_ROBIN" }, ["Ants", "Bees"]);
  for (const path of [
    `/t/${slug}`,
    `/t/${slug}/admin`,
    `/api/t/${slug}`,
    `/t/${slug}/opengraph-image`,
  ])
    expect((await request.get(path)).headers()["x-robots-tag"], path).toBe("noindex");
  // It stays for a minute at most, so a removed tournament does not live on in a picture.
  const picture = await request.get(`/t/${slug}/opengraph-image`);
  expect(picture.headers()["cache-control"]).toBe("public, max-age=60, s-maxage=60");
  expect((await request.get("/")).headers()["x-robots-tag"]).toBeUndefined();

  await page.goto(`/t/${slug}`);
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy and contact" }).click();
  await expect(page.getByRole("heading", { name: "Privacy and contact" })).toBeVisible();
  await expect(page.getByRole("link", { name: "issue list on GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/rkslakshay/tournament-manager/issues",
  );
  expect(await page.context().cookies()).toEqual([]);
});

test("a page that asks again gets a short answer while nothing changed", async ({
  page,
  request,
}) => {
  const { slug } = await startedTournament(request, { format: "ROUND_ROBIN" }, ["Ants", "Bees"]);
  const url = `/api/t/${slug}`;
  const first = await request.get(url);
  const again = await request.get(url, { headers: { "if-none-match": first.headers().etag! } });
  expect(again.status()).toBe(304);
  expect((await again.body()).length).toBe(0);
  // In a real browser the page sees the whole view either way.
  await page.goto(`/t/${slug}`);
  const teams = await page.evaluate(async (address) => {
    const read = async () => (await (await fetch(address, { cache: "no-cache" })).json()) as never;
    return [await read(), await read()].map((view: { teams: unknown[] }) => view.teams.length);
  }, url);
  expect(teams).toEqual([2, 2]);
});
