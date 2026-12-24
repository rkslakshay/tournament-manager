import { CopyButton } from "./copy-button";

/** Copies the public link of a tournament, or of one team in it (never the admin link). */
export function ShareButton({
  slug,
  team,
  label = "Share",
}: {
  slug: string;
  team?: string;
  label?: string;
}) {
  const path = `/t/${slug}${team ? `?team=${encodeURIComponent(team)}` : ""}`;
  // The address is read on the press: the server does not know it, and a button that comes in
  // later would push the page down.
  return <CopyButton text={() => window.location.origin + path} label={label} />;
}
