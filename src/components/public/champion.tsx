import Image from "next/image";
import type { CSSProperties } from "react";
import { Crest } from "@/components/crest";
import { podiumOf } from "@/lib/podium";
import type { PublicView } from "@/lib/public-view";
import { teamNamer } from "@/lib/view-model";

const PLACES = ["1st", "2nd", "3rd"];
/** Second stands on the left, first in the middle, as on a real podium. */
const STEPS = ["order-2 h-32", "order-1 h-22", "order-3 h-16"];
const PIECES = 72;

/** The winner's moment: the champion by name, and the first three on their steps. */
export function Champion({ view }: { view: PublicView }) {
  const name = teamNamer(view);
  const podium = podiumOf(view);
  return (
    <div className="mt-8 grid items-end gap-x-12 gap-y-8 lg:grid-cols-[1fr_auto]">
      <Confetti />
      <div className="relative lg:pb-6">
        <p className="font-display animate-rise text-3xl leading-tight font-extrabold break-words text-gold-bright sm:text-5xl">
          Champion: {/* A name that fits on one line stays on one line. */}
          <span className="champion-name inline-block max-w-full">{name(view.championTeamId)}</span>
        </p>
        <p className="mt-3 animate-rise text-soft" style={{ "--i": 3 } as CSSProperties}>
          Every match is played. The full story is below.
        </p>
      </div>
      <ol className="relative flex w-full max-w-md items-end justify-center gap-1 sm:gap-1.5 lg:w-[26rem]">
        {podium.map((id, i) => (
          <li key={id} className={`flex min-w-0 flex-1 flex-col ${STEPS[i]?.split(" ")[0]}`}>
            <span
              className="flex animate-rise flex-col items-center gap-2 pb-3 text-center sm:px-1"
              style={{ "--i": 6 + (podium.length - 1 - i) * 6 } as CSSProperties}
            >
              {i === 0 && (
                <span className="spotlight relative">
                  <Image
                    src="/brand/podium-logo.webp"
                    alt=""
                    width={804}
                    height={778}
                    unoptimized
                    className="relative h-24 w-auto animate-trophy"
                    style={{ "--i": 6 + podium.length * 6 } as CSSProperties}
                  />
                </span>
              )}
              <Crest name={name(id)} className={i === 0 ? "text-2xl" : "text-lg"} />
              <span className="line-clamp-3 w-full text-xs leading-tight font-bold break-words hyphens-auto min-[375px]:text-sm">
                {name(id)}
              </span>
            </span>
            <span
              className={`flex origin-bottom animate-grow items-start justify-center rounded-t-card pt-3 ${STEPS[i]?.split(" ")[1]} ${i === 0 ? "bg-gold text-navy" : "bg-sunken text-fg"}`}
              style={{ "--i": (podium.length - 1 - i) * 6 } as CSSProperties}
            >
              <span className="font-score text-2xl font-extrabold">{PLACES[i]}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Falls once. Not there for those who prefer less motion. */
function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 motion-reduce:hidden">
      {Array.from({ length: PIECES }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 h-3 w-1.5 rounded-[1px] opacity-0"
          style={
            {
              left: `${(i * 61) % 100}%`,
              background: ["#e8c875", "#ffffff", "#d4af62", "#8fb0e6"][i % 4],
              "--drift": `${((i * 37) % 13) - 6}vw`,
              "--turn": `${360 + ((i * 97) % 5) * 180}deg`,
              animation: `confetti ${2.6 + ((i * 7) % 10) / 6}s ${1.1 + ((i * 13) % 12) / 9}s ease-in`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
