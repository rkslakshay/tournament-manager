# Security review

A review of the code, begun at the end of Phase 11 and kept up to date since (last on 26 December 2026). It covers what Podium
protects, what it does not, and what an organizer should know before a real trial. **Podium is
not production-grade secure.** It is a free tool with no accounts, built for small, friendly
competitions.

## How control works

There are no user accounts. Whoever holds a tournament's **admin link** controls it.

| Part               | What the code does                                                                                                                                                                                                           | Where                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Admin code         | 32 random bytes (256 bits), base64url. Shown once; the database keeps only its SHA-256 hash. Compared in constant time.                                                                                                      | `src/server/security.ts`             |
| Admin link         | The code travels in the URL **fragment** (`#token=`), which browsers never send to a server or put in referrers. The page moves it to `localStorage` and removes it from the address bar.                                    | `src/components/admin/`              |
| Writes             | Every write sends `Authorization: Bearer <code>`. Without the right code: 401.                                                                                                                                               | `src/server/api/auth.ts`             |
| Replacing the link | Two steps: prepare a new code (stored hashed as pending), then activate it **with the new code**. Every earlier code stops at once. Of two racing replacements only the latest prepared one can win (one conditional write). | `src/server/services/tournaments.ts` |
| Public pages       | Read-only. They never contain the admin code or its hash.                                                                                                                                                                    | `src/server/services/public-view.ts` |
| Helpers            | Up to 30 per tournament, each with a code of their own (256 bits, stored hashed) and a role from the database. The owner stops one without the others, also a change of theirs that is still waiting.                        | `src/server/services/helpers.ts`     |

## Checks at the boundary

- **Validation:** every request body is parsed with zod (`src/lib/api-schemas.ts`). Unknown shapes get 400.
  State changes (start, result, withdrawal, format change) are re-checked on the server.
- **Size:** request bodies stop at 100 KB while they are read, whatever `Content-Length` says
  (`src/server/api/http.ts`), and all lists in one body together may hold 1,000 items. Answers name at
  most 20 problems. This was added against GHSA-mrhx-c7xc-m3w5 in zod 3, where one request could keep the
  server busy for seconds. zod 4 stops at the length of a list itself; the limits stay as a second line.
