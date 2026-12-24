# Deployment guide (Vercel + Neon, $0)

Written for a first-time deployer. Allow 30 to 45 minutes. You need a browser, this project folder
and PowerShell.

**How it fits together:** GitHub holds the code. Vercel builds it and runs the website. Neon stores
the data. Each time the `main` branch changes on GitHub, Vercel rebuilds the site by itself.

**Three rules**

1. Connection strings contain a password. Paste them only into Vercel's form or the hidden-input
   commands below. Never put them in chat, a screenshot, a commit or a message to Claude.
2. Never enter a payment card, never click "Upgrade" and never start a "Pro trial". Neon states
   that its Free plan needs no card. If any page demands one, stop there.
3. Button names can change. If one differs from this guide, look for the closest match.

## Step 1. Put the latest code on GitHub

In PowerShell, in the project folder:

```powershell
git push origin main
```

Open https://github.com/rkslakshay/tournament-manager/actions and wait for a green tick on the top
row (about 3 minutes). If it is a red cross, stop: do not deploy that version.

## Step 2. Create the database (Neon)

1. Go to https://console.neon.tech and choose **Sign up** (signing in with GitHub is easiest).
2. Create a project:
   - Name: `podium`
   - Postgres version: leave the default (18 when checked). Not 19: the backup tool on this
     computer is version 18 and cannot read a newer database.
   - Region: **AWS Asia Pacific (Singapore)**. This must match the website's region, which
     `vercel.json` sets to Singapore (`sin1`). The region cannot be changed later. (Players mostly
     in Europe? Use Frankfurt and change `sin1` to `fra1` in `vercel.json` before step 3.)
   - Stay on the **Free** plan.
3. On the project page click **Connect**. You need two strings from that window:
   - **Pooled** (connection pooling ON): the host contains `-pooler`.
   - **Direct** (connection pooling OFF): the host does not contain `-pooler`.
4. Keep the tab open. You will copy each string straight into Vercel.

## Step 3. Create the website (Vercel)

1. Go to https://vercel.com/signup, choose the **Hobby** plan and **Continue with GitHub**.
2. Choose **Add New… → Project**, find `tournament-manager` and click **Import**. If it is missing,
   follow the link to adjust GitHub permissions and allow only this repository.
3. Leave Framework (Next.js), Build Command and Root Directory unchanged. The code itself asks for
   Node.js 24, whatever the form shows.
4. Open **Environment Variables** and add these two. Apply them to **Production only**, and choose
   the **Secret** (sensitive) type if asked.

   | Name           | Value                                                                             |
   | -------------- | --------------------------------------------------------------------------------- |
   | `DATABASE_URL` | the **pooled** string, with `&pgbouncer=true&connect_timeout=15` added at the end |
   | `DIRECT_URL`   | the **direct** string, unchanged                                                  |

   Paste the bare string: no quotation marks, no spaces, no leading `psql`.

   > **Why Production only?** The build applies database migrations. With these values in Preview
   > too, an experimental branch could change your live database. Without them, preview builds
   > simply fail, which is harmless.

5. Click **Deploy** and wait 2 to 4 minutes. The build creates the database tables itself.
6. Open the project page and copy the address under **Domains**, for example
   `https://podium-abc.vercel.app`. Use this one, not the longer per-deployment
   address, which can ask visitors to log in.

From now on **every push to `main` puts that version on the live site by itself.** To approve each
release by hand instead, do not push until you want it live.

## Step 4. Tell the site its own address

Without this, link previews in WhatsApp point to `localhost`.

1. Project → **Environment Variables** (in the sidebar) → add `NEXT_PUBLIC_SITE_URL`, Production
   only, with the address from step 3. Include `https://`, no slash at the end. (Leaving out
   `https://` makes the next build fail.)
2. **Deployments** → **⋯** next to the newest one → **Redeploy**. Variables only take effect after
   a redeploy.

## Step 5. Load the demo tournaments (optional)

The home page links to demos that do not exist until you do this; until then those links show
"Not found". Stop `npm run dev` first if it is running. Run these one at a time.

This asks for the **direct** string without saving it in your command history:

```powershell
$env:DATABASE_URL = Read-Host "Paste the DIRECT connection string"
```

```powershell
$env:NEXT_PUBLIC_SITE_URL = Read-Host "Paste your site address"
```

```powershell
npx prisma generate --schema prisma/postgres/schema.prisma
```

```powershell
npx tsx prisma/seed.ts
```

It prints nothing while working. Expect **up to 5 minutes**; leave it alone. It then prints six
demos with private admin links: do not share those.

Switch your computer back to local development, then **close this PowerShell window** so it
forgets the production address:

```powershell
npx prisma generate
```

Re-running the seed replaces only the six `demo-…` tournaments. Never run `prisma migrate reset`
or `prisma migrate dev` against the live database: they can erase it.

