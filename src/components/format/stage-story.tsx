import type { Design } from "@/engine/design";
import { stageStory } from "@/lib/stage-flow";

/** The same as the diagram, in sentences. */
export function StageStory({ design, teams }: { design: Design; teams: number }) {
  return (
    <ol aria-label="The format in words" className="max-w-3xl space-y-2 text-sm">
      {stageStory(design, teams).map(({ name, text }, i) => (
        <li key={i} className="grid gap-x-4 sm:grid-cols-[10rem_1fr]">
          <span className="font-semibold">
            {i + 1}. {name}
          </span>
          <span className="text-slate-600 dark:text-slate-300">{text}</span>
        </li>
      ))}
    </ol>
  );
}