- **Rate limits:** see [Limits](#limits) below.
- **Every change checks the admin code twice:** when it arrives, and again in the statement with which
  it gets its turn. So once a link is replaced, nothing sent with the old one is saved any more, not
  even a change that was already waiting, and an old link cannot make a new one.
- **Removing a tournament:** also needs its name, checked on the server.
- **Database:** Prisma's query builder. The only raw SQL in the application is one fixed statement
  that sets how long a change waits for its turn; nothing a visitor sends ends up in it.
- **Errors:** unexpected errors answer `Something went wrong` (500) and the details go to the server
  log only. Expected errors have a short, fixed message.
- **Headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` (no camera, microphone or location) and a
  [Content-Security-Policy](#content-security-policy).
- **Caching:** answers that carry an admin code, and all errors, are sent with
  `Cache-Control: no-store`. The public view is `private, no-cache`: a browser may keep it but asks each
  time whether it is still right, and no shared cache stores it. The server's own copy holds only the
  public view ([ARCHITECTURE.md](ARCHITECTURE.md), section 4). Link pictures may be kept for a minute.
- **Search engines:** tournament pages, their pictures and the API send `X-Robots-Tag: noindex`. That is
  a request, not protection. There is no `robots.txt`: a crawler that may not open a page would not see
  the header.
- **Uploads:** none are stored. A backup file is read in the browser and sent as JSON of up to 4 MB, the only
  larger request. It is checked with a strict schema, every reference in it must exist in the file, and the public page and the next steps are worked
  out from it before anything is saved. It becomes a new tournament and never touches another one.
- **HTML:** React escapes everything a visitor typed. `dangerouslySetInnerHTML` is used once, for a fixed
  script in `src/app/layout.tsx` that sets the light or dark theme; no input reaches it.
- **Competition sources:** the 53 profiles are static code. Every source URL is checked by a test to
  start with `https://`, and links open in a new tab with `rel="noreferrer"`.
- **Own templates:** kept in the browser's `localStorage` only, and checked with zod when read, so a
  damaged entry is skipped rather than loaded.
- **Logs:** one line for each problem, with the kind of error and its place in the code, never its message,
  request bodies, names or admin codes ([what is logged](DEPLOYMENT.md#watching-the-site)). Next.js also
  prints an error of a page in full; for the database that can include the address of its server, not the
  password.

## Content-Security-Policy

Sent by production builds, on every page (`src/lib/content-security-policy.ts`). It only refuses; nothing is
reported anywhere.

| Pages                                      | Scripts that may run                                                                  | In a frame of another site |
| ------------------------------------------ | ------------------------------------------------------------------------------------- | -------------------------- |
| `/t/…` (public)                            | Files of this site, the theme script by its hash, and what Next.js marks with a nonce | Allowed, on purpose        |
| `/t/…/admin`, `/dashboard`, `/new`         | The same                                                                              | Refused                    |
| Home, privacy, competitions, unknown pages | Files of this site, and any inline script                                             | Refused                    |

Everywhere: connections, pictures, fonts and forms only to this site; no plugins, no frames, no `<base>`.

**Exceptions, and why:**

- **Inline scripts on pages made at build time.** Next.js puts its data there in inline scripts that differ in
  every build, and a nonce needs a page made for each request. These pages show nothing that people typed.
  Making them per request would cost a function call for every visit.
- **A page keeps the policy it was opened with.** Who opens the home page and clicks through to a tournament
  has the looser one until the next full load. It still refuses scripts from other sites and sending data
  there, but not an inline script. A link from a chat opens with the strict one.
- **`style` attributes** are allowed: brackets, progress bars and animations use them. `<style>` elements are
  refused in browsers that tell the two apart.
- **`npm run dev` sends no policy:** the development server needs `eval`. The browser tests run on a
  production build, and every one of them fails when the policy refuses something the app does.

Changing the theme script changes its hash; a unit test says so.

## Limits

| What                        | Limit                                  | Counted per                | Where the count lives |
| --------------------------- | -------------------------------------- | -------------------------- | --------------------- |
| New tournaments             | 10 an hour                             | network address            | database, all servers |
| Requests with a wrong code  | 120 a minute                           | network address            | database, all servers |
| Changes with the right code | 120 a minute                           | tournament                 | database, all servers |
| Teams that sign up          | 30 an hour; 128 waiting per tournament | network address            | database, all servers |
| Automatic scheduling        | 10 a minute                            | tournament                 | database, all servers |
| Reading through the API     | 3,000 a minute                         | network address            | memory of each server |
| Live connections            | 200 per address, 2,000 per server      | network address and server | memory of each server |

Too many requests get 429 with `Retry-After`. A page that is refused a live connection asks every 10
seconds instead.

- **Strangers cannot lock out an organizer.** Wrong codes count against the address that sent them, right
  ones against the tournament, also when both come from the same Wi-Fi.
- **The address** is taken from `X-Forwarded-For`, and only the part added by a proxy that is known:
  one on Vercel, which
  [replaces whatever the client sent](https://vercel.com/docs/headers/request-headers), and none
  anywhere else until `TRUSTED_PROXIES` is set. What a client claims is ignored. A missing or damaged
  address is not refused; all such clients share one count, ten times as large.
- **When the shared count fails,** each server goes on with its own, and logs that at most once a minute. Limits
  are then looser, never gone, and nobody is refused because of the failure.
- **Privacy:** the table holds a hash of the address and the time window. A hash of an IPv4 address can be
  guessed by trying all of them, so it hides the address from a glance, not from somebody who holds the
  database. Expired rows are removed when the next requests come.

## Known risks, honestly

1. **The admin link is the whole key.** Anyone who gets it (a forwarded chat, a shared computer, a
   screenshot) can change results. Remedy in the app: _Replace admin link_. There is no recovery
   without a person: whoever runs the site can make a new link, and has to make sure who asks
   ([steps](DEPLOYMENT.md#lost-or-leaked-admin-link)).
2. **The code sits in `localStorage`.** Any script running on the page could read it. The
   [Content-Security-Policy](#content-security-policy) stops scripts that slip into pages opened directly,
   with the exceptions listed there. It is a second line behind React's escaping, not a promise.
3. **Rate limits slow down, they do not stop.** Windows are fixed, so up to twice the limit fits around
   the moment one ends. Somebody with many addresses gets the limit for each. Behind a second proxy on top
   of Vercel, or with a wrong `TRUSTED_PROXIES`, many visitors can look like one, or one like many.
4. **Reading is limited loosely.** The limits for reading and live connections hold per server, and the
   HTML pages have none of their own; the firewall of the host is the place for that
   (`docs/DEPLOYMENT.md`, step 7).
5. **Anyone can create tournaments,** unless `CREATE_CODE` is set. There is no captcha or account. A slug is hard to guess but
   is not secret: anyone with the public link sees the tournament.
6. **Hosting limits.** The free plans in `docs/DEPLOYMENT.md` (Vercel Hobby, Neon Free) cap
   compute, connections and storage. A busy day or an attack can hit them, and the site then
   answers with errors until the limit resets. Nothing is paid, so nothing is charged.
7. **Backups are manual.** Neon keeps a short history; a real backup is a `pg_dump` run by hand
   (`docs/DEPLOYMENT.md`, Backups). Organizers can download a file of their own tournament. Removing a tournament cannot be undone without one.
   Migrations have no automatic way back: back up before a release that has one.
8. **The history is a record, not proof.** It names the helper whose link was used. Everyone with the owner's
   link is the same owner.
9. **No private contact address yet.** Set `OPERATOR_CONTACT`; until then the privacy page points to the public issue
   list on GitHub. The owner has to choose an address, and check the page against the law that applies, before a public launch.

## Migrations

How to change a database that holds data, and how to get back: [DEPLOYMENT.md](DEPLOYMENT.md#migrations).

Phase 11 added no migration; extra meetings live inside the stored format. Checked on a disposable
copy of the development database: `prisma migrate status` reports the schema up to date, and all 12
existing tournaments still load through the new code. The original `prisma/dev.db` was not changed
(same SHA-256 before and after).

## Before a trial

- Give helpers links of their own instead of the admin link, and stop them after the event.
- For invited clubs only, set `CREATE_CODE`, **before** the first deployment. If it goes round, change it and redeploy.
- Keep the admin link to yourself, and the public link to everyone else.
- On a shared computer, use _Remove from this device_ after a session.
- If the admin link leaks, use _Replace admin link_ at once.
- Take a `pg_dump` before and after match days.
