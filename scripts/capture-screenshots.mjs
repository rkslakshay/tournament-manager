// `npm run screenshots`: regenerates docs/screenshots/*.png from a production build with the
// seeded demo tournaments. Uses its own database file and port, and cleans up afterwards.
import { mkdirSync } from "node:fs";
import { chromium, devices } from "@playwright/test";
import { api, openPanel, startDemoServer } from "./demo-server.mjs";

const OUT = "docs/screenshots";

/** A part-played double-elimination tournament created through the public API. */
async function createDoubleElimination(base) {
  const { slug, adminToken } = await api(base, "/api/tournaments", {
    body: { name: "Winter Double Cup", sport: "Table tennis", config: { format: "DOUBLE_ELIM" } },
  });
  const names = [
    "Red Lions",
    "Blue Sharks",
    "Green Eagles",
    "Black Wolves",
    "Golden Bears",
    "Silver Hawks",
    "Orange Tigers",
    "White Owls",
  ];
  await api(base, `/api/t/${slug}/teams`, { body: { names }, token: adminToken });
  let view = await api(base, `/api/t/${slug}/start`, { token: adminToken });
  for (let i = 0; i < 9; i++) {
    const next = view.stages[0].matches.find((m) => m.status === "SCHEDULED");
    if (!next) break;
    const homeWins = i % 3 !== 2;
    const res = await api(base, `/api/t/${slug}/matches/${next.id}/result`, {
      method: "PUT",
      body: { homeScore: homeWins ? 3 : 1, awayScore: homeWins ? 1 : 3 },
      token: adminToken,
    });
    view = res.view;
  }
  return slug;
}

