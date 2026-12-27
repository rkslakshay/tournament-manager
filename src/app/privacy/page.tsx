import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { operatorContact } from "@/lib/operator";

export const metadata: Metadata = {
  title: "Privacy and contact",
  description: "What Podium shows to everyone, what it stores, and how to have it removed.",
};

const ISSUES = "https://github.com/rkslakshay/tournament-manager/issues";
const contact = operatorContact(process.env.OPERATOR_CONTACT);
const operator = process.env.OPERATOR_NAME?.trim();
const link = "font-semibold text-accent underline underline-offset-4";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <div className="mt-3 space-y-3 text-soft [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 pb-20 sm:pt-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Privacy and contact</h1>
      <p className="mt-4 text-lg text-soft">
        A tournament on Podium is public. Everyone who has its link can read it, without signing in.
      </p>

      <Section title="What everyone can see">
        <ul>
          <li>the name, sport, format and rules of the tournament</li>
          <li>the names of teams or players, with their region and rating if entered</li>
          <li>fixtures, venues, times, results, tables and brackets</li>
          <li>withdrawals, and points added or taken away with the reason</li>
        </ul>
        <p>
          Podium has no public list of tournaments and asks search engines not to list their pages.
          Not every search engine has to respect that, and anyone can pass the link on or copy what
          they see. So do not enter anything that should stay private. Ask players before you use
          their full names, and for children use a first name or a team name.
        </p>
      </Section>

      <Section title="Signing up a team">
        <p>
          Where an organizer has opened the sign-up, anyone can enter the name of a team. Only the
          organizers see it, until they accept the team. Then it is public like all other names. If
          they decline it, it is deleted. Podium asks for nothing but the name.
        </p>
      </Section>

      <Section title="Admin links are secret">
        <p>
          Whoever has the private admin link can change everything, see the history of changes and
          remove the tournament. Treat it like a password. If it reached the wrong person, open the
          admin page and choose “Replace admin link”.
        </p>
        <p>
          Helpers have links of their own. The history shows organizers the name the owner gave a
          helper, next to what they changed, also after the helper was removed.
        </p>
      </Section>

      <Section title="What is stored">
        <ul>
          <li>
            On the server: what organizers enter, teams that signed up, the names of helpers, and a
            history of result changes. It stays until an organizer removes the tournament; nothing
            is deleted automatically.
          </li>
          <li>
            Against misuse, the server counts requests that create or change something. For this it
            keeps a scrambled form of your network address in its database. A count is used for one
            hour at most and is deleted some time after that, when the site is next used.
          </li>
          <li>
            In your browser: your admin links, your invite code, the team you follow, your own
            templates, an unfinished tournament and the light or dark theme. Clearing the data of
            this site removes them.
          </li>
        </ul>
        <p>
          Podium has no accounts, no cookies, no advertising and no visitor statistics. The
          companies that host the site and its database handle your network address to deliver the
          pages, and may keep logs under their own rules.
        </p>
      </Section>

      <Section title="Removing a tournament">
        <p>
          Organizers can remove one themselves: on the admin page, under “Admin access on this
          device”. It disappears from the site at once and cannot be brought back there. Backups of
          the database, backup files that organizers downloaded, and copies that visitors or other
          services made, can last longer.
        </p>
        <p>
          Is your name in a tournament that you do not run? Ask its organizer first: they can change
          it at any time.
        </p>
      </Section>

      <Section title="What does not belong here">
        <p>
          Insults, threats, other people’s private details, and anything against the law. Whoever
          runs this site can remove a tournament that has them. To report one, write to the contact
          below and give the address of the page.
        </p>
      </Section>

      <Section title="Contact">
        {(operator || contact) && (
          <p>
            This site is run by {operator || "the person you reach here"}.{" "}
            {contact && (
              <>
                Write to{" "}
                <a href={contact.href} className={link}>
                  {contact.text}
                </a>
                , also to have something removed.
              </>
            )}
          </p>
        )}
        <p>
          Report a problem or ask a question in the{" "}
          <a href={ISSUES} className={link}>
            issue list on GitHub
          </a>
          . It needs a free GitHub account, and <strong>everybody can read it</strong>: never post
          an admin link or personal details there.
          {!contact && " There is no private contact address yet."}
        </p>
        <p>
          This page describes how Podium works. It is not a legal document. The{" "}
          <Link href="https://github.com/rkslakshay/tournament-manager" className={link}>
            source code
          </Link>{" "}
          is public, so anyone can check it.
        </p>
      </Section>
    </div>
  );
}
