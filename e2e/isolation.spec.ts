import { expect, test, type Page } from "./test";

/**
 * What e2e/test.ts promises. Only made-up events are sent: a browser does nothing of its own with
 * them, so this test cannot touch the real clipboard even if the promise were broken.
 */
const refusedBy = (page: Page) =>
  page.evaluate(() => {
    const isRefused = (event: Event) => !document.body.dispatchEvent(event);
    const key = (key: string, more: KeyboardEventInit = {}) =>
      isRefused(new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...more }));
    const event = (type: string) => isRefused(new Event(type, { cancelable: true, bubbles: true }));
    return {
      methods: Object.keys(navigator.clipboard),
      readable: "read" in navigator.clipboard || "readText" in navigator.clipboard,
      events: ["paste", "copy", "cut"].every(event),
      paste: key("v", { ctrlKey: true }) && key("V", { metaKey: true }) && key("Insert"),
      dragging: event("dragstart"),
      typing: key("v") || key("a", { ctrlKey: true }) || key("Delete"),
    };
  });

test("no page of a test reaches the clipboard of the computer", async ({
  page,
  context,
  browser,
  browserName,
}) => {
  await page.goto("/privacy");
  const popup = context.waitForEvent("page");
  await page.evaluate(() => void window.open("/privacy"));
  const pages = {
    ordinary: page,
    "second in the context": await context.newPage(),
    "opened by a page": await popup,
    "context of its own": await (await browser.newContext()).newPage(),
    "straight from the browser": await browser.newPage(),
  };
  for (const [name, each] of Object.entries(pages)) {
    await each.goto("/privacy");
    expect(await refusedBy(each), name).toEqual({
      methods: ["writeText"],
      readable: false,
      events: true,
      paste: true,
      dragging: browserName === "webkit",
      typing: false,
    });
  }
});

test("pages of the test before are closed", async ({ browser }) => {
  expect(browser.contexts()).toHaveLength(1);
});
