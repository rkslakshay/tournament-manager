import { useSyncExternalStore } from "react";

const neverChanges = () => () => {};

/** Kick-off in the viewer's time zone. Left blank by the server, which cannot know the zone. */
export function KickOffTime({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
  return <time dateTime={iso}>{inBrowser ? formatTime(iso) : ""}</time>;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  });
}
