"use client";

import { Button } from "@/components/ui/button";
import { saveFile } from "@/lib/save-file";

/** Builds a CSV file in the browser and saves it; nothing is sent to the server. */
export function DownloadCsv({
  label,
  filename,
  build,
}: {
  label: string;
  filename: string;
  build: () => string;
}) {
  return (
    <Button variant="secondary" size="sm" onClick={() => saveFile(filename, "text/csv", build())}>
      {label}
    </Button>
  );
}
