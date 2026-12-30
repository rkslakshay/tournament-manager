import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "./test";
import { openSection, openTeam, startedTournament } from "./helpers";

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

/** WCAG 2.x A and AA problems axe-core can detect, as readable lines. */
async function violations(page: Page): Promise<string[]> {
  // Not as a script of the page: its Content-Security-Policy refuses those.
  await page.evaluate(axe);
  return page.evaluate(async () => {
    // A button scrolled halfway under the sticky header is measured as half a button.
    window.scrollTo(0, 0);
    // Colours are wrong halfway through a hover or focus transition.
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished.catch(() => {})),
    );
    const { axe } = window as unknown as { axe: typeof import("axe-core") };
    const { violations } = await axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
    });
    return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)}`));
  });
}

/** Controls that are too small for a thumb, and fields that make iPhones zoom in. */
async function phoneProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => [
    ...(document.documentElement.scrollWidth > window.innerWidth
      ? [`page is ${document.documentElement.scrollWidth}px wide`]
      : []),
    ...[
      ...document.querySelectorAll<HTMLElement>(
        "main button, main select, main input, main summary",
      ),
    ]
      .filter((el) => el.offsetParent !== null && (el as HTMLInputElement).type !== "radio")
      .flatMap((el) => {
        const name = `${el.tagName} ${el.ariaLabel ?? el.textContent?.trim().slice(0, 30)}`;
        const height = el.getBoundingClientRect().height;
        const checkbox = (el as HTMLInputElement).type === "checkbox";
        const zooms =
          /INPUT|SELECT/.test(el.tagName) && parseFloat(getComputedStyle(el).fontSize) < 16;
        return [
          ...(height < 40 && !checkbox ? [`${name}: ${height}px tall`] : []),
          ...(zooms && !checkbox ? [`${name}: text under 16px`] : []),
        ];
      }),
  ]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`pages pass the automated accessibility checks (${colorScheme})`, async ({
    page,
    request,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    // Three teams: one bye, one open match, and a final waiting for a winner.
    const { slug, adminUrl } = await startedTournament(request, { format: "SINGLE_ELIM" }, [
      "Ants",
      "Bees",
      "Cats",
    ]);
    const found: Record<string, string[]> = {};
    const check = async (name: string) => {
      const problems = await violations(page);
      if (testInfo.project.name === "mobile") problems.push(...(await phoneProblems(page)));
      if (problems.length > 0) found[name] = problems;
    };

    await page.goto("/");
    await check("home");
    await page.goto("/privacy");
    await check("privacy");
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Your first tournament starts here" }),
    ).toBeVisible();
    await check("dashboard: empty");
    await page.goto("/new");
    await check("create: four ways");
    await page.goto("/new?start=template");
    await check("create: ready-made templates");
    await page.goto("/new?start=backup");
    await expect(page.getByLabel("Backup file")).toBeEnabled();
    await check("create: restore a backup");
    await page.goto("/competitions");
    await check("competitions");
    await page.goto("/competitions/indian-premier-league");
    await check("a competition");
    await page.goto("/competitions/fih-hockey-world-cup");
    await check("an approximated competition");
    await page.goto("/new?competition=indian-premier-league");
    await page.getByLabel("Tournament name").fill("A11y Cup");
    await check("import: basics");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await check("import: format");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await check("import: review");
    await page.goto("/new?start=scratch");
    await check("create: basics");
    await page.getByLabel("Tournament name").fill("A11y Cup");
    await page.getByLabel("Sport").fill("Chess");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await check("create: format");
    await page.getByRole("radio", { name: /Custom format/ }).check();
    await check("create: templates");
    await page.getByRole("button", { name: "Use Cup and plate" }).click();
    await page.getByText("Points and tiebreakers").click();
    await check("create: designer");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await check("create: review");
    await page.goto(adminUrl);
    await check("admin");
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Tournaments", exact: true })).toBeVisible();
    await check("dashboard");
    await page.goto(adminUrl);
    await openTeam(page, "Ants");
    await check("admin: a team");
    await openSection(page, "Results");
    const form = page.getByRole("form", { name: /Bees vs Cats|Cats vs Bees/ });
    await form.getByLabel("Bees score").fill("2");
    await form.getByLabel("Cats score").fill("1");
    await form.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: /^Finished/ }).click();
    await check("admin: finished, with a message");
    await page.getByRole("button", { name: "Clear…" }).click();
    await check("admin: confirmation");
    await page.goto(`/t/${slug}`);
    await check("public: bracket");
    await page.getByRole("tab", { name: "Fixtures" }).click();
    await check("public: fixtures");
    await page.getByRole("tab", { name: "Format" }).click();
    await check("public: format");
    const league = await startedTournament(
      request,
      { format: "ROUND_ROBIN", matchRule: { type: "BEST_OF", games: 3 } },
      ["Ants", "Bees", "Cats"],
    );
    await page.goto(league.adminUrl);
    await expect(page.getByLabel("Ants, game 1").first()).toBeVisible();
    await check("admin: games");
    await page.goto(`/t/${league.slug}`);
    await check("public: standings");
    await page.getByRole("table").getByRole("button", { name: "Ants" }).click();
    await check("public: one team");
    const cricket = await startedTournament(
      request,
      {
        format: "ROUND_ROBIN",
        overs: 20,
        bonus: { manual: 2 },
        tiebreakers: ["points", "netRunRate", "seed", "alphabetical"],
      },
      ["Ants", "Bees", "Cats"],
    );
    await page.goto(cricket.adminUrl);
    await page.getByText("Shortened by rain").first().click();
    await check("admin: overs and bonus points");
    await page.getByRole("button", { name: "No result" }).first().click();
    await expect(page.getByText("1 of 3 matches played")).toBeVisible();
    await openSection(page, "History");
    const history = page.locator("details").filter({ hasText: "History of changes" });
    if ((await history.getAttribute("open")) === null) await history.locator("summary").click();
    await expect(history.getByRole("listitem").first()).toBeVisible();
    await check("admin: history");
    await openSection(page, "Helpers");
    await page.getByLabel("Name of the helper").fill("Sam");
    await page.getByRole("button", { name: "Make a link" }).click();
    const helperLink = await page.getByLabel("Link for Sam").inputValue();
    await check("admin: a new helper");
    await openSection(page, "Backup");
    await check("admin: backup");
    await page.goto(helperLink);
    await expect(page.getByText("You are helping as scorekeeper")).toBeVisible();
    await check("admin: as a scorekeeper");
    const draft = await request.post("/api/tournaments", {
      data: { name: "Draft", sport: "Football", config: { format: "ROUND_ROBIN" } },
    });
    const { slug: draftSlug, adminToken } = (await draft.json()) as Record<string, string>;
    await request.post(`/api/t/${draftSlug}/teams`, {
      headers: { authorization: `Bearer ${adminToken}` },
      data: { names: [{ name: "Ants", region: "North", rating: 12 }, "Bees", "Cats", "Dogs"] },
    });
    await request.put(`/api/t/${draftSlug}/sign-ups`, {
      headers: { authorization: `Bearer ${adminToken}` },
      data: { open: true },
    });
    await request.post(`/api/t/${draftSlug}/sign-ups`, { data: { name: "Emus" } });
    await page.goto(`/t/${draftSlug}`);
    await expect(page.getByRole("heading", { name: "Take part" })).toBeVisible();
    await page.getByRole("button", { name: "Sign up" }).click();
    await check("public: sign-up with an error");
    await page.goto(`/t/${draftSlug}/admin#token=${adminToken}`);
    await openSection(page, "Format");
    await page.getByRole("button", { name: "Change format" }).click();
    await page.getByRole("radio", { name: /Groups/ }).check();
    await check("admin: before the start");
    await page.goto(`/t/${draftSlug}`);
    await check("public: before the start");
    await page.goto("/t/does-not-exist");
    await check("not found");
    expect(found).toEqual({});
  });
}
