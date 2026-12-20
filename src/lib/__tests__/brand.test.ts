import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const file = (name: string) => readFileSync(`public/brand/${name}`);

describe("brand files", () => {
  it("keeps the supplied artwork byte for byte", () => {
    expect(createHash("sha256").update(file("podium-original.webp")).digest("hex")).toBe(
      "ca6d80e26967d978bfcd22f5747cfdd60f3060796eaf9f50134bd61155e90d28",
    );
  });

  it.each([
    ["podium-logo.webp", 804, 778],
    ["podium-horizontal.webp", 632, 160],
    ["icon-16.png", 16, 16],
    ["icon-32.png", 32, 32],
    ["icon-48.png", 48, 48],
    ["icon-128.png", 128, 128],
    ["icon-192.png", 192, 192],
    ["icon-512.png", 512, 512],
  ])("%s has the size the pages reserve for it, and a transparent corner", async (name, w, h) => {
    const { data, info } = await sharp(file(name)).ensureAlpha().raw().toBuffer({
      resolveWithObject: true,
    });
    expect([info.width, info.height]).toEqual([w, h]);
    expect(data[3]).toBeLessThan(128);
  });

  it("shows the gold cup in the middle of the smallest icon, against navy", async () => {
    const { data, info } = await sharp(file("icon-16.png"))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const light = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels;
      return (data[i] ?? 0) + (data[i + 1] ?? 0);
    };
    expect(light(8, 5)).toBeGreaterThan(300);
    expect(light(8, 1)).toBeLessThan(100);
  });
});
