// `npm run demo-gif`: records docs/demo.gif. An organizer (left, light theme) creates a cup, adds
// teams, starts it and enters results, while a viewer (right, dark theme) watches the public page
// update live, up to the champion. Both pages are filmed side by side as they really move.
// `npm run demo-gif -- --frames` also writes every frame to .tmp/demo-frames/ for review.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import gifenc from "gifenc";
import { PNG } from "pngjs";
import { openSection, startDemoServer } from "./demo-server.mjs";

const { GIFEncoder, quantize, nearestColorIndex } = gifenc;
const PANEL = { width: 640, height: 520 };
const GAP = 8;
const WIDTH = PANEL.width * 2 + GAP;
/** Shorter delays are slowed down by browsers. */
const MIN_DELAY = 40;
/** Index in the palette for a pixel that is still the same as in the frame before. */
const SAME = 255;
/** `{ data, delay }`, one after another. */
const frames = [];

/** Photograph both pages next to each other. A picture without a change only prolongs the last one. */
async function frame(pages, delay = MIN_DELAY) {
  const panels = await Promise.all(
    pages.map(async (page) => PNG.sync.read(await page.screenshot())),
  );
  const canvas = new PNG({ width: WIDTH, height: PANEL.height });
  canvas.data.fill(255);
  panels.forEach((panel, i) =>
    PNG.bitblt(panel, canvas, 0, 0, PANEL.width, PANEL.height, i * (PANEL.width + GAP), 0),
  );
  const last = frames.at(-1);
  if (last?.data.equals(canvas.data)) last.delay += delay;
  else frames.push({ data: canvas.data, delay });
}

/** Film for `ms`, in real time, then rest on the last picture for `rest`. */
async function film(pages, ms, rest) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const start = performance.now();
    await frame(pages);
    frames.at(-1).delay += Math.max(0, performance.now() - start - MIN_DELAY);
  }
  await frame(pages, rest);
}

/** One palette for all frames, and only what changed in each: small, and colours do not flicker. */
function encode() {
  const STEP = 23;
  const sample = Buffer.alloc(frames.length * Math.ceil(frames[0].data.length / 4 / STEP) * 4);
  let at = 0;
  for (const { data } of frames)
    for (let i = 0; i < data.length; i += 4 * STEP) at += data.copy(sample, at, i, i + 4);
  const palette = quantize(sample, SAME);
  const colors = [...palette];
  // One exact answer per colour: a shade that differs between frames would leave traces of old text.
  const nearest = new Map();
  const indexOf = (data, i) => {
    const key = data.readUInt32LE(i);
    if (!nearest.has(key))
      nearest.set(key, nearestColorIndex(colors, [data[i], data[i + 1], data[i + 2]]));
    return nearest.get(key);
  };
  while (palette.length <= SAME) palette.push([0, 0, 0]);
  const gif = GIFEncoder();
  frames.forEach(({ data, delay }, n) => {
    const before = frames[n - 1]?.data;
    const index = new Uint8Array(data.length / 4);
    for (let i = 0; i < index.length; i++)
      index[i] =
        before?.readUInt32LE(i * 4) === data.readUInt32LE(i * 4) ? SAME : indexOf(data, i * 4);
    gif.writeFrame(index, WIDTH, PANEL.height, {
      palette: n === 0 ? palette : undefined,
      delay,
      transparent: n > 0,
      transparentIndex: SAME,
      dispose: 1,
    });
  });
  gif.finish();
  return gif.bytes();
}

