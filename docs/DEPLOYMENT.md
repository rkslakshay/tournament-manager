# Deployment guide (Vercel + Neon, $0)

Written for a first-time deployer. **The first time, follow [FIRST_DEPLOYMENT.md](FIRST_DEPLOYMENT.md)**, the order for one session of
about 90 minutes; it leads here for each click. You need a browser, this project folder and PowerShell.

**How it fits together:** GitHub holds the code. Vercel builds it and runs the website. Neon stores
the data. **Nothing goes live by itself:** you start each release in Vercel ([A release](#a-release)).

**Four rules**

1. Connection strings contain a password. Paste them only into Vercel's form or the PowerShell
   commands below, in a window of your own (Claude can read the Terminal panel of its app). Never put them in chat, a screenshot, a commit or a message to Claude.
2. Never enter a payment card, never click "Upgrade" and never start a "Pro trial". Neon states
   that its Free plan needs no card. If any page demands one, stop there.
3. If the site or your computer already holds tournaments, read [Migrations](#migrations) before you update.
   Never let a command change the only copy of a database.
4. Button names can change. If one differs from this guide, look for the closest match.

## Step 1. Put the latest code on GitHub

Vercel builds from the `main` branch on GitHub. New code gets there through a pull request, not by a push
([Before every release](#before-every-release)).

Open https://github.com/rkslakshay/tournament-manager/actions and wait for a green tick on the newest
row for `main` (about 10 minutes). If it is a red cross, stop: do not deploy that version.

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
4. Leave **Environment Variables** empty and click **Deploy**. The build is meant to **fail** with `Environment variable not found:
DIRECT_URL`; it stops before it touches anything (_tried_ here). Perhaps no build starts at all, because `vercel.json` turns automatic
   deployments off; Vercel's pages do not say. Either way the project exists, and nothing is online.
5. **Lock the site:** **Settings → Deployment Protection → Vercel Authentication**, on, for **All Deployments**, Save. Now only you, signed
   in to Vercel, can open it, [on the free plan too](https://vercel.com/docs/deployment-protection#all-deployments). Without
   this, the address is public as soon as a build works.
6. **Test that a merge does not go live** ([step 4 of the session](FIRST_DEPLOYMENT.md#part-a-connect-with-nothing-to-lose)). Do not go on before it passed.
7. **Environment Variables:** add these, for **Production only**, and choose the **Secret** (sensitive) type if asked.

   | Name                   | Value                                                                                                             |
   | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`         | the **pooled** string, with `&pgbouncer=true&connect_timeout=15&max_idle_connection_lifetime=60` added at the end |
   | `DIRECT_URL`           | the **direct** string, unchanged                                                                                  |
   | `CREATE_CODE`          | an invite code you make up, 12 characters or more. Only people who know it can create tournaments                 |
   | `OPERATOR_NAME`        | who runs the site, as the privacy page should show it                                                             |
   | `OPERATOR_CONTACT`     | an email address that you read and that everybody may see                                                         |
   | `NEXT_PUBLIC_SITE_URL` | the address under **Settings → Domains**, with `https://` and no slash at the end                                 |

   Paste the bare string: no quotation marks, no spaces, no leading `psql`.

   > **Why Production only?** The build applies database migrations. With these values in Preview
   > too, an experimental branch could change your live database. Without them, preview builds
   > simply fail, which is harmless.

8. Start the first release as described in the next section, and wait 2 to 4 minutes. The build creates the database tables itself. Always share the address
   under **Domains**, for example `https://podium-abc.vercel.app`, not the longer one of a single deployment.
9. Free accounts of Vercel are signed up for training AI with code, build logs and visitor totals. To decline:
   **Settings → Data Preferences** ([source](https://vercel.com/changelog/updates-to-terms-of-service-march-2026)).

### A release

`"deploymentEnabled": false` in `vercel.json` [turns off](https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled)
what Vercel does otherwise: put every push to `main` online, and migrate the live database first, whether the tests passed or not. A
merge therefore changes nothing on the site. To release, after [the checks](#before-every-release):

1. On GitHub, open the newest commit of `main`, see that it is green, and copy its number (SHA).
2. Vercel → project → **Deployments** → [**Create Deployment**](https://vercel.com/docs/git#creating-a-deployment-from-a-git-reference) →
   paste the SHA, choose the branch `main` if asked → **Create Deployment**.
3. The new entry must say **Production**, and its build log must end without an error.

**Redeploy** builds an old entry again, with the settings of today. That a merge stays offline was
read, not tried: [the first session](FIRST_DEPLOYMENT.md#part-a-connect-with-nothing-to-lose) tests it with a
merge while there is nothing to lose. If an entry appears by itself, stop and look at **Settings → Git**.

**No test site by default.** Branches are not built either. If you want one: a second Vercel project with a **second Neon project**, never
with the strings of the live one.

## Step 4. If the address changes

`NEXT_PUBLIC_SITE_URL` is read during the build; without it, link previews in WhatsApp point to `localhost`. Was the address not yet shown in
step 3, or does it change? Correct the variable, then **Deployments** → **⋯** next to the newest one → **Redeploy**. Variables only take
effect after that. (Leaving out `https://` makes the build fail.)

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

First let the computer check it. This changes nothing:

```powershell
npm run check:live -- https://your-app.vercel.app
```

Every line must say `ok`. A site that is still locked needs the bypass secret first
([how](FIRST_DEPLOYMENT.md#checklive-on-a-locked-site)); without it nearly every line fails. If the one about the invite code fails, **anybody can create tournaments**: add `CREATE_CODE`, Redeploy,
and look at what was created meanwhile. Then by hand:

- [ ] The home page opens on your phone **with Wi-Fi off** (proves it is public).
- [ ] `/t/demo-league` shows standings (if you did step 5).
- [ ] Creating a tournament in a private window asks for the invite code, and refuses a wrong one.
- [ ] The privacy page shows your name and contact.
- [ ] Create a test tournament, save its admin link, add 4 teams, start it, save one result.
- [ ] Download its **Backup**, restore it as a new tournament, compare the two, and remove the copy.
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

## Watching the site

Nobody is told by itself when something fails: the free plan of Vercel keeps logs for **one hour** and this
project sends nothing to other services. So look during an event: Vercel → **Logs**, and search for `"event"`.
Each problem is one line of JSON:

| `event`                     | Meaning                                                                                             | What to do                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `database_unavailable`      | No connection to the database, or none free in time                                                 | Neon console: asleep, suspended or over its limit?                         |
| `request_failed`            | A request ended with an unexpected error; nothing was saved                                         | Look at `at`, the place in the code                                        |
| `change_not_saved`          | A change waited too long for others of the same tournament                                          | Once is harmless. Often: somebody sends many changes                       |
| `limit_reached`             | A [limit](SECURITY.md#limits) refused somebody. At most one line a minute for each limit and server | `create`: many new tournaments, perhaps abuse. `refused`: many wrong codes |
| `config_problem`            | A setting is missing or makes no sense                                                              | The line names it: [settings](#environment-variables)                      |
| `shared_limits_unavailable` | Limits are counted by each server alone                                                             | As for the database; a missing `RateLimit` table means a missing migration |
| `redis_…`, `live_…`         | Live updates are late; pages still refresh every 30 seconds                                         | Check `REDIS_URL`, if you use it                                           |

- **A result that was not saved** is always shown to the organizer. Progress to the next round is saved together
  with the result or not at all, so there is no separate alarm for it.
- **A failed migration** stops the build; the version before stays online. See the build log.
- **Is it up?** `npm run check:live -- https://your-app.vercel.app`, before and during an event.
- **One answer for a monitor:** `/api/health` says 200 when the site reaches its database. Each call wakes
  the database, so the same care applies as below.
- **Settings:** a server that starts with a missing or senseless setting logs `config_problem` with its name.
- **An organizer lost the link:** [Lost or leaked admin link](#lost-or-leaked-admin-link).
- **A complaint about a tournament:** look at it, then remove it if needed. `prod.env` is a private file
  outside the project with `DATABASE_URL`; `npm run db:pg:generate` has to come first on a computer that used SQLite.

  ```powershell
  node --env-file=C:\private\prod.env scripts/takedown.mjs https://your-site/t/the-address
  ```

  It only shows the tournament. With `--remove` at the end it deletes it for good.

- **An alarm by itself, free, not set up:** a scheduled GitHub workflow that runs `check:live`; GitHub can
  write you an e-mail when it fails. Not more often than once an hour: each check wakes the database, and one
  that is never left alone for 5 minutes uses 180 of its 100 free hours a month (0.25 × 720). GitHub stops such
  workflows after 60 days without activity in the repository.

## If something goes wrong

| What you see                                | What to do                                                                                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Build: `Environment variable not found`     | The variable is missing, misspelt or not applied to Production. Fix it, then Redeploy.                                                        |
| Build: `P1001 Can't reach database server`  | Check both strings. Neon may have been asleep: Redeploy once.                                                                                 |
| Build: `P1000 Authentication failed`        | Copy the strings again from Neon's **Connect** window.                                                                                        |
| Build: `Invalid URL`                        | `NEXT_PUBLIC_SITE_URL` must start with `https://`.                                                                                            |
| Build hangs or fails at `migrate deploy`    | `DIRECT_URL` contains `-pooler`: use the direct string. `P3018`/`P3009`: [Recovery](#recovery).                                               |
| A connection error naming `channel_binding` | Delete `&channel_binding=require` from both strings, then Redeploy.                                                                           |
| Every tournament page shows an error        | Neon console: is the project suspended (limit reached)? Vercel → **Logs** shows the last hour.                                                |
| Visitors are asked to log in to Vercel      | The site is still [locked](FIRST_DEPLOYMENT.md#part-d-open-it-for-a-rehearsal-with-people), or you shared the address of a single deployment. |
| A new version broke the site                | See "Going back to an earlier version" below.                                                                                                 |
| Visitors see `503 DEPLOYMENT_PAUSED`        | A free limit was passed. See [PRODUCTION_READINESS](../PRODUCTION_READINESS.md).                                                              |
| PowerShell: "running scripts is disabled"   | Type `npx.cmd` instead of `npx`.                                                                                                              |

## Going back to an earlier version

1. Vercel → project page → **Instant Rollback** → Continue → Confirm. It takes seconds. The free plan
   goes back **one** version only, so check each release before making the next.
2. It brings back the old code, **not old data**: tournaments stay as they are, and so does a migration that
   was applied. Changes to environment variables do not reach it. If the data itself is damaged, see
   [Recovery](#recovery).
3. After a rollback, a new release does not take over the address by itself. When a repaired version is built, use
   **Manage** on the same tile to put it live.

**Taking the site offline:** Vercel → project → **Settings → General → Pause Project**; visitors get `503`.
For good: delete the project there. That also deletes its variables; the data stays in Neon.

## Before every release

A release migrates the live database and goes online **whether the tests passed or not**: Vercel does not look at GitHub Actions. You do.

- [ ] The change came through a pull request, and `check`, `e2e (Chromium)`, `postgres` and `audit` are green.
- [ ] No new folder in `prisma/postgres/migrations/`, or the steps in [Migrations](#migrations) are done.
- [ ] There is a backup from today, and a copy of it on another drive.
- [ ] No event is running.
- [ ] Afterwards: `npm run check:live`, and a look at the logs for the next hour.

**What already checks this, on every push and on your computer:** lint, types, unit and browser tests;
migrations applied to an empty PostgreSQL and compared with the schema (`npm run test:pg`); a unit test that
refuses migrations which delete, rename or tighten something until a person adds them to a list, and
migrations that exist for only one of the two databases. Only on GitHub: the migrations for SQLite compared with
the schema; `audit`, which fails on high and critical weaknesses in the packages the site runs with; and browser
tests that count as failed when they pass only on their second try, or when a test was left marked `only`.
`audit` can turn red without a change here, when a weakness becomes known; look at it before you update anything.

**What it does not check:** Firefox and WebKit (browser tests there run in Chromium only, on a production build with
SQLite), weaknesses below "high" or in tools for development (`npm audit` lists them), and `npm run build:prod`,
the exact command Vercel runs. **Green on GitHub therefore says nothing about Firefox or Safari.** Those tests were
run by hand on one computer ([results](TEST_REPORT.md)), and Playwright's WebKit is close to Safari but is not Safari.

**What only you can set, on GitHub** (free for a public repository; as of 25 December 2026 `main` has no
protection at all):

1. **Settings → Rules → Rulesets → New branch ruleset**, for the default branch: require a pull request
   (0 approvals: you cannot approve your own), require the status checks `check`, `e2e (Chromium)` and `postgres`, block
   force pushes, restrict deletions. Leave the bypass list empty.
2. **Settings → Advanced Security:** turn on **Dependabot alerts**. Leave automatic security updates off: they
   open pull requests for major versions. Secret scanning and push protection are already on.
3. Leave **Settings → Actions → General → Workflow permissions** on read-only, as it is.

## Backups

Take one before every real event and before every [migration](#migrations). Both methods cover **all**
tournaments.

**A. Neon branch (one minute).** Neon → **Branches** → create a branch from the main one, with current
data, named like `before-cup-2027-01-10`. The Free plan allows 10 in total, so delete old ones. It lives in
the same Neon project: it does not help if the project or the account is gone. Take B as well.

**B. A file on your computer.** Uses the PostgreSQL 18 tools already installed on this PC. It may run while
the site is in use. Paste the direct string into the first command, not into the others:

```powershell
$env:BACKUP_URL = Read-Host "Paste the DIRECT connection string"
```

```powershell
New-Item -ItemType Directory -Force "$HOME\podium-backups" | Out-Null
$pg = "C:\Program Files\PostgreSQL\18\bin"
$dump = "$HOME\podium-backups\podium-$(Get-Date -Format 'yyyyMMdd-HHmmss').dump"
& "$pg\pg_dump.exe" --no-owner --format=custom --file="$dump" $env:BACKUP_URL
"exit code $LASTEXITCODE (0 is good)"
(& "$pg\pg_restore.exe" --list $dump | Select-String "TABLE DATA").Count
Get-FileHash $dump
```

The last number of tables must be 10 (8 before the migration of 27 December 2026, 7 before that of 24 December). This shows that the file
can be read; only restoring it into an empty database proves that it works
([how](#postgresql-restore-a-backup)). The file holds every name and result: keep it private. Close the
window afterwards, so that it forgets the connection string.

**C. The local SQLite file:** steps 1 and 2 of the [SQLite procedure](#sqlite-migrate-a-copy-then-swap).

### Where to keep them

**Nothing here runs by itself.** Every backup is one that you made. Keep at least two copies, and the second
one **not on the same disk**: a broken disk, a stolen laptop or a wrong command takes the database and a backup
beside it together. All of this costs nothing:

| Copy                                                | Helps against                                       | Does not help against                                  |
| --------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------ |
| `podium-backups` on this computer                   | A failed migration, a tournament removed by mistake | Loss of the disk or the computer                       |
| A USB stick or external drive, unplugged afterwards | The same, and loss of the computer                  | Loss of both at once: keep it in another place         |
| Neon branch or snapshot                             | Mistakes in the live data                           | Loss of the Neon project or account                    |
| Neon history                                        | Mistakes noticed the same day                       | Anything older than 6 hours, or beyond 1 GB of changes |

A folder that syncs to a cloud account is a second copy too, but it gives names and results to that company,
and it also syncs a deletion. Decide that yourself. Never keep a database that is **in use** in such a folder.

Copy to the other drive (here `E:`) and compare:

```powershell
$file = Read-Host "Full path of the backup"
$to = "E:\podium-backups"
New-Item -ItemType Directory -Force $to | Out-Null
$copy = Join-Path $to (Split-Path $file -Leaf)
if (Test-Path $copy) { "STOP: $copy exists" } else { Copy-Item $file $copy }
(Get-FileHash $file).Hash -eq (Get-FileHash $copy).Hash
```

It must say `True`. **When:** the evening before an event, each evening during it, before a migration, and
once a month. **Keep** the last three and one of each past event; older ones hold names of players that nobody
needs any more. **Twice a year** restore one under a new name, as described in [Recovery](#recovery): a backup
nobody has restored is a hope.

Do not keep backups only in the project folder. `.tmp` is there to be emptied, and `git clean -x` removes
everything that Git does not know.

## Migrations

**The one place for changing the structure of a database that holds data, and for getting back when that
goes wrong.** Other documents link here.

| You have                               | Use                                                                   |
| -------------------------------------- | --------------------------------------------------------------------- |
| No database yet, on your computer      | `npx prisma migrate deploy`: creates the file named in `.env`         |
| A local SQLite file with tournaments   | [SQLite: migrate a copy, then swap](#sqlite-migrate-a-copy-then-swap) |
| No database yet, on the host           | Steps 1 to 3 at the top: the first build creates the tables           |
| A PostgreSQL database with tournaments | [PostgreSQL: rehearse, then deploy](#postgresql-rehearse-then-deploy) |
| Something already went wrong           | [Recovery](#recovery). Until then start, delete and overwrite nothing |

**Never on a database you want to keep:**

- `prisma migrate reset` empties it.
- `npm run db:migrate` (`prisma migrate dev`) changes the file directly and may offer to reset it. It is for
  making new migrations, with a database you can lose. Answer such a question with no.
- `prisma db push` and `npm run db:seed` on the live site during an event. The seed replaces the six
  `demo-…` tournaments.

**There is no way back in the migrations themselves.** Prisma has none for these files, and an older version
of the code does not undo them. The way back is the backup, and it loses what was entered since. So:

### Before any migration

- [ ] Nobody needs the app for the next half hour.
- [ ] You know which database it is: the path of the file, or host and name as `migrate status` prints them.
- [ ] You read the new files in `prisma/migrations/` (for the host: `prisma/postgres/migrations/`). `DROP`,
      `RENAME`, a changed column type, `DELETE` or `UPDATE` can lose data or break the version still running.
- [ ] Everything that writes is stopped (SQLite), or the migration works with the running version (host).
- [ ] There is a new backup with date and time in its name. It overwrote nothing and was checked.
- [ ] Checksum (SQLite) and row counts are noted.
- [ ] There is room for three more copies of the database.
- [ ] You read [Recovery](#recovery) and know which part you would use.

### SQLite: migrate a copy, then swap

**Why not directly:** with SQLite, a migration that fails halfway keeps the first half. Tried: the first of
three statements stayed, the others were missing, and Prisma refused to go on. On a copy that costs nothing.

Use one PowerShell window in the project folder for all steps, because later ones use the names set in
step 1. Go on only when a step shows what is described. The file is `prisma/dev.db` here.

**1. Look.** Stop the app (`Ctrl+C` where `npm run dev` runs) and every other program that has the file open.

```powershell
$db = "prisma\dev.db"
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = "$HOME\podium-backups\dev-$stamp.db"
"Setting of this window, must be empty: [$env:DATABASE_URL]"
Select-String "^DATABASE_URL" .env | ForEach-Object Line
[IO.File]::Open((Resolve-Path $db), "Open", "Read", "None").Close()
node scripts/check-sqlite.mjs $db
```

`.env` must say `file:./dev.db` (paths start at the folder `prisma/`). A red error about "another process"
means that a program still has the file open. `check-sqlite` only reads; it must end with `OK`. Keep what it
prints: checksum and rows per table. If it names a `-journal` file, go to
[Recovery](#sqlite-after-a-crash-or-power-cut).

**2. Back up.**

```powershell
New-Item -ItemType Directory -Force "$HOME\podium-backups" | Out-Null
if (Test-Path $backup) { "STOP: $backup exists" } else { Copy-Item $db $backup }
(Get-Item $backup).IsReadOnly = $true
node scripts/check-sqlite.mjs $backup $db
(Get-FileHash $backup).Hash -eq (Get-FileHash $db).Hash
```

It must end with `OK: whole, and nothing of the earlier file is lost` and `True`. A backup on the same disk
does not survive that disk: copy it somewhere else too.

**3. Migrate a copy.** The file in use is not touched.

```powershell
$staged = "dev-staged-$stamp.db"
Copy-Item $backup "prisma\$staged"
(Get-Item "prisma\$staged").IsReadOnly = $false
$env:DATABASE_URL = "file:./$staged"
npx prisma migrate status
```

The line `Datasource "db"` must name `dev-staged-…`, and the list must hold only the migrations you expect.
This command changes nothing; its exit code is 1 while something is waiting.

```powershell
npx prisma migrate deploy
npx prisma migrate status
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
Remove-Item Env:DATABASE_URL
node scripts/check-sqlite.mjs "prisma\$staged" $backup
```

It must say `Database schema is up to date!`, `No difference detected.` and `OK: whole, and nothing of the
earlier file is lost`. That last check compares every row in every column the old file had. A migration that
changes or removes data on purpose is reported there: then look at each `PROBLEM` line and decide.

**If anything is different, stop.** Your database is unchanged. Keep the copy to look at, repair the
migration, and start again at step 1.

**4. Try the app on the copy.**

```powershell
$env:DATABASE_URL = "file:./$staged"
npm run dev
```

Open a few public pages at `http://localhost:3000`. Change nothing: this file replaces the real one. Stop
the app with `Ctrl+C`, then:

```powershell
Remove-Item Env:DATABASE_URL
node scripts/check-sqlite.mjs "prisma\$staged" $backup
(Get-FileHash $backup).Hash -eq (Get-FileHash $db).Hash
```

`OK` and `True`. `False` means that somebody changed the real database since step 2: start again at step 1,
or those changes are lost.

**5. Swap.** Two renames. The original stays, under another name.

```powershell
Rename-Item $db "dev-old-$stamp.db"
Rename-Item "prisma\$staged" "dev.db"
node scripts/check-sqlite.mjs $db $backup
npx prisma migrate status
```

On Windows a rename refuses to replace a file, and refuses while a program has the file open; then neither
happens. Between the two there is for a moment no `dev.db`. If it stops there, nothing is lost:
[Recovery](#sqlite-the-swap-was-interrupted).

**6. Afterwards.** Start the app and go through [After any migration](#after-any-migration). Keep
`dev-old-….db` and the backup until the app was used normally for some days.

### PostgreSQL: rehearse, then deploy

The build on the host runs `npm run build:prod`, and that runs `prisma migrate deploy` with
`prisma/postgres/schema.prisma`. So **a release migrates the live database**, without asking, while the
version before still serves visitors. Back up **before** you start it.

What differs from SQLite:

- **A file that fails leaves nothing of itself.** PostgreSQL runs a migration file sent by Prisma as one
  transaction. Tried with an error in the second statement and with a connection cut in the middle. This does
  not hold for a file with its own `BEGIN`/`COMMIT`, or `CREATE INDEX CONCURRENTLY`; none here has them.
- **Files before it stay.** With three new files and an error in the second, the first is applied.
- **After a failure every deploy stops** (`P3009`) until somebody decides. The version before stays online.
- **A migration waits, and makes others wait.** `ALTER TABLE` needs the table for itself, so a long
  transaction holds it up, and meanwhile others wait for it. Avoid the hours of an event.
- **`DIRECT_URL` alone decides what is migrated.** `DATABASE_URL` is used by the app. Two strings of two
  different databases therefore migrate one and use the other, and no command warns.

You need PostgreSQL 17 or 18 (both tried here; the guide has you create 18), a direct connection, and a
role that may create tables. Backup tools must not be older than the server.

**1. Note the counts.** Neon → **SQL Editor**, database of the live site:

```sql
SELECT 'Tournament' AS "table", count(*) FROM "Tournament"
UNION ALL SELECT 'Team', count(*) FROM "Team"
UNION ALL SELECT 'Stage', count(*) FROM "Stage"
UNION ALL SELECT 'Match', count(*) FROM "Match"
UNION ALL SELECT 'Venue', count(*) FROM "Venue"
UNION ALL SELECT 'Change', count(*) FROM "Change"
UNION ALL SELECT 'Helper', count(*) FROM "Helper"
UNION ALL SELECT 'SignUp', count(*) FROM "SignUp";
```

**2. Back up:** [A and B](#backups).

**3. Rehearse on a copy.** The Neon branch from step 2 would do, but it is your backup: create a **second**
branch, `rehearsal-…`, and copy its **direct** string. In a new PowerShell window:

```powershell
$env:DIRECT_URL = Read-Host "Paste the DIRECT string of the REHEARSAL branch"
$env:DATABASE_URL = $env:DIRECT_URL
npx prisma migrate status --schema prisma/postgres/schema.prisma
```

Compare the host in the line `Datasource "db"` with the live one: it must be **different**. Then:

```powershell
npm run db:pg:deploy
npx prisma migrate status --schema prisma/postgres/schema.prisma
npx prisma migrate diff --from-schema-datasource prisma/postgres/schema.prisma --to-schema-datamodel prisma/postgres/schema.prisma --exit-code
```

It must say `Database schema is up to date!` and `No difference detected.` Run the counts of step 1 on the
rehearsal branch: they must be the same. Close the window and delete the rehearsal branch.

**4. Can the running version live with the new structure?** Added tables, and added columns that are optional
or have a default: yes. Anything else: split it over two releases, or keep visitors out meanwhile with Vercel →
project → **Settings → General → Pause Project** (visitors get `503`; resuming takes a few minutes). Whether a
project builds while it is paused has not been tried.

**5. Deploy.** Start [the release](#a-release) and read the build log: `All migrations have been successfully applied`, then
the Next.js build. If the migration works and the build after it fails, the database is already new while the
old version runs on; that is why step 4 matters.

**6. Afterwards.** Counts again, then [After any migration](#after-any-migration). On the live site:
`npm run check:live -- https://your-app.vercel.app`.

### After any migration

- [ ] `migrate status` says `Database schema is up to date!`.
- [ ] Counts are as before, or higher where people went on working.
- [ ] SQLite: `check-sqlite` with the backup as second file says `OK`, **before** the app is used again. Later
      differences are normal: opening an admin link already writes a count to `RateLimit`.
- [ ] The dashboard, a league table, a bracket and a finished tournament look right.
- [ ] An admin link opens. In a tournament made for this, a result can be saved and appears on its public page.
- [ ] No errors in the terminal, or in Vercel → **Logs**.
- [ ] Backup and old file are still there, and you know until when you keep them.

### Recovery

First rule: **change nothing before there is a copy of what is left.** Second: restore next to the damaged
database, never over it. A restore loses everything entered since the backup.

#### SQLite: the migration failed

It failed on the copy, so nothing happened to `dev.db`. `P3018` names the statement; `P3009` says that an
earlier attempt is still marked as failed. Do not repair the copy: rename it to look at later, repair the
migration, and start again at step 1.

If somebody did run it on the only file: stop the app, [restore the backup](#sqlite-restore-a-backup). Without
a backup, copy the file first. Then find out which statements took effect, complete or undo the rest by hand
**on a copy**, and mark the migration there with `npx prisma migrate resolve --applied <name>` or
`--rolled-back <name>`. This last way was not rehearsed.

#### SQLite: the swap was interrupted

```powershell
Get-ChildItem prisma\dev*.db*, "$HOME\podium-backups" | Select-Object LastWriteTime, Length, FullName
```

| You see                                                | What to do                                                                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `dev.db` and `dev-staged-…`, no `dev-old-…`            | Nothing was swapped. Do step 5 again                                                                                   |
| `dev-old-…` and `dev-staged-…`, no `dev.db`            | Second rename of step 5, or back: `Rename-Item prisma\dev-old-<time>.db dev.db`                                        |
| The same, and a `dev.db` of **0 bytes**                | The app was started meanwhile and made an empty file. Stop it, `Rename-Item prisma\dev.db dev-empty.db`, then as above |
| `dev.db` and `dev-old-…`, no `dev-staged-…`            | The swap is done. Go on with the check in step 5                                                                       |
| `check-sqlite` says `malformed` about one of the files | A copy was cut short. Rename it, and copy again from the backup                                                        |

An empty list of tournaments after a swap is most likely that empty file, not lost data.

#### SQLite: after a crash or power cut

A file `dev.db-journal` next to the database is the undo list of a change that was not finished. **Never
delete it, and never copy or rename one without the other:** tried, and the database alone was unreadable.

1. Stop everything that uses the database. Copy both files together:

   ```powershell
   $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
   New-Item -ItemType Directory "$HOME\podium-backups\crash-$stamp" | Out-Null
   Copy-Item prisma\dev.db, prisma\dev.db-journal "$HOME\podium-backups\crash-$stamp"
   ```

2. Start the app and open the dashboard and a tournament. SQLite undoes the unfinished change by itself.
3. Stop the app and run `node scripts/check-sqlite.mjs prisma\dev.db`. `OK`: done. Otherwise restore.

#### SQLite: restore a backup

Stop the app. The backup is copied, checked and only then put in place; the damaged file is kept.

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = Read-Host "Full path of the backup"
$restored = "dev-restored-$stamp.db"
Copy-Item $backup "prisma\$restored"
(Get-Item "prisma\$restored").IsReadOnly = $false
node scripts/check-sqlite.mjs "prisma\$restored" $backup
$env:DATABASE_URL = "file:./$restored"
npx prisma migrate status
```

It must say `OK`. If migrations are waiting, the backup is older than the code: run `npx prisma migrate deploy`
now, on this copy, and check it again. Try the app on it as in step 4 above, stop it, then:

```powershell
Remove-Item Env:DATABASE_URL
if (Test-Path prisma\dev.db-journal) { Rename-Item prisma\dev.db-journal "dev-broken-$stamp.db-journal" }
if (Test-Path prisma\dev.db) { Rename-Item prisma\dev.db "dev-broken-$stamp.db" }
Rename-Item "prisma\$restored" "dev.db"
node scripts/check-sqlite.mjs prisma\dev.db
```

`dev-broken-…` is there to find out what happened, and may hold results entered after the backup.

#### PostgreSQL: the migration failed

The build stops, and visitors keep the version before. Nothing of the failed file is in the database, but
files before it are.

1. Take a [backup](#backups) of this state too.
2. See what is marked as failed. In a new window, with `DIRECT_URL` and `DATABASE_URL` set to the live
   **direct** string as in step 3 above:

   ```powershell
   npx prisma migrate status --schema prisma/postgres/schema.prisma
   ```

3. Find the cause in the build log (`P3018` shows statement and reason). Repair the file and rehearse it on a
   new branch. Only a file that was never applied anywhere may be edited; otherwise write a new one.
4. Allow it to run again. This changes only Prisma's list, and is only right because PostgreSQL undid the
   file. If the file has its own `COMMIT` or `CONCURRENTLY`, look first which parts exist:

   ```powershell
   npx prisma migrate resolve --rolled-back <name of the migration> --schema prisma/postgres/schema.prisma
   ```

5. Push the repaired version.

**Interrupted** (connection lost, build cancelled) is different: **the database may have finished the file all the same**, while
Prisma lists it as failed (`P3009`). Tried: the new column was missing right after the cut, and there some seconds later.
Wait a minute, then look in Neon → **Tables** for what the file adds.

- **All of it is there:** `resolve --applied <name>` instead of `--rolled-back`, then Redeploy. With `--rolled-back` the next
  build would stop at "already exists".
- **Nothing of it is there:** steps 4 and 5.

`P1002` (timed out waiting for a lock): two migrations at once, or `DIRECT_URL` has the `-pooler` address.
Check it, wait a minute, then Redeploy.

#### PostgreSQL: restore a backup

- **The last 6 hours, or up to 1 GB of changes:** Neon → main branch → **Backup & Restore → Restore from
  history** → a time just before the damage. It rewinds **all** tournaments and interrupts connections for some
  seconds; the connection strings stay. Neon keeps the state before it as a branch `…_old_…`: do not delete it
  until you are sure. It counts towards the 10 branches.
- **From your own branch:** point Vercel's two variables at that branch and redeploy, or restore the main
  branch from it. Neon warns that the main branch then becomes a child of the other one.
- **From a file:** into a **new, empty** database, for example a new Neon project. Never into the damaged one;
  `pg_restore` stops there, because the tables exist. In a new window:

  ```powershell
  $env:RESTORE_URL = Read-Host "Paste the DIRECT string of the NEW, EMPTY database"
  ```

  ```powershell
  $dump = Read-Host "Full path of the .dump file"
  $pg = "C:\Program Files\PostgreSQL\18\bin"
  & "$pg\pg_restore.exe" --no-owner --exit-on-error --single-transaction --dbname="$env:RESTORE_URL" $dump
  "exit code $LASTEXITCODE (0 is good)"
  ```

  Compare the counts, then give Vercel **both** strings of the new database, pooled and direct, and redeploy.
  The build applies any missing migration. Keep the damaged database until you know what happened.

### What was tried, and what was not

On 2026-12-24, on Windows 11 with NTFS, Node 24.19 and Prisma 6.19.3, on throwaway copies of a database with
13 tournaments and 224 matches. Results: [TEST_REPORT.md](TEST_REPORT.md).

- **Tried:** every step for SQLite, including a failed migration, an interrupted swap, a copy cut short, a
  program killed while writing, and the app on a restored file. On PostgreSQL 17 on this computer: backup,
  restore, migration of a filled copy, a failed and a cut-off migration, `resolve --rolled-back`.
- **On 2026-12-30, on PostgreSQL 18.6 on this computer, as a first deployment:** `build:prod` into an empty database; a
  whole tournament with groups and knockout; connections cut; the database stopped, and missing at the start; a failed and an
  interrupted migration on a site in use; backup, restore, and the site moved to the restored database.
- **Read in the official documentation, not tried:** everything about Neon and Vercel
  ([sources](#sources)).
- **Not tried:** a power cut during a rename (no promise is made that the swap is atomic); network drives,
  OneDrive folders, macOS and Linux. There `mv` replaces files without asking and also works while the app
  runs: use `mv -n` and make sure yourself that the app is stopped.

### Databases from before 24 December 2026

The migration `rate_limit_and_revision` adds a column with a default and a new table. It changes no existing
row, and the version before works with it. A local database needs it once, or the app cannot read tournaments:
[SQLite: migrate a copy, then swap](#sqlite-migrate-a-copy-then-swap).

Whoever changes tournaments directly in the database must also raise `revision` of that tournament;
otherwise servers keep showing the view from before.

## Lost or leaked admin link

Only a fingerprint of each admin link is stored, so nobody can look up a lost one. If somebody still has it,
**Replace admin link…** on the admin page is the way. Otherwise whoever runs the site can make a new one. The old
one stops at once; helpers keep theirs.

1. **Make sure who is asking.** Whoever gets the new link owns the tournament, and the public page shows everybody its name and
   teams, so knowing those proves nothing. Call the organizer on a number you had before. If you have none, ask for
   something only they can know, such as a helper's name or the backup file. In doubt, refuse.
2. Look at the tournament. `prod.env` is a private file outside the project with `DATABASE_URL`; on a computer that used SQLite,
   `npm run db:pg:generate` comes first, and `npx prisma generate` afterwards.

   ```powershell
   node --env-file=C:\private\prod.env scripts/new-admin-link.mjs https://your-site/t/the-address
   ```

3. The same command with `--replace` at the end prints the new link once. Send it over the way you checked in step 1.

## Reference

### Environment variables

| Variable                            | Required               | Notes                                                                                                                                                    |
| ----------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                      | yes                    | Neon pooled string plus `&pgbouncer=true&connect_timeout=15&max_idle_connection_lifetime=60`                                                             |
| `DIRECT_URL`                        | yes                    | Neon direct string, used for migrations                                                                                                                  |
| `NEXT_PUBLIC_SITE_URL`              | recommended            | Full `https://` address; used for link previews                                                                                                          |
| `REDIS_URL`                         | no                     | Skip for the trial. Instant cross-instance updates, `rediss://...`                                                                                       |
| `RATE_LIMIT_CREATE_PER_HOUR`        | no                     | Default `10` new tournaments per network address                                                                                                         |
| `RATE_LIMIT_WRITES_PER_MINUTE`      | no                     | Default `120` changes per tournament, and as many wrong codes per network address                                                                        |
| `RATE_LIMIT_READS_PER_MINUTE`       | no                     | Default `3000` API reads per network address and server                                                                                                  |
| `RATE_LIMIT_SIGN_UPS_PER_HOUR`      | no                     | Default `30` teams that sign up on public pages per network address                                                                                      |
| `CREATE_CODE`                       | for a trial            | With it, only people who know this code can create or restore tournaments. At least 8 characters. For a trial with invited clubs                         |
| `OPERATOR_NAME`, `OPERATOR_CONTACT` | before strangers visit | Shown on the privacy page: who runs the site, and an email or `https://` address. Read during the build, so redeploy after a change                      |
| `TRUSTED_PROXIES`                   | no on Vercel           | How many proxies of your own add to `X-Forwarded-For`. Vercel counts as `1` by itself. Elsewhere the default is `0`: all visitors share one larger limit |

`vercel.json` runs `npm run build:prod`: generate the PostgreSQL client, apply pending migrations
over `DIRECT_URL`, then `next build`. What that means for a site with data: [Migrations](#migrations).

**Connections.** The app sets no pool size of its own, so every server opens up to Prisma's default number;
on a host with many servers the pooled string keeps that within the limit of the database. A change to a
tournament is one transaction, and its only setting is `SET LOCAL`, which ends with it: Neon's documentation
allows both on a pooled connection. Not tried on Neon itself. `pgbouncer=true` turns off prepared statements.
It is the careful choice; Prisma now advises against it from PgBouncer 1.21, and Neon names 1.22, so it can be
left out once the site is known to work without.

**A sleeping database.** Neon goes to sleep after 5 minutes without use and
[cuts all connections](https://neon.com/docs/connect/connection-errors). A visitor who gets such a dead connection sees one error.
Prisma throws away connections that rested for 5 minutes, which is only just enough; `max_idle_connection_lifetime=60` does so after
one. Tried here with 12 connections cut at once: none of the next 12 requests failed when they had rested longer than that, all 12
when they had not. So an error can still happen when Neon restarts in the middle of use; trying again helps.

### Two schemas

Prisma cannot pick its database provider from an environment variable, so:

- `prisma/schema.prisma` is the source of truth (SQLite, local development and tests);
- `prisma/postgres/schema.prisma` is generated from it by `npm run db:pg:schema`;
- PostgreSQL migrations live in `prisma/postgres/migrations/`.

After changing the schema:

1. `npm run db:migrate` (creates the SQLite migration). Not with a database you want to keep: set
   `$env:DATABASE_URL = "file:./scratch.db"` in that window first,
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

### Sources

Read on 2026-12-24 and 25. Nothing was tried on a live account.

| About                                               | Page                                                                                                                                                                          |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `migrate dev`, `deploy`, `reset`, lock of 10 s      | [Prisma: development and production](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/development-and-production) (page for version 7)                              |
| Failed migrations, `resolve`                        | [Prisma: patching and hotfixing](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/patching-and-hotfixing) (page for version 7)                                      |
| `pgbouncer=true`                                    | [Prisma 6: PgBouncer](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections/pgbouncer)                                                |
| Pooled and direct connections                       | [Neon: connection pooling](https://neon.com/docs/connect/connection-pooling)                                                                                                  |
| Branches, history of 6 hours or 1 GB                | [Neon: plans](https://neon.com/docs/introduction/plans)                                                                                                                       |
| Restore from history                                | [Neon: instant restore](https://neon.com/docs/postgres/backup-restore/branch-restore)                                                                                         |
| Logs kept for one hour                              | [Vercel: runtime logs](https://vercel.com/docs/runtime-logs)                                                                                                                  |
| Protected branches on the free plan                 | [GitHub: protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) |
| Scheduled workflows and their end after 60 days     | [GitHub: events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)                                     |
| Going back, variables, one version on the free plan | [Vercel: instant rollback](https://vercel.com/docs/instant-rollback)                                                                                                          |
| Pausing (the page names no plan for it)             | [Vercel: managing projects](https://vercel.com/docs/projects/managing-projects)                                                                                               |
| `X-Forwarded-For` is replaced                       | [Vercel: request headers](https://vercel.com/docs/headers/request-headers)                                                                                                    |
| Versions, use while the site runs                   | [PostgreSQL: pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html)                                                                                                |
| Copying a file, journal files                       | [SQLite: how to corrupt a database](https://www.sqlite.org/howtocorrupt.html)                                                                                                 |
