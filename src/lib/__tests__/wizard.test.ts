import { describe, expect, it } from "vitest";
import { designFromTemplate } from "@/lib/design-templates";
import { FORMATS, parseTournamentConfig } from "@/lib/tournament-config";
import {
  adminUrl,
  buildCreateRequest,
  DEFAULT_WIZARD_FORM,
  configFromForm,
  formFromConfig,
  usesLeagueRules,
  withSport,
} from "@/lib/wizard";

const base = { ...DEFAULT_WIZARD_FORM, name: "Cup", sport: "Chess" };

describe("buildCreateRequest", () => {
  it("keeps only the settings that apply to the format", () => {
    const rr = buildCreateRequest({ ...base, legs: 2, thirdPlaceMatch: true });
    expect(rr).toMatchObject({
      ok: true,
      body: { config: { format: "ROUND_ROBIN", legs: 2, thirdPlaceMatch: false } },
    });
    const se = buildCreateRequest({
      ...base,
      format: "SINGLE_ELIM",
      legs: 2,
      thirdPlaceMatch: true,
    });
    expect(se).toMatchObject({
      ok: true,
      body: { config: { format: "SINGLE_ELIM", legs: 1, thirdPlaceMatch: true } },
    });
    const de = buildCreateRequest({ ...base, format: "DOUBLE_ELIM", grandFinalReset: false });
    expect(de).toMatchObject({ ok: true, body: { config: { grandFinalReset: false } } });
    const gk = buildCreateRequest({
      ...base,
      format: "GROUP_KNOCKOUT",
      groups: 4,
      advancePerGroup: 1,
    });
    expect(gk).toMatchObject({ ok: true, body: { config: { groups: 4, advancePerGroup: 1 } } });
  });

  it("reports field errors", () => {
    const result = buildCreateRequest({ ...base, name: " ", groups: 0, format: "GROUP_KNOCKOUT" });
    expect(result).toEqual({
      ok: false,
      errors: { name: "Name is required", groups: expect.any(String) },
    });
  });
});

describe("helpers", () => {
  it("knows which formats use league rules", () => {
    expect(
      ["ROUND_ROBIN", "SINGLE_ELIM", "DOUBLE_ELIM", "GROUP_KNOCKOUT"].map((f) =>
        usesLeagueRules(f as never),
      ),
    ).toEqual([true, false, false, true]);
  });

  it("builds the admin URL with an encoded token", () => {
    expect(adminUrl("https://x.test", "cup-1", "a+b/c")).toBe(
      "https://x.test/t/cup-1/admin#token=a%2Bb%2Fc",
    );
  });
});

describe("sports", () => {
  it("fills in the usual rules of a sport", () => {
    const volleyball = withSport(base, "volleyball");
    expect(buildCreateRequest(volleyball)).toMatchObject({
      ok: true,
      body: {
        config: {
          matchRule: { type: "BEST_OF", games: 5 },
          allowDraws: false,
          pointsForNarrowWin: 2,
          pointsForNarrowLoss: 1,
        },
      },
    });
    expect(buildCreateRequest(withSport({ ...base, sport: "" }, "Chess"))).toMatchObject({
      ok: true,
      body: { config: { pointsForDraw: 0.5, walkoverScore: { winner: 1, loser: 0 } } },
    });
    expect(buildCreateRequest(withSport(base, "Table tennis"))).toMatchObject({
      ok: true,
      body: { config: { walkoverScore: { winner: 1, loser: 0 } } },
    });
  });

  it("keeps rules changed by hand while the sport stays the same", () => {
    const football = { ...withSport(base, "Football"), pointsForWin: 2 };
    expect(withSport(football, "soccer").pointsForWin).toBe(2);
    expect(withSport(football, "Handball").pointsForDraw).toBe(1);
    expect(withSport(football, "Ice hockey").pointsForWin).toBe(3);
  });

  it("turns every match of a design into a series where the sport has them", () => {
    const custom = designFromTemplate("league-semis", 8);
    const form = withSport({ ...base, format: "CUSTOM", custom }, "Badminton");
    expect(form.custom?.stages.map((s) => s.tie)).toEqual([
      { type: "BEST_OF", games: 3 },
      { type: "BEST_OF", games: 3 },
    ]);
  });
});

describe("formFromConfig", () => {
  it("gives back the config it was made from", () => {
    for (const sport of ["Football", "Volleyball"]) {
      for (const format of FORMATS) {
        const custom = designFromTemplate("league-semis", 8);
        const form = withSport({ ...base, sport: "", format, custom }, sport);
        const config = parseTournamentConfig(configFromForm(form));
        const again = formFromConfig("Cup", sport, config, 8);
        expect(parseTournamentConfig(configFromForm(again))).toEqual(config);
      }
    }
  });

  it("reports a design without stages as one problem", () => {
    const result = buildCreateRequest({ ...base, format: "CUSTOM", custom: null });
    expect(result).toEqual({ ok: false, errors: { custom: "A custom format needs its stages" } });
  });
});
