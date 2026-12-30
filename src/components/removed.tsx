import Link from "next/link";
import { CompactLogo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";

/** Takes the place of a page that was open while its tournament was removed. */
export function Removed() {
  return (
    <div role="status" className="mx-auto max-w-xl px-4 py-24 text-center sm:py-32">
      <CompactLogo className="mx-auto mb-6 size-24" />
      <h1 className="text-4xl font-extrabold">Tournament removed</h1>
      <p className="mt-3 text-soft">
        Its organizer has removed this tournament. Its teams, matches and results are gone.
      </p>
      <Link href="/" className={buttonClass("gold", "lg", "mt-8")}>
        Go to the home page
      </Link>
    </div>
  );
}