## Step 6. Check the live site

First let the computer check it. This only reads pages and changes nothing:

```powershell
npm run check:live -- https://your-app.vercel.app
```

Seven lines must say `ok`. Then by hand:

- [ ] The home page opens on your phone **with Wi-Fi off** (proves it is public).
- [ ] `/t/demo-league` shows standings (if you did step 5).
- [ ] Create a test tournament, save its admin link, add 4 teams, start it, save one result.
- [ ] Open its public page in a second browser: the next result appears within 30 seconds.
- [ ] Open the admin page **without** the link in a private window: it says "Admin link needed".
- [ ] Send the public link to yourself in WhatsApp: the preview shows the tournament name.

Then run the full trial in [REAL_TOURNAMENT_TEST.md](../REAL_TOURNAMENT_TEST.md), and read the
limits in [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md).

## Step 7. Free protection against misuse (10 minutes)

Anyone can create tournaments and read public pages, and each request counts against the free
allowances. The app has limits of its own ([SECURITY.md](SECURITY.md#limits)), but a request it refuses
still counts. These settings are free on both plans (read from their pages on 2026-12-22); the code
needs no change.

- **Vercel → Firewall:** turn on **Bot Protection** (a managed rule set). Add the one rate-limit rule
  the free plan allows: requests whose path starts with `/api/`, counted per IP address, for example
  3,000 per 60 seconds, action **Deny**. Not much lower: everybody on the Wi-Fi of a club house has the
  same address, and after each result every open page asks once.
- **Vercel → Firewall → Attack Mode:** switch it on only while the site is being flooded.
- **Neon → your branch → Compute → Edit:** check the size. A fixed **0.25** uses the monthly hours
  most slowly and is plenty for this site.

## If something goes wrong

| What you see                                | What to do                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Build: `Environment variable not found`     | The variable is missing, misspelt or not applied to Production. Fix it, then Redeploy.         |
| Build: `P1001 Can't reach database server`  | Check both strings. Neon may have been asleep: Redeploy once.                                  |
| Build: `P1000 Authentication failed`        | Copy the strings again from Neon's **Connect** window.                                         |
| Build: `Invalid URL`                        | `NEXT_PUBLIC_SITE_URL` must start with `https://`.                                             |
| Build hangs or fails at `migrate deploy`    | `DIRECT_URL` contains `-pooler`. Use the direct string.                                        |
| A connection error naming `channel_binding` | Delete `&channel_binding=require` from both strings, then Redeploy.                            |
| Every tournament page shows an error        | Neon console: is the project suspended (limit reached)? Vercel → **Logs** shows the last hour. |
| Visitors are asked to log in to Vercel      | You shared a per-deployment address. Share the one under **Domains**.                          |
| A new version broke the site                | See "Going back to an earlier version" below.                                                  |
| Visitors see `503 DEPLOYMENT_PAUSED`        | A free limit was passed. See [PRODUCTION_READINESS](../PRODUCTION_READINESS.md).               |
| PowerShell: "running scripts is disabled"   | Type `npx.cmd` instead of `npx`.                                                               |

## Going back to an earlier version

1. Vercel → project page → **Instant Rollback** → Continue → Confirm. It takes seconds. The free plan
   goes back **one** version only, so check each release before making the next.
2. It brings back the old code, **not old data**, and not old environment variables. Tournaments stay
   as they are. If the data itself is damaged, use "Restoring" below.
3. After a rollback, new pushes no longer go live by themselves. When a repaired version is ready, use
   **Manage** on the same tile to put it live.

**Taking the site offline completely:** Vercel → project → Settings → delete the project. The data
stays in Neon, and the project can be imported again (step 3).

## Backups

Take one before every real event. Both methods cover **all** tournaments.

**A. Neon branch (one minute, recommended).** Neon → **Branches** → create a branch from the main
one, with current data, named like `before-cup-2027-01-10`. The Free plan allows 10 in total, so
delete old ones.

**B. A file on your computer.** Uses the PostgreSQL 18 tools already installed on this PC. Enter
the direct string again (first command), save the file (second), then close the window:

```powershell
$env:BACKUP_URL = Read-Host "Paste the DIRECT connection string"
```

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" --no-owner --format=custom --file="$HOME\Documents\tournament-backup.dump" $env:BACKUP_URL
```

**Restoring.** Damage from the last 6 hours: Neon → **Restore** → pick a time just before it.
Older: restore from the branch. This rewinds every tournament, so first create a branch of the
current state. To load a backup file, create a new empty Neon project and run `pg_restore.exe
--no-owner --dbname=<its direct string> <file>`, then point Vercel's two variables at it.

## Lost or leaked admin link

Only a fingerprint of each admin link is stored, so a lost link cannot be looked up, but as owner
of the database you can replace it. (If you still have the link, use **Replace admin link…** on the
admin page instead.) This also makes the old link stop working.

1. Make a new secret code (stays on your computer):

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

2. Neon → **SQL Editor**. Replace both placeholders and run:

   ```sql
   UPDATE "Tournament"
   SET "adminTokenHash" = encode(sha256('NEW-CODE'::bytea), 'hex')
   WHERE "slug" = 'YOUR-SLUG';
   ```

   The slug is the part after `/t/` in the public address. It must report exactly 1 row.

3. The new admin link is `https://YOUR-SITE/t/YOUR-SLUG/admin#token=NEW-CODE`. Afterwards, delete
   the query from the SQL Editor's history.

## Reference

### Environment variables

| Variable                       | Required     | Notes                                                                                                                                                    |
| ------------------------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                 | yes          | Neon pooled string plus `&pgbouncer=true&connect_timeout=15`                                                                                             |
| `DIRECT_URL`                   | yes          | Neon direct string, used for migrations                                                                                                                  |
| `NEXT_PUBLIC_SITE_URL`         | recommended  | Full `https://` address; used for link previews                                                                                                          |
| `REDIS_URL`                    | no           | Skip for the trial. Instant cross-instance updates, `rediss://...`                                                                                       |
| `RATE_LIMIT_CREATE_PER_HOUR`   | no           | Default `10` new tournaments per network address                                                                                                         |
| `RATE_LIMIT_WRITES_PER_MINUTE` | no           | Default `120` changes per tournament, and as many wrong codes per network address                                                                        |
| `RATE_LIMIT_READS_PER_MINUTE`  | no           | Default `3000` API reads per network address and server                                                                                                  |
| `TRUSTED_PROXIES`              | no on Vercel | How many proxies of your own add to `X-Forwarded-For`. Vercel counts as `1` by itself. Elsewhere the default is `0`: all visitors share one larger limit |

`vercel.json` runs `npm run build:prod`: generate the PostgreSQL client, apply pending migrations
over `DIRECT_URL`, then `next build`. Migrations run before the new version goes live, so every
future migration must also work with the version already running (add columns; do not rename or
drop them in the same release).

### Two schemas

Prisma cannot pick its database provider from an environment variable, so:

- `prisma/schema.prisma` is the source of truth (SQLite, local development and tests);
- `prisma/postgres/schema.prisma` is generated from it by `npm run db:pg:schema`;
- PostgreSQL migrations live in `prisma/postgres/migrations/`.

After changing the schema:

1. `npm run db:migrate` (creates the SQLite migration),
2. `npm run db:pg:schema`,
3. create the matching PostgreSQL migration, for example against a scratch Postgres database with
   `npx prisma migrate dev --schema prisma/postgres/schema.prisma`, or offline with
   `prisma migrate diff`.

A unit test fails if the generated schema is stale.

### Real-time across instances: `REDIS_URL`

Live updates use Server-Sent Events fed by a pub/sub hub (`src/server/events.ts`) with two
adapters behind one interface:

- **Redis** (used when `REDIS_URL` is set, for example an Upstash or Redis Cloud URL): each
  instance subscribes to a tournament's channel while it has viewers, and every result is published
  through Redis, so viewers on any instance get it immediately. The adapter is tested against a
  shared contract suite with `ioredis-mock` (two hubs standing in for two servers); it has not yet
  been run against a live Redis server.
- **In memory** (default): correct on a single long-running server. On Vercel without Redis, an
  event published by one function instance may not reach a viewer connected to another.

Either way, streams end after `maxDuration` (300 s, the most Vercel's free plan allows) and `EventSource` reconnects by itself; the client
refetches the full view on every reconnect and re-syncs every 30 seconds while connected (polling
every 10 seconds if SSE fails entirely). A hidden tab disconnects and catches up when it is shown
again, so forgotten tabs do not use up the free allowances. So **without Redis** a viewer may see a result up to about
30 seconds late on serverless hosting; **with Redis** updates arrive immediately. Public GET
responses are not cached at the edge: they would be out of date for as long as they are kept.

### Rate limiting

Counts for creating, changing and wrong codes are in the table `RateLimit`, so they hold across all
servers; reads and live connections are counted by each server. Rules and what happens when the table
cannot be reached: [SECURITY.md](SECURITY.md#limits).

On your own server, put a proxy in front that sets or adds to `X-Forwarded-For`, set `TRUSTED_PROXIES=1`,
and make sure nobody can reach the app without that proxy.

### Databases from before 24 December 2026

The migration `rate_limit_and_revision` adds a column with a default and a new table. It changes no
existing row, and the version before works with it. `npm run build:prod` applies it. A local database needs
it once, or the app cannot read tournaments: make a copy of the file, then

```powershell
npx prisma migrate deploy
```

Whoever changes tournaments directly in the database must also raise `revision` of that tournament;
otherwise servers keep showing the view from before.
