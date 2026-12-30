import { buttonClass } from "@/components/ui/button";

/**
 * Opens the organizer's own mail program with a private link in it, to keep where they will find it.
 * Podium neither sends the mail nor learns the address.
 */
export function EmailLink({ url }: { url: string }) {
  const subject = "My Podium admin link";
  const body = `Keep this private: whoever has the link can manage the tournament.\n\n${url}`;
  return (
    <a
      href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
      className={buttonClass("secondary", "md", "shrink-0")}
    >
      Email it to myself
    </a>
  );
}
