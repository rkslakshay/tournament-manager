"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select, TextInput } from "@/components/ui/field";
import type { Design, Entry, StageKind, StageSpec, Zone } from "@/engine/design";
import type { DrawMethod } from "@/engine/draw";
import { suggestEntry } from "@/lib/design-edit";
import { STAGE_KIND_HELP, STAGE_KIND_LABELS } from "@/lib/design-schema";
import { Checkbox, MatchRuleField, NumberField, SwissEndingFields } from "./fields";

interface Props {
  design: Design;
  stage: StageSpec;
  teams: number;
  onChange: (stage: StageSpec) => void;
}

const DRAWS: Record<DrawMethod, string> = {
  SEEDED: "By the order of your team list, so strong teams meet late",
  POTS: "Drawn at random, but strong teams are kept apart",
  RANDOM: "Drawn completely at random",
  BLOCKS: "Strongest together (divisions)",
  REGIONAL: "With teams from their own region",
};

/** Settings that mean something with several groups only. */
const ONE_TABLE = {
  groupNames: undefined,
  crossLegs: undefined,
  overallTable: undefined,
  separateWinners: undefined,
} satisfies Partial<StageSpec>;

/** Every setting of one stage, in the order an organizer decides them. */
export function StageEditor({ design, stage, teams, onChange }: Props) {
  // Stages played before this one, which it can take teams from.
  const earlier = design.stages.slice(
    0,
    design.stages.findIndex((s) => s.id === stage.id),
  );
  const set = (fields: Partial<StageSpec>) => onChange({ ...stage, ...fields });
  const league = stage.kind === "LEAGUE";
  const knockout = stage.kind === "KNOCKOUT";
  const groups = league && stage.groups > 1;
  const lastStage = design.stages.at(-1)?.id === stage.id;
  // One table has nothing to draw. A draw chosen before the groups were removed stays changeable.
  const oneTable = league && stage.groups === 1 && stage.draw === "SEEDED";
  const drawn =
    !oneTable && stage.entries.length > 0 && stage.entries.every((e) => e.from === "SEEDS");

  function changeKind(kind: StageKind) {
    set({
      kind,
      // Settings the new kind cannot have.
      ...(kind !== "KNOCKOUT" && { survivors: 1, finalTie: undefined }),
      ...(kind !== "KNOCKOUT" && stage.tie.type === "TWO_LEGS" && { tie: { type: "SINGLE" } }),
      ...(kind !== "LEAGUE" && {
        ...ONE_TABLE,
        extraMeetings: undefined,
        groups: 1,
        legs: 1,
        carryOver: "NONE",
        zones: [],
      }),
      ...(kind !== "LEAGUE" && /REGIONAL|BLOCKS/.test(stage.draw) && { draw: "SEEDED" }),
      ...(kind !== "SWISS" && { ending: undefined }),
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Stage name">
          {(id) => (
            <TextInput
              id={id}
              value={stage.name}
              maxLength={40}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        <Field label="Type" hint={STAGE_KIND_HELP[stage.kind]}>
          {(id, describedBy) => (
            <Select
              id={id}
              aria-describedby={describedBy}
              value={stage.kind}
              onChange={(e) => changeKind(e.target.value as StageKind)}
            >
              {Object.entries(STAGE_KIND_LABELS).map(([kind, label]) => (
                <option key={kind} value={kind}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Entries design={design} stage={stage} earlier={earlier} teams={teams} onChange={set} />

      <fieldset>
        <legend className="mb-3 font-semibold">How it is played</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {league && (
            <>
              <NumberField
                label="Groups"
                hint="One group makes a single table."
                value={stage.groups}
                min={1}
                max={32}
                onChange={(groups) =>
                  set({ groups, ...(groups === 1 ? ONE_TABLE : { extraMeetings: undefined }) })
                }
              />
              <Field label="Everyone in a group meets">
                {(id) => (
                  <Select
                    id={id}
                    value={stage.legs}
                    onChange={(e) => set({ legs: Number(e.target.value) })}
                  >
                    <option value={1}>once</option>
                    <option value={2}>twice, home and away</option>
                    <option value={3}>three times</option>
                    <option value={4}>four times</option>
                  </Select>
                )}
              </Field>
              {!groups && (
                <NumberField
                  label="Then meet this many opponents once more"
                  hint="Usually 0. In the IPL, 10 teams meet everyone once, then 5 of them again."
                  value={stage.extraMeetings ?? 0}
                  min={0}
                  max={63}
                  onChange={(n) => set({ extraMeetings: n || undefined })}
                />
              )}
              {groups && (
                <>
                  <Field label="Teams of different groups meet">
                    {(id) => (
                      <Select
                        id={id}
                        value={stage.crossLegs ?? 0}
                        onChange={(e) => set({ crossLegs: Number(e.target.value) || undefined })}
                      >
                        <option value={0}>never</option>
                        <option value={1}>once</option>
                        <option value={2}>twice, home and away</option>
                      </Select>
                    )}
                  </Field>
                  <GroupNames
                    names={stage.groupNames ?? []}
                    onChange={(names) => set({ groupNames: names.length > 0 ? names : undefined })}
                  />
                </>
              )}
            </>
          )}
          {stage.kind === "SWISS" && (
            <SwissEndingFields
              value={stage.ending}
              onChange={(ending) => set({ ending })}
              rounds={
                <NumberField
                  label="Rounds"
                  hint="In each round, teams on similar scores meet."
                  value={stage.rounds}
                  min={1}
                  max={30}
                  onChange={(rounds) => set({ rounds })}
                />
              }
            />
          )}
          {knockout && (
            <NumberField
              label="Play until this many teams are left"
              hint="1 plays on to a winner. A higher number ends the stage earlier, so those teams can go on."
              value={stage.survivors}
              min={1}
              max={64}
              onChange={(survivors) => set({ survivors })}
            />
          )}
          <MatchRuleField
            label="Each match is"
            value={stage.tie}
            twoLegs={knockout}
            onChange={(tie) => set({ tie })}
          />
          {knockout && stage.survivors === 1 && (
            <MatchRuleField
              label="The final is"
              value={stage.finalTie ?? stage.tie}
              twoLegs
              onChange={(finalTie) => set({ finalTie })}
            />
          )}
        </div>
        <div className="mt-4 space-y-2">
          {knockout && stage.survivors === 1 && (
            <Checkbox
              label="Play a match for third place"
              checked={stage.thirdPlaceMatch}
              onChange={(thirdPlaceMatch) => set({ thirdPlaceMatch })}
            />
          )}
          {stage.kind === "DOUBLE_ELIM" && (
            <Checkbox
              label="If the unbeaten team loses the final, play it again, so that nobody goes out after one defeat"
              checked={stage.grandFinalReset}
              onChange={(grandFinalReset) => set({ grandFinalReset })}
            />
          )}
        </div>
      </fieldset>

      {drawn && (
        <fieldset>
          <legend className="mb-3 font-semibold">Draw</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Teams are placed"
              hint="Random draws are made when you press Start, and can be checked afterwards."
            >
              {(id, describedBy) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  value={stage.draw}
                  onChange={(e) => set({ draw: e.target.value as DrawMethod })}
                >
                  {(Object.keys(DRAWS) as DrawMethod[])
                    .filter((draw) => league || (draw !== "REGIONAL" && draw !== "BLOCKS"))
                    .map((draw) => (
                      <option key={draw} value={draw}>
                        {DRAWS[draw]}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
            {(stage.draw === "POTS" || stage.draw === "RANDOM") && (
              <Field
                label="Teams from the same region"
                hint="Add a region to each team in the team list."
              >
                {(id, describedBy) => (
                  <Select
                    id={id}
                    aria-describedby={describedBy}
                    value={stage.maxPerRegion ?? 0}
                    onChange={(e) =>
                      set({ maxPerRegion: e.target.value === "0" ? undefined : +e.target.value })
                    }
                  >
                    <option value={0}>can always meet</option>
                    {knockout || stage.kind === "DOUBLE_ELIM" ? (
                      <option value={1}>are kept apart in the first round</option>
                    ) : (
                      [1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          at most {n} in a group
                        </option>
                      ))
                    )}
                  </Select>
                )}
              </Field>
            )}
          </div>
        </fieldset>
      )}

      {league && (
        <fieldset>
          <legend className="mb-3 font-semibold">Table</legend>
          <div className="space-y-4">
            {earlier.length > 0 && stage.groups === 1 && (
              <Field label="Earlier results">
                {(id) => (
                  <Select
                    id={id}
                    value={stage.carryOver}
                    onChange={(e) => set({ carryOver: e.target.value as StageSpec["carryOver"] })}
                  >
                    <option value="NONE">Everyone starts again from zero</option>
                    <option value="ALL">All earlier points count</option>
                    <option value="HEAD_TO_HEAD">
                      Only earlier matches between these teams count
                    </option>
                  </Select>
                )}
              </Field>
            )}
            {groups && (
              <div className="space-y-2">
                <Checkbox
                  label="Also show one table with the teams of all groups"
                  checked={stage.overallTable ?? false}
                  onChange={(on) => set({ overallTable: on || undefined })}
                />
                {lastStage && (
                  <Checkbox
                    label="Every group has a winner of its own, as divisions do"
                    checked={stage.separateWinners ?? false}
                    onChange={(on) => set({ separateWinners: on || undefined })}
                  />
                )}
              </div>
            )}
            <Zones zones={stage.zones} onChange={(zones) => set({ zones })} />
          </div>
        </fieldset>
      )}
    </div>
  );
}

/** Names for the groups, in order, with commas between them. */
function GroupNames({ names, onChange }: { names: string[]; onChange: (names: string[]) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const read = (text: string) => {
    const list = text.split(",").map((n) => n.trim().slice(0, 30));
    while (list.at(-1) === "") list.pop();
    return list.slice(0, 32);
  };
  return (
    <Field label="Names of the groups" hint="For example: East, West. Empty means A, B, C.">
      {(id, describedBy) => (
        <TextInput
          id={id}
          aria-describedby={describedBy}
          value={draft ?? names.join(", ")}
          onChange={(e) => {
            setDraft(e.target.value);
            onChange(read(e.target.value));
          }}
          onBlur={() => setDraft(null)}
        />
      )}
    </Field>
  );
}

function Entries({
  design,
  stage,
  earlier,
  teams,
  onChange,
}: {
  design: Design;
  stage: StageSpec;
  earlier: readonly StageSpec[];
  teams: number;
  onChange: (fields: Partial<StageSpec>) => void;
}) {
  const replace = (i: number, entry: Entry) =>
    onChange({ entries: stage.entries.map((e, at) => (at === i ? entry : e)) });

  function changeSource(i: number, value: string) {
    if (value === "SEEDS") return replace(i, { from: "SEEDS", first: 1, last: null });
    const [kind, from = ""] = value.split(":") as ["PLACES" | "BEST", string];
    // Places this very line uses now are free for what replaces it.
    const others = { ...stage, entries: stage.entries.filter((_, at) => at !== i) };
    const rest = { ...design, stages: design.stages.map((s) => (s.id === stage.id ? others : s)) };
    replace(i, suggestEntry(rest, stage.id, teams, { kind, stage: from }));
  }

  return (
    <fieldset>
      <legend className="mb-1 font-semibold">Who plays in it</legend>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
        {earlier.length === 0
          ? "Teams are numbered in the order of your team list. Number 1 is the strongest."
          : "Choose which finishing places of an earlier stage come here, or teams that start here."}
      </p>
      <ul className="space-y-3">
        {stage.entries.map((entry, i) => {
          const source = earlier.find((s) => entry.from !== "SEEDS" && s.id === entry.stage);
          return (
            <li
              key={i}
              className="grid items-end gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_auto] dark:border-slate-800"
            >
              <Field label={i === 0 ? "Teams" : "And also"}>
                {(id) => (
                  <Select
                    id={id}
                    value={entry.from === "SEEDS" ? "SEEDS" : `${entry.from}:${entry.stage}`}
                    onChange={(e) => changeSource(i, e.target.value)}
                  >
                    <option value="SEEDS">that start here, from your team list</option>
                    {earlier.map((s) => (
                      <option key={s.id} value={`PLACES:${s.id}`}>
                        {s.groups > 1 ? `from each group of ${s.name}` : `from ${s.name}`}
                      </option>
                    ))}
                    {earlier
                      .filter((s) => s.groups > 1)
                      .map((s) => (
                        <option key={s.id} value={`BEST:${s.id}`}>
                          only the best, e.g. best third places of {s.name}
                        </option>
                      ))}
                    {entry.from !== "SEEDS" && !source && (
                      <option value={`${entry.from}:${entry.stage}`}>from a later stage</option>
                    )}
                  </Select>
                )}
              </Field>
              <div className="flex items-end gap-3">
                <EntryNumbers entry={entry} teams={teams} onChange={(e) => replace(i, e)} />
                {stage.entries.length > 1 && (
                  <Button
                    variant="ghost"
                    onClick={() => onChange({ entries: stage.entries.filter((_, at) => at !== i) })}
                    aria-label={`Remove these teams (${i + 1})`}
                  >
                    Remove
                  </Button>
                )}
              </div>
              {entry.from === "BEST" && (
                <div className="sm:col-span-full">
                  <Checkbox
                    label="Lower places count too, so a strong group can send more (wild cards)"
                    checked={entry.orLower ?? false}
                    onChange={(on) => replace(i, { ...entry, orLower: on || undefined })}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {stage.entries.length < 8 && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() =>
            onChange({ entries: [...stage.entries, suggestEntry(design, stage.id, teams)] })
          }
        >
          {stage.entries.length === 0 ? "Choose teams" : "Add more teams"}
        </Button>
      )}
    </fieldset>
  );
}

function EntryNumbers({
  entry,
  teams,
  onChange,
}: {
  entry: Entry;
  teams: number;
  onChange: (entry: Entry) => void;
}) {
  if (entry.from === "BEST") {
    return (
      <>
        <div className="w-20">
          <NumberField
            label="Place"
            value={entry.place}
            min={1}
            max={128}
            onChange={(place) => onChange({ ...entry, place })}
          />
        </div>
        <div className="w-24">
          <NumberField
            label="How many"
            value={entry.count}
            min={1}
            max={128}
            onChange={(count) => onChange({ ...entry, count })}
          />
        </div>
      </>
    );
  }
  const word = entry.from === "SEEDS" ? "team no." : "place";
  return (
    <>
      <div className="w-24">
        <NumberField
          label={`From ${word}`}
          value={entry.first}
          min={1}
          max={128}
          onChange={(first) => onChange({ ...entry, first })}
        />
      </div>
      <div className="w-24">
        <NumberField
          label={`To ${word}`}
          value={entry.last ?? teams}
          min={1}
          max={128}
          onChange={(last) =>
            onChange(
              entry.from === "SEEDS"
                ? // "To the last" keeps working when the number of teams changes.
                  { ...entry, last: last === teams ? null : last }
                : { ...entry, last },
            )
          }
        />
      </div>
    </>
  );
}

function Zones({ zones, onChange }: { zones: Zone[]; onChange: (zones: Zone[]) => void }) {
  const replace = (i: number, fields: Partial<Zone>) =>
    onChange(zones.map((z, at) => (at === i ? { ...z, ...fields } : z)));
  return (
    <div>
      {zones.length > 0 && (
        <ul className="mb-3 space-y-3">
          {zones.map((zone, i) => (
            <li
              key={i}
              className="grid items-end gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_7rem_5.5rem_5.5rem_auto] dark:border-slate-800"
            >
              <Field label="Name of the places">
                {(id) => (
                  <TextInput
                    id={id}
                    value={zone.name}
                    maxLength={30}
                    onChange={(e) => replace(i, { name: e.target.value })}
                  />
                )}
              </Field>
              <Field label="Meaning">
                {(id) => (
                  <Select
                    id={id}
                    value={zone.tone}
                    onChange={(e) => replace(i, { tone: e.target.value as Zone["tone"] })}
                  >
                    <option value="UP">Going up</option>
                    <option value="DOWN">Going down</option>
                  </Select>
                )}
              </Field>
              <NumberField
                label="From"
                value={zone.first}
                min={1}
                max={128}
                onChange={(first) => replace(i, { first })}
              />
              <NumberField
                label="To"
                value={zone.last}
                min={1}
                max={128}
                onChange={(last) => replace(i, { last })}
              />
              <Button
                variant="ghost"
                onClick={() => onChange(zones.filter((_, at) => at !== i))}
                aria-label={`Remove ${zone.name}`}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {zones.length < 6 && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onChange([...zones, { name: "Promotion", first: 1, last: 1, tone: "UP" }])}
        >
          Mark places in the table, e.g. promotion
        </Button>
      )}
    </div>
  );
}
