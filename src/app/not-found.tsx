import Link from "next/link";
import { CompactLogo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:py-32">
      <CompactLogo className="mx-auto mb-6 size-24 animate-pop" />
      <h1 className="text-4xl font-extrabold">Not found</h1>
      <p className="mt-3 text-soft">This tournament does not exist, or the link is mistyped.</p>
      <Link href="/" className={buttonClass("gold", "lg", "mt-8")}>
        Go to the home page
      </Link>
    </div>
  );
}
