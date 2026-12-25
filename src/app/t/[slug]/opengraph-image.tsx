import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { FORMAT_LABELS } from "@/lib/tournament-config";
import { loadPublicView } from "@/server/load-view";

export const alt = "Tournament standings and fixtures";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STATUS_TEXT = {
  DRAFT: "Upcoming",
  REGISTRATION: "Upcoming",
  IN_PROGRESS: "Live now",
  COMPLETED: "Final results",
  ARCHIVED: "Archived",
} as const;

/** Social preview card (WhatsApp, Slack, X…) showing the tournament name and status. */
export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const view = await loadPublicView(slug);
  const name = view?.tournament.name ?? "Tournament";
  const subtitle = view
    ? `${view.tournament.sport} · ${FORMAT_LABELS[view.tournament.format]} · ${view.teams.length} teams`
    : "Run any tournament";
  const status = view ? STATUS_TEXT[view.tournament.status] : "";

  // PNG, because the picture maker cannot read WebP.
  const file = await readFile(join(process.cwd(), "public/brand/podium-horizontal-small.png"));
  const logo = `data:image/png;base64,${file.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#0E1B33",
        color: "#f8fafc",
        fontFamily: "sans-serif",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not a page */}
      <img alt="Podium" src={logo} width={379} height={96} />
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: 36, color: "#cbd5e1" }}>{subtitle}</div>
      </div>
      {status && (
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            padding: "10px 24px",
            borderRadius: 999,
            background: "#D9A93A",
            color: "#0E1B33",
            fontSize: 30,
            fontWeight: 700,
          }}
        >
          {status}
        </div>
      )}
    </div>,
    // The default is to keep it for a year: a renamed or removed tournament would still be shown.
    { ...size, headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } },
  );
}
