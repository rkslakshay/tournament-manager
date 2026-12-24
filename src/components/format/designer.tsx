"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { checkDesign, type Design, type StageKind } from "@/engine/design";
import type { TieRule } from "@/engine/tie";
import { addStage, moveStage, removeStage } from "@/lib/design-edit";
import { MAX_STAGES, STAGE_KIND_HELP, STAGE_KIND_LABELS } from "@/lib/design-schema";
import { DESIGN_TEMPLATES, designFromTemplate, refit } from "@/lib/design-templates";
import { stageFlow } from "@/lib/stage-flow";
import { withMatchRule } from "@/lib/wizard";
import { usePhone } from "@/components/use-phone";
import { StageEditor } from "./stage-editor";
import { StageFlow } from "./stage-flow";
import { StageStory } from "./stage-story";

interface Props {
  design: Design | null;
  teams: number;
  /** The sport's own rule, used for the matches of a template. */
  matchRule: TieRule;
  onChange: (design: Design) => void;
  /** All stages were thrown away for others. */
  onReplace: (design: Design) => void;
}

/** Build a tournament from stages: start from a template or from nothing, see it, change it. */
export function Designer({ design, teams, matchRule, onChange, onReplace }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(design === null);
  const phone = usePhone();

  const fitted = useMemo(() => design && refit(design, teams), [design, teams]);

  function start(next: Design) {
    onReplace(withMatchRule(next, matchRule));
    setSelected(null);
    setChoosing(false);
  }

  if (choosing || !design) {
    return (
      <Templates
        teams={teams}
        onPick={(id) => start(designFromTemplate(id, teams))}
        onBlank={() => start(addStage({ stages: [], drawSeed: 1 }, "LEAGUE", teams))}
        onCancel={design ? () => setChoosing(false) : undefined}
      />
    );
  }

  const { problems } = checkDesign(design, teams);
  const { matches, nodes } = stageFlow(design, teams);
  const at = design.stages.findIndex((s) => s.id === selected);
  // Phones start with every stage closed, so that the whole list is in view.
  const stage = design.stages[at] ?? (phone ? undefined : design.stages[0]);
  const index = Math.max(0, at);

  function add(kind: StageKind) {
    const next = withMatchRuleOfLast(addStage(design as Design, kind, teams), matchRule);
    onChange(next);
    setSelected(next.stages.at(-1)?.id ?? null);
  }

  const wrong = new Set(problems.map((p) => p.stage));
  const editor = stage && (
    <section
      aria-label={`Settings of ${stage.name}`}
      className="rounded-card border-line bg-surface p-4 sm:border sm:p-6 sm:shadow-card"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-xl font-bold">
          {stage.name || "Unnamed stage"}
          <span className="ml-2 text-sm font-normal text-muted">
            stage {index + 1} of {design.stages.length}
          </span>
        </h3>
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={index === 0}
            onClick={() => onChange(moveStage(design, stage.id, -1))}
          >
            Move earlier
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={index === design.stages.length - 1}
            onClick={() => onChange(moveStage(design, stage.id, 1))}
          >
            Move later
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={design.stages.length === 1}
            onClick={() => {
              onChange(removeStage(design, stage.id));
              setSelected(null);
            }}
          >
            Remove stage
          </Button>
        </div>
      </div>
      <StageEditor
        key={stage.id}
        design={design}
        stage={stage}
        teams={teams}
        onChange={(next) =>
          onChange({
            ...design,
            stages: design.stages.map((s) => (s.id === next.id ? next : s)),
          })
        }
      />
    </section>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-soft">
          {design.stages.length} {design.stages.length === 1 ? "stage" : "stages"}, {matches}{" "}
          matches with {teams} teams. Press {phone ? "a stage" : "a box"} to change it.
        </p>
        <Button variant="secondary" size="sm" onClick={() => setChoosing(true)}>
          Start from another template
        </Button>
      </div>

      {phone ? (
        <ol className="space-y-2" aria-label="Stages">
          {design.stages.map((s) => {
            const open = s.id === stage?.id;
            const facts = nodes.find((n) => n.id === s.id)?.facts ?? [];
            return (
              <li key={s.id} className="overflow-hidden rounded-card border border-line-strong">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setSelected(open ? null : s.id)}
                  className={`w-full px-4 py-3 transition-colors text-left ${open ? "bg-accent-soft" : "bg-surface"}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{s.name || "Unnamed stage"}</span>
                    <span
                      className={`shrink-0 text-sm font-semibold ${wrong.has(s.id) ? "text-danger" : "text-accent"}`}
                    >
                      {open ? "Close" : wrong.has(s.id) ? "Fix" : "Change"}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm text-soft">{facts.join(", ")}</span>
                </button>
                {open && editor}
              </li>
            );
          })}
        </ol>
      ) : (
        <StageFlow
          design={design}
          teams={teams}
          selected={stage?.id ?? null}
          wrong={wrong}
          onSelect={setSelected}
        />
      )}

      {fitted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-gold bg-gold-soft p-4 text-sm">
          <p>These stages were made for another number of teams.</p>
          <Button variant="secondary" size="sm" onClick={() => onChange(fitted)}>
            Fit them to {teams} teams
          </Button>
        </div>
      )}

      <div role="status">
        {problems.length === 0 ? (
          <p className="text-sm font-semibold text-soft">This works with {teams} teams.</p>
        ) : (
          <div className="animate-rise rounded-card border border-danger-line bg-danger-soft p-3 text-sm text-danger-ink">
            <p className="font-semibold">To fix before you can start:</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {problems.map((p) => {
                const name = design.stages.find((s) => s.id === p.stage)?.name;
                return (
                  <li key={`${p.stage}-${p.message}`}>
                    {name && `${name}: `}
                    {p.message}.
                    {p.stage !== null && p.stage !== stage?.id && (
                      <button
                        type="button"
                        onClick={() => setSelected(p.stage)}
                        className="ml-1 min-h-10 font-semibold underline underline-offset-2 sm:min-h-0"
                      >
                        Show {name}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {problems.length === 0 && <StageStory design={design} teams={teams} />}

      {!phone && editor}

      {design.stages.length < MAX_STAGES && (
        <section aria-labelledby="add-stage">
          <h3 id="add-stage" className="font-semibold">
            Add a stage at the end
          </h3>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
            {(Object.keys(STAGE_KIND_LABELS) as StageKind[]).map((kind) => (
              <li
                key={kind}
                className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
              >
                <span>
                  <span className="font-medium">{STAGE_KIND_LABELS[kind]}</span>
                  <span className="block text-soft">{STAGE_KIND_HELP[kind]}</span>
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Add: ${STAGE_KIND_LABELS[kind]}`}
                  onClick={() => add(kind)}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** New stages are played the way the sport is, without touching the others. */
function withMatchRuleOfLast(design: Design, rule: TieRule): Design {
  const last = design.stages.slice(-1);
  return {
    ...design,
    stages: [
      ...design.stages.slice(0, -1),
      ...withMatchRule({ ...design, stages: last }, rule).stages,
    ],
  };
}

function Templates({
  teams,
  onPick,
  onBlank,
  onCancel,
}: {
  teams: number;
  onPick: (id: string) => void;
  onBlank: () => void;
  onCancel?: () => void;
}) {
  return (
    <section aria-labelledby="templates">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="templates" className="font-display text-xl font-bold">
            Start from a proven shape
          </h3>
          <p className="mt-1 text-sm text-soft">
            Each one is fitted to {teams} teams. You can change every part afterwards.
          </p>
        </div>
        <div className="flex gap-2">
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              Keep my stages
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onBlank}>
            Start with just a league
          </Button>
        </div>
      </div>
      <ul className="mt-5 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
        {DESIGN_TEMPLATES.map((t) => {
          const tooFew = teams < t.minTeams;
          return (
            <li
              key={t.id}
              className="grid items-center gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div>
                <h4 className="font-semibold">{t.name}</h4>
                <p className="mt-0.5 max-w-prose text-sm text-soft">{t.description}</p>
                <p className="mt-1 text-sm text-muted">
                  {tooFew ? `Needs ${t.minTeams} teams or more.` : `Similar to: ${t.like}.`}
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={tooFew}
                onClick={() => onPick(t.id)}
                aria-label={`Use ${t.name}`}
              >
                Use this
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
