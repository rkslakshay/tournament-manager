import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">Not found</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-300">
        This tournament does not exist, or the link is mistyped.
      </p>
      <Link href="/" className={buttonClass("primary", "md", "mt-6")}>
        Go to the home page
      </Link>
    </div>
  );
}
