/** What is in a SQLite file and what is wrong with it, also compared with an earlier file. */
export function checkSqlite(
  file: string,
  earlierFile?: string,
): { sha256: string; counts: Record<string, number>; migrations: number; problems: string[] };
