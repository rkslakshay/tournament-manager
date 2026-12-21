import type { Competition } from "./competitions";

/** What the library lists. Less than a whole competition, to keep the page light. */
export type CompetitionCard = Pick<
  Competition,
  | "id"
  | "name"
  | "sport"
  | "countries"
  | "region"
  | "category"
  | "shape"
  | "summary"
  | "teams"
  | "stages"
  | "status"
  | "fidelity"
  | "edition"
>;

/** The filters that hold one value. Also their names in the address. */
export const FILTERS = ["sport", "country", "region", "category", "shape"] as const;
export type Filters = Record<(typeof FILTERS)[number] | "q", string> & { verified: boolean };

export const NO_FILTERS: Filters = {
  q: "",
  sport: "",
  country: "",
  region: "",
  category: "",
  shape: "",
  verified: false,
};

/** Short names people type. */
const ALSO: Record<string, string> = {
  "uefa-champions-league": "ucl",
  "icc-cricket-world-cup": "cwc odi",
  "indian-premier-league": "ipl",
  "indian-super-league": "isl",
  "pakistan-super-league": "psl",
  "big-bash-league": "bbl",
  "pro-kabaddi-league": "pkl",
  "counter-strike-major": "cs2 csgo",
  "volleyball-nations-league": "vnl",
  mls: "mls",
};

/** Lower case, without accents. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Competitions that match every word of the search and every filter. Names that begin with what
 * was typed come first.
 *
 * @example
 * search(all, { ...NO_FILTERS, q: "ipl" }); // the Indian Premier League
 */
export function search(
  all: readonly CompetitionCard[],
  filters: Filters,
): readonly CompetitionCard[] {
  const words = plain(filters.q).split(/\s+/).filter(Boolean);
  const begins = (c: CompetitionCard) => plain(c.name).startsWith(words.join(" "));
  const found = all.filter((c) => {
    const text = plain([c.name, c.sport, c.region, ...c.countries, ALSO[c.id] ?? ""].join(" "));
    return (
      words.every((word) => text.includes(word)) &&
      (!filters.sport || c.sport === filters.sport) &&
      (!filters.country || c.countries.includes(filters.country)) &&
      (!filters.region || c.region === filters.region) &&
      (!filters.category || c.category === filters.category) &&
      (!filters.shape || c.shape === filters.shape) &&
      (!filters.verified || c.status !== "PARTIAL")
    );
  });
  return [...found.filter(begins), ...found.filter((c) => !begins(c))];
}

/** Filters from an address, e.g. `?q=cup&sport=Football&verified=1`. */
export function filtersFromQuery(query: URLSearchParams): Filters {
  const picked = Object.fromEntries(["q", ...FILTERS].map((key) => [key, query.get(key) ?? ""]));
  return { ...NO_FILTERS, ...picked, verified: query.get("verified") === "1" };
}

/** The reverse of `filtersFromQuery`, without what is not set. */
export function queryFromFilters(filters: Filters): string {
  const query = new URLSearchParams();
  for (const key of ["q", ...FILTERS] as const) if (filters[key]) query.set(key, filters[key]);
  if (filters.verified) query.set("verified", "1");
  return query.toString();
}
