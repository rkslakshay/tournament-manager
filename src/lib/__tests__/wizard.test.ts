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
  type WizardForm,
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

describe("rules added for single sports", () => {
  const cricket = withSport(DEFAULT_WIZARD_FORM, "Cricket");

  it("gives cricket overs and a net run rate, and takes them back for another sport", () => {
    const config = configFromForm(cricket);
    expect(config.overs).toBe(20);
    expect(config.tiebreakers?.slice(0, 3)).toEqual(["points", "wins", "netRunRate"]);
    const football = configFromForm(withSport(cricket, "Football"));
    expect(football.overs).toBeUndefined();
    expect(football.tiebreakers).not.toContain("netRunRate");
  });

  it("gives rugby its bonus points, in leagues only", () => {
    const rugby = withSport(DEFAULT_WIZARD_FORM, "Rugby");
    expect(configFromForm(rugby).bonus).toEqual({
      manual: 1,
      lossWithin: { margin: 7, points: 1 },
    });
    expect(configFromForm({ ...rugby, format: "SINGLE_ELIM" }).bonus).toBeUndefined();
  });

  it("needs a winner in every match when teams stop at a number of wins", () => {
    const form: WizardForm = {
      ...DEFAULT_WIZARD_FORM,
      name: "Cup",
      sport: "Football",
      format: "SWISS",
      swissEnding: { type: "RECORD", wins: 3, losses: 3 },
    };
    expect(configFromForm(form).allowDraws).toBe(false);
    expect(buildCreateRequest(form).ok).toBe(true);
    const custom = { ...form, format: "CUSTOM", swissEnding: null } as const;
    expect(
      configFromForm({ ...custom, custom: designFromTemplate("swiss-record", 16) }).allowDraws,
    ).toBe(false);
    expect(
      configFromForm({ ...custom, custom: designFromTemplate("swiss-knockout", 16) }).allowDraws,
    ).toBe(true);
  });

  it("survives a round trip through a stored format", () => {
    const form: WizardForm = {
      ...cricket,
      format: "SWISS",
      swissEnding: { type: "CLEAR_LEADER" },
      bonus: { manual: 2, winBy: { margin: 30, points: 1 } },
    };
    const config = parseTournamentConfig(configFromForm(form));
    expect(configFromForm(formFromConfig("x", "Cricket", config, 8))).toEqual(configFromForm(form));
  });
});