/** The Hundred, imported in the browser as an organizer would, played up to its final. */
async function importTheHundred(browser, base) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/new?competition=the-hundred`);
  await page.getByLabel("Tournament name").fill("Riverside Hundred");
  const button = (name) => page.getByRole("button", { name, exact: true }).click();
  await button("Next");
  await page.getByText("Points and tiebreakers").click();
  await page.getByLabel("Draw", { exact: true }).fill("1");
  await button("Next");
  await page.getByText("Custom modifications").waitFor();
  await button("Create tournament");
  const admin = new URL(await page.getByLabel("Admin link").inputValue());
  await context.close();
  const slug = admin.pathname.split("/")[2];
  const token = decodeURIComponent(admin.hash.slice("#token=".length));
  const names = ["Riverside", "Hilltop", "Old Mill", "Harbour", "Station", "Orchard", "Castle"];
  await api(base, `/api/t/${slug}/teams`, { body: { names: [...names, "Meadow"] }, token });
  let view = await api(base, `/api/t/${slug}/start`, { token });
  const batted = { balls: 100, allOut: false };
  const play = async (m, [home, away]) =>
    (
      await api(base, `/api/t/${slug}/matches/${m.id}/result`, {
        method: "PUT",
        body: {
          homeScore: home,
          awayScore: away,
          innings: { quota: 100, home: batted, away: batted },
        },
        token,
      })
    ).view;
  for (const [i, m] of view.stages[0].matches.entries())
    view = await play(m, i % 3 === 0 ? [128 - i, 141 + i] : [152 - i, 119 + i]);
  // The eliminator is played and the final is still to come.
  await play(view.stages[1].matches[0], [137, 129]);
  return { slug, adminUrl: admin.href };
}

async function shoot(
  browser,
  name,
  url,
  { device, colorScheme = "light", tab, act, fullPage = true } = {},
) {
  const context = await browser.newContext({
    ...(device ?? { viewport: { width: 1280, height: 860 } }),
    colorScheme,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  if (tab) await page.getByRole("tab", { name: tab }).click();
  if (act) await act(page);
  // Long enough for the entrance animations to end.
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  await context.close();
  console.log(`  ${OUT}/${name}.png`);
}

/** The top of a page, and the compact logo at the sizes browsers use it in. */
async function shootLogo(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 400 } });
  await page.goto(`${base}/competitions`, { waitUntil: "networkidle" });
  await page.getByRole("banner").screenshot({ path: `${OUT}/logo-navbar.png` });
  await page.setContent(
    `<body style="margin:0;display:flex;width:max-content;height:max-content;font:14px sans-serif">${[
      "#f5f7fa",
      "#0b1220",
    ]
      .map(
        (color, i) =>
          `<div style="display:flex;gap:28px;align-items:end;padding:28px;background:${color};color:${i ? "#fff" : "#000"}">${[16, 32, 48, 128].map((n) => `<figure style="margin:0"><img src="${base}/brand/icon-${n}.png" width="${n}" height="${n}"><figcaption>${n}</figcaption></figure>`).join("")}</div>`,
      )
      .join("")}</body>`,
    { waitUntil: "networkidle" },
  );
  await page.locator("body").screenshot({ path: `${OUT}/logo-compact.png` });
  await page.close();
}

mkdirSync(OUT, { recursive: true });
const server = await startDemoServer({ port: 3200, dbName: "screenshots.db" });
const { base } = server;
let failed = false;
try {
  const doubleSlug = await createDoubleElimination(base);
  const browser = await chromium.launch();
  console.log("Screenshots:");
  await shoot(browser, "home", `${base}/`, { fullPage: false });
  await shoot(browser, "standings", `${base}/t/demo-world-cup`, { tab: "Standings" });
  await shoot(browser, "bracket", `${base}/t/demo-world-cup`, { tab: "Bracket" });
  await shoot(browser, "double-elimination", `${base}/t/${doubleSlug}`, { tab: "Bracket" });
  await shoot(browser, "swiss", `${base}/t/demo-swiss`, { tab: "Standings" });
  await shoot(browser, "mobile", `${base}/t/demo-league`, {
    device: devices["Pixel 7"],
    fullPage: false,
  });
  await shoot(browser, "admin", server.adminUrls["demo-league"], { fullPage: false });
  await shoot(browser, "dark-mode", `${base}/t/demo-cup`, { colorScheme: "dark", tab: "Bracket" });
  const phone = devices["Pixel 7"];
  const league = server.adminUrls["demo-league"];
  await shoot(browser, "home-mobile", `${base}/`, { device: phone, fullPage: false });
  await shoot(browser, "admin-mobile", league, { device: phone, fullPage: false });
  const openClear = async (page) => {
    await page.getByRole("button", { name: /^Finished/ }).click();
    await page.getByRole("button", { name: "Clear…" }).first().click();
  };
  await shoot(browser, "clear-result", league, { act: openClear, fullPage: false });
  await shoot(browser, "clear-result-mobile", league, {
    device: phone,
    act: openClear,
    fullPage: false,
  });
  const openNames = async (page) => {
    const panel = await openPanel(page, "Teams", "Teams: names, points, withdrawals");
    await panel.locator("li summary").first().click();
    await panel.evaluate((el) => el.scrollIntoView());
  };
  await shoot(browser, "team-names", league, { act: openNames, fullPage: false });
  await shoot(browser, "team-names-mobile", league, { device: phone, act: openNames });
  // Cricket: the net run rate, and a result being typed in.
  const cricket = `${base}/t/demo-premier-t20`;
  const cricketAdmin = server.adminUrls["demo-premier-t20"];
  await shoot(browser, "net-run-rate", cricket, { tab: "Standings" });
  await shoot(browser, "net-run-rate-mobile", cricket, { device: phone, tab: "Standings" });
  const score = async (page) => {
    const form = page.getByRole("form").first();
    const [home, away] = (await form.getAttribute("aria-label")).split(": ").at(-1).split(" vs ");
    await form.getByLabel(`${home} score`).fill("168");
    await form.getByLabel(`${away} score`).fill("151");
    await form.getByLabel(`${home} overs`).fill("20");
    await form.getByLabel(`${away} overs`).fill("18.4");
    await form.getByRole("checkbox", { name: new RegExp(`all out.*${away}`) }).check();
    return { form, home };
  };
  await shoot(browser, "cricket-result", cricketAdmin, { act: score, fullPage: false });
  await shoot(browser, "cricket-result-mobile", cricketAdmin, { device: phone, act: score });
  // A correction, and what it moved.
  const correct = async (page) => {
    const { form, home } = await score(page);
    await form.getByRole("button", { name: "Save" }).click();
    await page.getByRole("status").filter({ hasText: "Result saved" }).waitFor();
    await page.getByRole("button", { name: /^Finished/ }).click();
    const last = page
      .getByRole("form")
      .filter({ has: page.getByLabel(`${home} score`) })
      .last();
    await last.getByLabel(`${home} score`).fill("140");
    await last.getByRole("button", { name: "Update" }).click();
    await page.getByRole("status").filter({ hasText: "instead of" }).waitFor();
    await openPanel(page, "History", "History of changes");
    await page.getByText(/^Corrected/).waitFor();
  };
  await shoot(browser, "history-mobile", cricketAdmin, { device: phone, act: correct });
  const pickTeam = (page) => page.getByLabel("Show").selectOption({ label: "Blue Sharks" });
  await shoot(browser, "team-fixtures", `${base}/t/demo-league`, {
    tab: "Fixtures",
    act: pickTeam,
    fullPage: false,
  });
  await shoot(browser, "team-fixtures-mobile", `${base}/t/demo-league`, {
    device: phone,
    tab: "Fixtures",
    act: pickTeam,
    fullPage: false,
  });
  await shoot(browser, "bracket-mobile", `${base}/t/demo-cup`, { device: phone, fullPage: false });
  await shoot(browser, "create", `${base}/new?start=scratch`, {
    act: async (page) => {
      await page.getByLabel("Tournament name").fill("Summer Cup 2027");
      await page.getByLabel("Sport").fill("Football");
      await page.getByRole("button", { name: "Next", exact: true }).click();
    },
  });
  const reveal = async (page) => {
    // Sections appear as they are scrolled to, which a full-page picture never does.
    await page.emulateMedia({ reducedMotion: "reduce" });
  };
  await shoot(browser, "home-full", `${base}/`, { act: reveal });
  await shoot(browser, "home-dark", `${base}/`, { colorScheme: "dark", fullPage: false });
  const manageAll = async (page) => {
    for (const url of Object.values(server.adminUrls)) {
      await page.goto(url);
      await page.getByText("You are managing this tournament").waitFor();
    }
    await page.goto(`${base}/dashboard`);
    await page.getByRole("heading", { name: "Tournaments", exact: true }).waitFor();
    await page.waitForTimeout(900);
  };
  await shoot(browser, "dashboard", `${base}/dashboard`, { act: manageAll, fullPage: false });
  await shoot(browser, "dashboard-dark", `${base}/dashboard`, {
    act: manageAll,
    colorScheme: "dark",
    fullPage: false,
  });
  await shoot(browser, "dashboard-mobile", `${base}/dashboard`, {
    act: manageAll,
    device: phone,
    fullPage: false,
  });

  // The official logo, and starting from a real competition.
  await shootLogo(browser, base);
  const next = (page) => page.getByRole("button", { name: "Next", exact: true }).click();
  const imported = await importTheHundred(browser, base);
  const named = async (page) => {
    await page.getByLabel("Tournament name").fill("Riverside Hundred");
    await page.getByText("No custom modifications.").waitFor();
  };
  const changed = async (page) => {
    await named(page);
    await next(page);
    await page.getByText("Points and tiebreakers").click();
    await page.getByLabel("Draw", { exact: true }).fill("1");
    await page.getByText("Points: 4 / 1 / 0 instead of 4 / 2 / 0").waitFor();
  };
  const competition = `${base}/new?competition=the-hundred`;
  const flow = [
    ["start", `${base}/new`],
    ["competitions", `${base}/competitions`, { fullPage: false }],
    ["competitions-filtered", `${base}/competitions?q=cup&region=World`],
    ["competition", `${base}/competitions/the-hundred`],
    ["competition-partial", `${base}/competitions/indian-premier-league`],
    ["import-basics", competition, { act: named }],
    ["import-designer", competition, { act: changed }],
    [
      "import-review",
      competition,
      {
        act: async (page) => {
          await changed(page);
          await next(page);
        },
      },
    ],
    ["imported-tournament", `${base}/t/${imported.slug}`, { tab: "Standings" }],
    ["imported-format", `${base}/t/${imported.slug}`, { tab: "Format" }],
    ["imported-bracket", `${base}/t/${imported.slug}`, { tab: "Bracket" }],
    [
      "imported-history",
      imported.adminUrl,
      {
        act: async (page) => {
          const panel = await openPanel(page, "History", "History of changes");
          await panel
            .getByText(/^Riverside|^Hilltop|^Old Mill|^Harbour|^Station|^Orchard|^Castle|^Meadow/)
            .first()
            .waitFor();
          await panel.evaluate((el) => el.scrollIntoView());
        },
        fullPage: false,
      },
    ],
  ];
  for (const [name, url, options] of flow) {
    await shoot(browser, name, url, options);
    await shoot(browser, `${name}-mobile`, url, { ...options, device: phone });
  }
  const openDesigner = async (page) => {
    await page.getByLabel("Tournament name").fill("Monsoon Premier T20");
    await page.getByLabel("Sport").fill("Cricket");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page
      .getByRole("group", { name: /Stages and who goes through/ })
      .or(page.getByRole("list", { name: "Stages" }))
      .getByRole("button", { name: /^Qualifier 2/ })
      .click();
  };
  const designer = `${base}/new?template=page-playoffs`;
  await shoot(browser, "designer", designer, { act: openDesigner });
  await shoot(browser, "designer-mobile", designer, { device: phone, act: openDesigner });
  await shoot(browser, "templates", `${base}/new?format=CUSTOM`, {
    act: async (page) => {
      await page.getByLabel("Tournament name").fill("Summer Cup 2027");
      await page.getByLabel("Sport").fill("Football");
      await page.getByRole("button", { name: "Next", exact: true }).click();
    },
  });
  await shoot(browser, "format-tab", `${base}/t/demo-premier-t20`, { tab: "Format" });
  await shoot(browser, "custom-bracket", `${base}/t/demo-premier-t20`, { tab: "Bracket" });
  const open = server.adminUrls["demo-shuttle-open"];
  await shoot(browser, "admin-games", open, { fullPage: false });
  await shoot(browser, "admin-games-mobile", open, { device: phone, fullPage: false });
  await shoot(browser, "replace-link", league, {
    act: (page) => page.getByRole("button", { name: "Replace admin link…" }).click(),
    fullPage: false,
  });
  // The admin link is opened first, so the home page remembers the tournament.
  await shoot(browser, "your-tournaments", league, {
    act: async (page) => {
      await page.goto(`${base}/`);
      await page.getByRole("heading", { name: "Your tournaments" }).waitFor();
    },
  });
  await browser.close();
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  server.stop();
}
process.exit(failed ? 1 : 0);
