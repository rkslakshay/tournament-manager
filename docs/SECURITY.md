# Security review

A read-only review of the code at the end of Phase 11 (December 2026). It covers what Podium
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

## Checks at the boundary

- **Validation:** every request body is parsed with zod (`src/lib/api-schemas.ts`). Unknown shapes get 400.
  State changes (start, result, withdrawal, format change) are re-checked on the server.
- **Size:** request bodies stop at 100 KB while they are read, whatever `Content-Length` says
  (`src/server/api/http.ts`), and all lists in one body together may hold 1,000 items. Answers name at
  most 20 problems. Together these contain GHSA-mrhx-c7xc-m3w5 in zod 3: before the item limit, one
  100 KB request could keep the server busy for 3 seconds or get an 11.9 MB answer; now it takes under
  0.1 seconds and 5 KB (measured in Phase 12).
- **Rate limits:** creating tournaments, 10 per hour per client; admin writes and link activation,
  120 per minute per client (`src/server/api/rate-limit.ts`).
- **Database:** only Prisma's query builder. The application has no raw SQL; the only raw SQL is
  in the test helpers that create and drop test databases.
- **Errors:** unexpected errors answer `Something went wrong` (500) and the details go to the server
  log only. Expected errors have a short, fixed message.
- **Headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` (no camera, microphone or location). The create page and the admin page also
  send `frame-ancestors 'none'`, so another site cannot frame them and borrow the organizer's clicks.
  Public pages can be framed on purpose, so that a club can show its table on its own website.
- **Caching:** answers that carry an admin code, and the tournament view, are sent with
  `Cache-Control: no-store`, so no browser or proxy keeps them.
- **Uploads:** none. Podium accepts no files.
- **HTML:** React escapes everything a person types. `dangerouslySetInnerHTML` is used once, for a fixed script
  in `src/app/layout.tsx` that sets the light or dark theme; no input reaches it.
- **Competition sources:** the 53 profiles are static code. Every source URL is checked by a test to
  start with `https://`, and links open in a new tab with `rel="noreferrer"`.
- **Own templates:** kept in the browser's `localStorage` only, and checked with zod when read, so a
  damaged entry is skipped rather than loaded.
- **Logs:** the server logs errors, never request bodies or admin codes.

## Known risks, honestly

1. **The admin link is the whole key.** Anyone who gets it (a forwarded chat, a shared computer, a
   screenshot) can change results. Remedy in the app: _Replace admin link_. There is no recovery
   if the organizer loses every copy and no device still holds it.
2. **The code sits in `localStorage`.** Any script running on the page could read it. There is no
   strict Content-Security-Policy for scripts yet, so an XSS bug would expose codes. None is known;
   React's escaping, and no raw HTML from input, make one unlikely, not impossible.
3. **Rate limits are weak.** They are kept in memory, per server instance, and reset on restart. On
   serverless hosting each instance counts on its own. The client is identified by
   `X-Forwarded-For`, which a client can forge when no trusted proxy overwrites it. Vercel documents
   that it overwrites this header to prevent spoofing
   ([request headers](https://vercel.com/docs/headers/request-headers)); other hosts may not.
   Guessing a 256-bit code stays impossible, but spam (many tournaments) is only slowed down.
4. **Public endpoints are open.** Reading a tournament and its live-update stream need no code and
   have no rate limit. Someone could open many streams to tire a small server; streams end after
   5 minutes on serverless hosts.
5. **Anyone can create tournaments.** There is no captcha or sign-up. A slug is hard to guess but
   is not secret: anyone with the public link sees the tournament.
6. **Hosting limits.** The free plans in `docs/DEPLOYMENT.md` (Vercel Hobby, Neon Free) cap
   compute, connections and storage. A busy day or an attack can hit them, and the site then
   answers with errors until the limit resets. Nothing is paid, so nothing is charged.
7. **Backups are manual.** Neon keeps a short history; a real backup is a `pg_dump` run by hand
   (`docs/DEPLOYMENT.md`, Backups). Migrations have no automatic way back: back up before a release
   that has one.
8. **Corrections are kept, not signed.** The history of changes shows what changed and when, but
   not who: everyone with the link is the same organizer.

## Migrations

Phase 11 added no migration; extra meetings live inside the stored format. Checked on a disposable
copy of the development database: `prisma migrate status` reports the schema up to date, and all 12
existing tournaments still load through the new code. The original `prisma/dev.db` was not changed
(same SHA-256 before and after).

## Before a trial

- Send the admin link only to organizers, and the public link to everyone else.
- On a shared computer, use _Remove from this device_ after a session.
- If the admin link leaks, use _Replace admin link_ at once.
- Take a `pg_dump` before and after match days.
