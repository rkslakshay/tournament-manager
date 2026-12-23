import { Icon } from "@/components/icon";
import { MIN_TEAMS } from "@/lib/tournament-config";

/** What is left to do before the first whistle. */
export function SetupSteps({ teams }: { teams: number }) {
  const enough = teams >= MIN_TEAMS;
  const steps = [
    [enough ? `${teams} teams added` : "List who plays", enough],
    ["Look over the format", enough],
    ["Check the pairings, then start", false],
  ] as const;
  const now = steps.findIndex(([, done]) => !done);
  return (
    <ol
      aria-label="Before the start"
      className="grid overflow-hidden rounded-card border border-line bg-surface text-sm shadow-card max-lg:hidden lg:grid-cols-3"
    >
      {steps.map(([text, done], i) => (
        <li
          key={i}
          aria-current={i === now ? "step" : undefined}
          className={`flex items-center gap-3 border-line px-5 py-4 transition-colors duration-500 not-last:border-r ${i === now ? "bg-gold-soft font-bold" : done ? "" : "text-muted"}`}
        >
          <span
            className={`font-score flex size-7 shrink-0 items-center justify-center rounded-full font-extrabold ${done || i === now ? "bg-gold text-navy" : "bg-sunken text-muted"}`}
          >
            {done ? <Icon name="check" className="size-4 animate-pop" /> : i + 1}
          </span>
          {text}
        </li>
      ))}
    </ol>
  );
}
