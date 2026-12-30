/** Carries the invite code, percent-encoded because headers hold only simple letters. */
export const INVITE_HEADER = "x-podium-invite";

const KEY = "podium:invite";

/** The invite code used last on this device. */
export function savedInvite(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveInvite(code: string): void {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    // It has to be typed again next time.
  }
}
