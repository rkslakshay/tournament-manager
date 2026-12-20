"use client";

import { useState, type ReactNode } from "react";
import { Field, Select, TextInput } from "@/components/ui/field";
import type { TieRule } from "@/engine/tie";
import type { SwissEnding } from "@/engine/types";

interface NumberProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  hint?: ReactNode;
  error?: string;
  onChange: (value: number) => void;
}

/**
 * A number the rest of the page is redrawn from, so `onChange` only ever gets one that is in
 * range. What is typed stays visible until the field is left.
 */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  hint,
  error,
  onChange,
}: NumberProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = Number.isNaN(value) ? "" : String(value);
  return (
    <Field label={label} hint={hint} error={error}>
      {(id, describedBy) => (
        <TextInput
          id={id}
          type="number"
          inputMode={step === 1 ? "numeric" : "decimal"}
          aria-describedby={describedBy}
          min={min}
          max={max}
          step={step}
          value={draft ?? shown}
          onChange={(e) => {
            setDraft(e.target.value);
            const next = e.target.valueAsNumber;
            if (next >= min && next <= max && Number.isInteger(next / step)) onChange(next);
          }}
          onBlur={() => setDraft(null)}
        />
      )}
    </Field>
  );
}

export function Checkbox({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-10 items-center gap-2.5 text-sm sm:min-h-0">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 shrink-0 accent-accent-600"
      />
      {label}
    </label>
  );
}

const RULES: ReadonlyArray<{ id: string; label: string; rule: TieRule }> = [
  { id: "SINGLE", label: "One match, one score", rule: { type: "SINGLE" } },
  { id: "BO3", label: "Best of 3", rule: { type: "BEST_OF", games: 3 } },
  { id: "BO5", label: "Best of 5", rule: { type: "BEST_OF", games: 5 } },
  { id: "BO7", label: "Best of 7", rule: { type: "BEST_OF", games: 7 } },
  { id: "BO9", label: "Best of 9", rule: { type: "BEST_OF", games: 9 } },
  {
    id: "LEGS",
    label: "Two matches, home and away, scores added up",
    rule: { type: "TWO_LEGS", awayGoals: false },
  },
  {
    id: "LEGS_AWAY",
    label: "The same, and if level, most goals scored away wins",
    rule: { type: "TWO_LEGS", awayGoals: true },
  },
];

const ruleId = (rule: TieRule) =>
  RULES.find((r) => JSON.stringify(r.rule) === JSON.stringify(rule))?.id ?? "SINGLE";

/** When a Swiss stage is over. `rounds` is the field for their number, shown where it matters. */
export function SwissEndingFields({
  value,
  rounds,
  onChange,
}: {
  value: SwissEnding | null | undefined;
  rounds: ReactNode;
  onChange: (ending: SwissEnding | undefined) => void;
}) {
  return (
    <>
      <Field label="It ends">
        {(id) => (
          <Select
            id={id}
            value={value?.type ?? "ROUNDS"}
            onChange={(e) =>
              onChange(
                e.target.value === "RECORD"
                  ? { type: "RECORD", wins: 3, losses: 3 }
                  : e.target.value === "CLEAR_LEADER"
                    ? { type: "CLEAR_LEADER" }
                    : undefined,
              )
            }
          >
            <option value="ROUNDS">after a number of rounds</option>
            <option value="RECORD">for each team after some wins or losses</option>
            <option value="CLEAR_LEADER">early, if nobody can catch the leader</option>
          </Select>
        )}
      </Field>
      {value?.type === "RECORD" ? (
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Wins to go through"
            value={value.wins}
            min={1}
            max={10}
            onChange={(wins) => onChange({ ...value, wins })}
          />
          <NumberField
            label="Losses to go out"
            value={value.losses}
            min={1}
            max={10}
            onChange={(losses) => onChange({ ...value, losses })}
          />
        </div>
      ) : (
        rounds
      )}
    </>
  );
}

/** How a match is decided. */
export function MatchRuleField({
  label,
  value,
  hint,
  twoLegs,
  onChange,
}: {
  label: string;
  value: TieRule;
  hint?: string;
  /** Offer two-legged ties, which only make sense in a knockout. */
  twoLegs: boolean;
  onChange: (rule: TieRule) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id, describedBy) => (
        <Select
          id={id}
          aria-describedby={describedBy}
          value={ruleId(value)}
          onChange={(e) =>
            onChange(RULES.find((r) => r.id === e.target.value)?.rule ?? { type: "SINGLE" })
          }
        >
          {RULES.filter((r) => twoLegs || r.rule.type !== "TWO_LEGS").map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
