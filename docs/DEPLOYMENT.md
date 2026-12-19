# Deployment guide (Vercel + Neon, $0)

Written for a first-time deployer. Allow 30 to 45 minutes. You need a browser, this project folder
and PowerShell.

**How it fits together:** GitHub holds the code. Vercel builds it and runs the website. Neon stores
the data. Each time the `main` branch changes on GitHub, Vercel rebuilds the site by itself.

**Three rules**

1. Connection strings contain a password. Paste them only into Vercel's form or the hidden-input
   commands below. Never put them in chat, a screenshot, a commit or a message to Claude.
2. Never enter a payment card and never click "Upgrade". If a page demands a card, stop there.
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
   - Name: `tournament-manager`
   - Postgres version: leave the default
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
3. Leave Framework (Next.js), Build Command and Root Directory unchanged.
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
   `https://tournament-manager-abc.vercel.app`. Use this one, not the longer per-deployment
   address, which can ask visitors to log in.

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

It prints nothing while working. Expect **up to 5 minutes**; leave it alone. It then prints four
demos with private admin links: do not share those.

Switch your computer back to local development, then **close this PowerShell window** so it
forgets the production address:

```powershell
npx prisma generate
```

Re-running the seed replaces only the four `demo-…` tournaments. Never run `prisma migrate reset`
or `prisma migrate dev` against the live database: they can erase it.

## Step 6. Check the live site

- [ ] The home page opens on your phone **with Wi-Fi off** (proves it is public).
- [ ] `/t/demo-league` shows standings (if you did step 5).
- [ ] Create a test tournament, save its admin link, add 4 teams, start it, save one result.
- [ ] Open its public page in a second browser: the next result appears within 30 seconds.
- [ ] Open the admin page **without** the link in a private window: it says "Admin link needed".
- [ ] Send the public link to yourself in WhatsApp: the preview shows the tournament name.

Then run the full trial in [REAL_TOURNAMENT_TEST.md](../REAL_TOURNAMENT_TEST.md), and read the
limits in [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md).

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
| A new version broke the site                | Project page → **Instant Rollback** → Continue → Confirm. It does not undo database changes.   |
| PowerShell: "running scripts is disabled"   | Type `npx.cmd` instead of `npx`.                                                               |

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

| Variable                       | Required    | Notes                                                              |
| ------------------------------ | ----------- | ------------------------------------------------------------------ |
| `DATABASE_URL`                 | yes         | Neon pooled string plus `&pgbouncer=true&connect_timeout=15`       |
| `DIRECT_URL`                   | yes         | Neon direct string, used for migrations                            |
| `NEXT_PUBLIC_SITE_URL`         | recommended | Full `https://` address; used for link previews                    |
| `REDIS_URL`                    | no          | Skip for the trial. Instant cross-instance updates, `rediss://...` |
| `RATE_LIMIT_CREATE_PER_HOUR`   | no          | Default `10` new tournaments per network address                   |
| `RATE_LIMIT_WRITES_PER_MINUTE` | no          | Default `120` admin actions per network address                    |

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

Either way, streams end after `maxDuration` (60 s) and `EventSource` reconnects by itself; the client
refetches the full view on every reconnect and re-syncs every 30 seconds while connected (polling
every 10 seconds if SSE fails entirely). So **without Redis** a viewer may see a result up to about
30 seconds late on serverless hosting; **with Redis** updates arrive immediately. Public GET
responses could also be cached at the edge with a short TTL.

### Rate limiting on serverless

The rate limiter is in memory too, so on Vercel limits apply per instance (looser than configured).
For strict limits, back it with Redis (for example Upstash) or use Vercel's firewall rules.
