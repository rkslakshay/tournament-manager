import { bench, describe } from "vitest";
import { roundRobinMatches } from "../round-robin";
import { scheduleMatches } from "../scheduler";
import { seededTeams } from "./helpers";

// Run with `npm run bench`. Not part of the tests: times depend on the computer.
describe.each([1, 4, 32])("one league, %i courts", (courts) => {
  const venues = Array.from({ length: courts }, (_, i) => `Court ${i + 1}`);
  for (const teams of [16, 32, 48, 55]) {
    const ids = seededTeams(teams).map((t) => t.id);
    const matches = roundRobinMatches(ids, {}, "rr", (r, p) => `r${r}m${p}`);
    const options = { venues, slots: matches.length * 2 + 1, minRestSlots: 1 };
    bench(
      `${teams} teams, ${matches.length} matches`,
      () => void scheduleMatches(matches, options),
      { time: 500, warmupTime: 100 },
    );
  }
});
