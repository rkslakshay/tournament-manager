import { beforeEach, describe, expect, it, vi } from "vitest";
import { competitionForm } from "../competitions";
import {
  clearDraft,
  ownTemplateForm,
  ownTemplates,
  readDraft,
  recentCompetitions,
  rememberCompetition,
  removeOwnTemplate,
  saveDraft,
  saveOwnTemplate,
} from "../device-store";
import { configFromForm } from "../wizard";

beforeEach(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
});

describe("own templates", () => {
  it("come back with every change, and with the competition they are based on", () => {
    const form = { ...competitionForm("the-hundred", 10), pointsForWin: 3 };
    expect(saveOwnTemplate("Office Hundred", form)).toBe(true);
    const [saved] = ownTemplates();
    expect(saved).toMatchObject({ name: "Office Hundred", sport: "Cricket", teams: 10 });
    expect(configFromForm(ownTemplateForm(saved!))).toEqual(configFromForm(form));
    expect(saved?.config.basedOn?.competition).toBe("the-hundred");
  });

  it("replace one of the same name, and can be removed", () => {
    saveOwnTemplate("Cup", competitionForm("premier-league"));
    saveOwnTemplate("Cup", competitionForm("fifa-world-cup"));
    expect(ownTemplates()).toHaveLength(1);
    removeOwnTemplate(ownTemplates()[0]!.id);
    expect(ownTemplates()).toEqual([]);
  });

  it("leaves out what is broken, and refuses what is not valid", () => {
    localStorage.setItem("podium:templates", '[{"id":"x","name":"Broken"}]');
    expect(ownTemplates()).toEqual([]);
    localStorage.setItem("podium:templates", "not json");
    expect(ownTemplates()).toEqual([]);
    expect(saveOwnTemplate("  ", competitionForm("premier-league"))).toBe(false);
  });
});

it("remembers the last three competitions, newest first", () => {
  for (const id of ["a", "b", "c", "a", "d"]) rememberCompetition(id);
  expect(recentCompetitions()).toEqual(["d", "a", "c"]);
});

describe("the draft of a tournament", () => {
  it("comes back as it was left, until it is cleared", () => {
    const form = { ...competitionForm("the-hundred", 10), name: "Office Hundred" };
    saveDraft(form);
    expect(readDraft()).toMatchObject({ name: "Office Hundred", sport: "Cricket", teams: 10 });
    expect(configFromForm(readDraft()!)).toEqual(configFromForm(form));
    clearDraft();
    expect(readDraft()).toBeNull();
  });

  it("keeps the last good one while something is half typed, and survives broken storage", () => {
    const form = { ...competitionForm("premier-league"), name: "Cup" };
    saveDraft(form);
    saveDraft({ ...form, name: " " });
    saveDraft({ ...form, teams: Number.NaN });
    expect(readDraft()?.name).toBe("Cup");
    localStorage.setItem("podium:draft", "not json");
    expect(readDraft()).toBeNull();
  });
});
