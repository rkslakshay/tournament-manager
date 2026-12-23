import { FormatMark } from "@/components/format/format-mark";
import { CountUp } from "@/components/motion";
import { asDesign } from "@/lib/design-edit";
import { stageFlow } from "@/lib/stage-flow";
import { FORMAT_LABELS, MAX_TEAMS, MIN_TEAMS } from "@/lib/tournament-config";
import { configFromForm, type WizardForm } from "@/lib/wizard";

/** What the tournament will look like to its visitors, filled in while the organizer types. */
export function TournamentPreview({ form }: { form: WizardForm }) {
  const { name, sport, teams, format } = form;
  const counted = Number.isInteger(teams) && teams >= MIN_TEAMS && teams <= MAX_TEAMS;
  const flow = counted ? stageFlow(asDesign(configFromForm(form), teams), teams) : null;
  const facts: Array<[string, number]> = flow
    ? [
        ["Teams", teams],
        [flow.nodes.length === 1 ? "Stage" : "Stages", flow.nodes.length],
        ["Matches", flow.matches],
      ]
    : [];
  return (
    <aside aria-label="Preview" className="animate-rise max-lg:hidden">
      <div className="night floodlit overflow-hidden rounded-panel text-fg shadow-lift">
        <div className="p-7">
          <FormatMark format={format} className="h-14! w-17! text-gold" />
          <p
            className={`font-display mt-6 text-3xl leading-tight font-extrabold break-words ${name.trim() ? "" : "text-muted"}`}
          >
            {name.trim() || "Your tournament"}
          </p>
          <p className="mt-2 text-soft">
            {sport.trim() || "Any sport"}, {FORMAT_LABELS[format].toLowerCase()}
          </p>
        </div>
        <dl className="flex min-h-20 divide-x divide-line border-t border-line bg-surface">
          {facts.map(([term, value]) => (
            <div key={term} className="flex flex-1 flex-col-reverse justify-end px-5 py-3.5">
              <dt className="text-xs text-muted">{term}</dt>
              <dd className="font-score text-2xl font-extrabold">
                <CountUp value={value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-4 text-sm text-muted">
        The top of your public page. You can change the format until the first match.
      </p>
    </aside>
  );
}
