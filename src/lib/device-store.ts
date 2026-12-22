import { z } from "zod";
import { tournamentConfigSchema } from "./tournament-config";
import { configFromForm, formFromConfig, type WizardForm } from "./wizard";

/** Things remembered in this browser only: the organizer's own templates and recent formats. */

const TEMPLATES = "podium:templates";
const RECENT = "podium:recent-competitions";
const DRAFT = "podium:draft";
const MAX_OWN = 50;
const MAX_RECENT = 3;

const ownTemplate = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(60),
  sport: z.string().max(50),
  teams: z.number().int().min(2).max(128),
  config: tournamentConfigSchema,
});
/** An unfinished tournament: the same, but its name may be as long as a tournament's. */
const draftItem = ownTemplate.extend({ name: z.string().trim().min(1).max(100) });
export type OwnTemplate = z.infer<typeof ownTemplate>;

/** Entries that can no longer be read are left out instead of breaking the page. */
function read<T>(key: string, item: z.ZodType<T, z.ZodTypeDef, unknown>): T[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((x) => {
      const parsed = item.safeParse(x);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

function write(key: string, list: unknown[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** The organizer's own templates, newest first. */
export const ownTemplates = (): OwnTemplate[] => read(TEMPLATES, ownTemplate);

/**
 * Keep a format for next time. A template of the same name is replaced. False when the browser
 * stores nothing, or the format is not valid.
 */
export function saveOwnTemplate(name: string, form: WizardForm): boolean {
  const parsed = ownTemplate.safeParse({
    id: crypto.randomUUID(),
    name,
    sport: form.sport,
    teams: form.teams,
    config: configFromForm(form),
  });
  if (!parsed.success) return false;
  const others = ownTemplates().filter((t) => t.name !== parsed.data.name);
  return write(TEMPLATES, [parsed.data, ...others].slice(0, MAX_OWN));
}

export function removeOwnTemplate(id: string): void {
  write(
    TEMPLATES,
    ownTemplates().filter((t) => t.id !== id),
  );
}

/** The create form filled from one of the organizer's templates. */
export function ownTemplateForm({ sport, config, teams }: OwnTemplate): WizardForm {
  return formFromConfig("", sport, config, teams);
}

/** Keep a tournament that is being set up, once it has a name and its settings make sense. */
export function saveDraft(form: WizardForm): void {
  const parsed = draftItem.safeParse({
    id: "draft",
    name: form.name,
    sport: form.sport,
    teams: form.teams,
    config: configFromForm(form),
  });
  if (parsed.success) write(DRAFT, [parsed.data]);
}

/** The tournament that was being set up last, or null. */
export function readDraft(): WizardForm | null {
  const draft = read(DRAFT, draftItem)[0];
  return draft ? formFromConfig(draft.name, draft.sport, draft.config, draft.teams) : null;
}

export function clearDraft(): void {
  write(DRAFT, []);
}

/** Ids of the competitions used last, newest first. */
export const recentCompetitions = (): string[] => read(RECENT, z.string());

export function rememberCompetition(id: string): void {
  write(RECENT, [id, ...recentCompetitions().filter((x) => x !== id)].slice(0, MAX_RECENT));
}
