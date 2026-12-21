import type { Fidelity, Status } from "@/lib/competitions";

/** How the rules were checked. Says nothing about how closely Podium plays them. */
export const EVIDENCE: Record<Status, { label: string; means: string }> = {
  REGULATIONS: {
    label: "Official regulations reviewed",
    means: "Every rule Podium needs was read in the competition's own regulations.",
  },
  ORGANIZER: {
    label: "Organizer-published format reviewed",
    means:
      "Every rule Podium needs was read on the organizer's own pages, not in binding regulations.",
  },
  PARTIAL: {
    label: "Partially verified",
    means:
      "Some rules were not found, or only in unofficial sources. Its page marks them; check them yourself.",
  },
};

/** How closely Podium plays a competition, whatever its evidence. */
export const FIDELITY_LABELS: Record<Fidelity, { label: string; means: string }> = {
  SAME: {
    label: "Same structure in Podium",
    means: "The same stages, number of matches and way through. Smaller differences are listed.",
  },
  CLOSE: {
    label: "Close in Podium",
    means:
      "The same stages and number of matches, but some pairings are decided differently. They are listed.",
  },
  APPROXIMATE: {
    label: "Approximation in Podium",
    means: "Some matches or stages differ from the real competition. They are listed.",
  },
};

/** How well the rules of a competition are confirmed, in words and with a sign. */
export function Verification({ status }: { status: Status }) {
  const partial = status === "PARTIAL";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm font-semibold ${partial ? "text-slate-600 dark:text-slate-300" : "text-accent-700 dark:text-accent-500"}`}
    >
      <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0">
        <circle
          cx="8"
          cy="8"
          r="7"
          fill={partial ? "none" : "currentColor"}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray={partial ? "3 2" : undefined}
        />
        <path
          d={partial ? "M8 4.5V9M8 11.2v.3" : "M5 8.5 7.2 11 11.5 5.5"}
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={partial ? "stroke-current" : "stroke-white dark:stroke-slate-950"}
        />
      </svg>
      {EVIDENCE[status].label}
    </span>
  );
}

/** Both labels on one line each, as on cards. */
export function Labels({ status, fidelity }: { status: Status; fidelity: Fidelity }) {
  return (
    <span className="flex flex-col gap-0.5">
      <Verification status={status} />
      <span className="text-sm text-slate-600 dark:text-slate-300">
        {FIDELITY_LABELS[fidelity].label}
      </span>
    </span>
  );
}

/** Both labels with what they mean, for a competition's own page and the import. */
export function Trust({ status, fidelity }: { status: Status; fidelity: Fidelity }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
      <dt>
        <Verification status={status} />
      </dt>
      <dd className="text-slate-600 dark:text-slate-300">{EVIDENCE[status].means}</dd>
      <dt className="font-semibold">{FIDELITY_LABELS[fidelity].label}</dt>
      <dd className="text-slate-600 dark:text-slate-300">{FIDELITY_LABELS[fidelity].means}</dd>
    </dl>
  );
}