const server = await startDemoServer({ port: 3201, dbName: "demo-gif.db" });
const { base } = server;
let failed = false;
try {
  const browser = await chromium.launch();
  const open = async (colorScheme) =>
    (await browser.newContext({ viewport: PANEL, colorScheme })).newPage();
  const organizer = await open("light");
  const viewer = await open("dark");
  const both = [organizer, viewer];
  const press = (name) => organizer.getByRole("button", { name, exact: true }).click();
  const said = (text) => organizer.getByRole("status").filter({ hasText: text }).waitFor();
  /** Bring an element to the top of the screen, `space` pixels below its edge. */
  const show = (locator, space) =>
    locator.evaluate(
      (el, space) => window.scrollBy(0, el.getBoundingClientRect().top - space),
      space,
    );

  // 1. Create the tournament.
  await viewer.goto(`${base}/`);
  await organizer.goto(`${base}/new?start=scratch`);
  await organizer.getByLabel("Tournament name").fill("Friday Five-a-side Cup");
  await organizer.getByLabel("Sport").fill("Football");
  await organizer.getByLabel("About how many teams or players?").fill("4");
  const top = () => organizer.evaluate(() => window.scrollTo(0, 0));
  await top();
  await organizer.waitForTimeout(1500);
  await frame(both, 1300);
  await press("Next");
  await organizer.getByRole("radio", { name: /Single elimination/ }).check();
  await film(both, 900, 700);
  await press("Next");
  await press("Create tournament");
  await organizer.getByText("Save this link").waitFor();
  const link = organizer.getByLabel("Admin link");
  const adminUrl = await link.inputValue();
  // Never film a real token, not even a throwaway one.
  await link.evaluate((el) => {
    el.value = "••••••••••••••••••••••••••••••••";
  });
  await top();
  await film(both, 900, 900);

  // 2. Add teams; the viewer has opened the public page.
  await organizer.goto(adminUrl);
  await viewer.goto(`${base}/t/${new URL(adminUrl).pathname.split("/")[2]}`);
  const teams = organizer.getByRole("textbox", { name: "Add teams" });
  await teams.fill("Rovers\nUnited\nAthletic\nCity");
  const sections = organizer.getByRole("navigation", { name: "Sections" });
  await show(sections, 0);
  await organizer.waitForTimeout(1200);
  await frame(both, 1000);
  await press("Add 4 teams");
  await said("team(s) added");
  await film(both, 1200, 700);

  // 3. Start: the bracket appears for the viewer without a reload.
  await openSection(organizer, "Start");
  await press("Start tournament");
  await film(both, 500, 500);
  await organizer.getByRole("dialog").getByRole("button", { name: "Start" }).click();
  await said("Tournament started");
  const tabs = viewer.getByRole("tablist");
  await viewer.getByRole("tab", { name: "Bracket", selected: true }).waitFor();
  await show(tabs, 0);
  await show(sections, 0);
  await film(both, 1200, 800);

  // 4. Enter results: winners travel along the bracket on the right.
  const enter = async (home, away, h, a) => {
    const form = organizer.getByRole("form", { name: new RegExp(`${home} vs ${away}`) });
    await form.getByLabel(`${home} score`).fill(h);
    await form.getByLabel(`${away} score`).fill(a);
    await frame(both, 700);
    await form.getByRole("button", { name: "Save" }).click();
    await said("Result saved");
  };
  await enter("Rovers", "City", "3", "1");
  await film(both, 2400, 500);
  await enter("United", "Athletic", "0", "2");
  await film(both, 2400, 500);

  // 5. The final, and the champion on the podium.
  await enter("Rovers", "Athletic", "2", "1");
  const champion = viewer.getByText(/^Champion:/);
  await champion.waitFor();
  await show(champion, 24);
  await film(both, 4500, 2500);
  await browser.close();

  if (process.argv.includes("--frames")) {
    rmSync(".tmp/demo-frames", { recursive: true, force: true });
    mkdirSync(".tmp/demo-frames", { recursive: true });
    frames.forEach(({ data }, i) =>
      writeFileSync(
        `.tmp/demo-frames/${String(i + 1).padStart(3, "0")}.png`,
        PNG.sync.write(Object.assign(new PNG({ width: WIDTH, height: PANEL.height }), { data })),
      ),
    );
  }
  const bytes = encode();
  writeFileSync("docs/demo.gif", bytes);
  const seconds = frames.reduce((sum, f) => sum + f.delay, 0) / 1000;
  console.log(
    `docs/demo.gif: ${frames.length} frames, ${seconds.toFixed(1)} s, ${Math.round(bytes.length / 1024)} KB`,
  );
} catch (error) {
  console.error(error);
  failed = true;
} finally {
  server.stop();
}
process.exit(failed ? 1 : 0);
