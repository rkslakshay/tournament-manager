# The first private deployment, in one session

Allow about 90 minutes. This page has the order and the decisions; the clicks and commands are in [DEPLOYMENT.md](DEPLOYMENT.md).
Written on 2026-12-30. **Nothing below was tried on a real Vercel or Neon account.** What was tried here: [TEST_REPORT.md](TEST_REPORT.md).

**The idea:** connect the website **without any secret**, prove that merges do not go live, lock the whole site, and only then give it a
database. Until the last part nobody but you can open it, so no mistake on the way is public.

## Rules for the whole session

- **Never in a chat, a screenshot or a commit:** connection strings, passwords, the invite code, the bypass secret, admin links, `.dump` files.
  Say "step 7 failed with P1001", not the string.
- **Type secrets into your own PowerShell window** (Start menu), not into the Terminal panel of the Claude app: Claude can read that panel.
- **No card, no trial, no "Upgrade".** If a page insists, stop there. New Vercel users
  [met such a page](https://community.vercel.com/t/unable-to-use-free-hobby-plan-please-help/42201) in May 2026.
- **Claude may only do what you allowed for this step.** Needing your yes each time: a merge into `main`, a release, opening the site to the public,
  any change to a database that holds data, inviting somebody. Creating accounts, accepting terms and entering secrets only you do.

## Before you start

| Decide                                                              | Why                                                                                                                                                  |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name and email address for the privacy page                         | Everybody can read them once the site is open. A separate free mailbox is fine, if you read it                                                       |
| That nobody earns money: no entry fees, no sponsors, no gifts       | Vercel's free plan is for ["personal or non-commercial use"](https://vercel.com/legal/terms). Cost sharing and donations are not answered officially |
| An invite code of 12 characters or more, kept in a password manager | Whoever has it can create tournaments                                                                                                                |

## Part A: connect, with nothing to lose

| #   | You                                                                                                                                                                                  | Claude can                                                               | Done when                                                                                                                                        | If not                                                                                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Create the [Vercel account](DEPLOYMENT.md#step-3-create-the-website-vercel) (Hobby) and accept its terms. **Settings → Data Preferences:** decline AI training                       | Explain a page you describe                                              | The dashboard says Hobby, no card was asked for                                                                                                  | Card demanded: stop                                                                                                                                                                                                                                                                                                     |
| 2   | Import `tournament-manager`, **leave Environment Variables empty**, click **Deploy**                                                                                                 | –                                                                        | The build **fails** with `Environment variable not found: DIRECT_URL`, or no build starts. Both are right: the project exists, nothing is online | It succeeds: a setting was filled in. Delete the project, import again                                                                                                                                                                                                                                                  |
| 3   | **Settings → Deployment Protection → Vercel Authentication:** on, for **All Deployments**, Save. [Free on every plan](https://vercel.com/docs/deployment-protection#all-deployments) | –                                                                        | It still says All Deployments after you reload the page                                                                                          | "All Deployments" is not offered: stop, the site would be public                                                                                                                                                                                                                                                        |
| 4   | **Test the gate.** Note how many entries **Deployments** has. Allow one ordinary merge into `main`. Look again after 5 minutes                                                       | Prepare a pull request, merge it on your yes, look at GitHub for a build | **No new entry**                                                                                                                                 | Only an entry marked Skipped or Canceled: nothing was built; decide before you go on. Any other new entry: the gate does not work. It failed for want of settings, so nothing happened. **Do not go on to part B.** Disconnect the repository under **Settings → Git**; how to release then has to be decided and tried |

## Part B: database and first release

| #   | You                                                                                                                                                                                                                                                | Claude can                                       | Done when                                                                                                   | If not                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5   | Create the [Neon account and project](DEPLOYMENT.md#step-2-create-the-database-neon): Free, **Singapore**, PostgreSQL 18                                                                                                                           | –                                                | The project shows Singapore                                                                                 | Wrong region: delete it and make a new one. It is empty                                                                                                                                  |
| 6   | Vercel → **Environment Variables**, all six, **Production only**, type Secret: `DATABASE_URL`, `DIRECT_URL`, `CREATE_CODE`, `OPERATOR_NAME`, `OPERATOR_CONTACT`, `NEXT_PUBLIC_SITE_URL` ([values](DEPLOYMENT.md#step-3-create-the-website-vercel)) | Check the names you read out, never the values   | Six names, each for Production only                                                                         | A value reached a chat or a screenshot: new password in Neon, or a new code                                                                                                              |
| 7   | **First release:** newest green commit of `main` → [Create Deployment](DEPLOYMENT.md#a-release). It creates the tables itself                                                                                                                      | Name the commit and see that its tests are green | The build log says `All migrations have been successfully applied`, the entry says **Production** and Ready | [Table of messages](DEPLOYMENT.md#if-something-goes-wrong), repair, Redeploy. Migration stopped half-way: the database is still empty, so delete the Neon project and repeat from step 5 |

## Part C: check it while it is locked

| #   | You                                                                                                                                                               | Claude can                            | Done when                                                                                                                  | If not                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 8   | Open the address in a private window, not signed in to Vercel                                                                                                     | Open the same address and see it shut | A login page of Vercel, nothing of Podium. The address starts with `https://`                                              | Podium shows: step 3 again, at once                                                                          |
| 9   | **Settings → Deployment Protection → Protection Bypass for Automation:** create a secret. Then the [commands below](#checklive-on-a-locked-site)                  | Explain a line that failed            | Every line `ok`, among them **Strangers are kept out**, **needs the invite code**, **Database has the newest tables**      | [What each line means](DEPLOYMENT.md#step-6-check-the-live-site)                                             |
| 10  | [The check by hand](#the-check-by-hand)                                                                                                                           | Note results, look for causes         | Every box ticked                                                                                                           | A saved result is lost, or somebody gets in without a link: **stop the pilot**. Anything else: write it down |
| 11  | [Back up](DEPLOYMENT.md#backups): a file (B), and a copy on another drive                                                                                         | –                                     | Exit code 0, 10 tables                                                                                                     | `server version mismatch`: PostgreSQL is newer than your tools                                               |
| 12  | **Restore it** [into a second, empty Neon project](DEPLOYMENT.md#postgresql-restore-a-backup) named `podium-restore-test`. Never into the live one                | –                                     | Exit code 0, and the [counts](DEPLOYMENT.md#postgresql-rehearse-then-deploy) of both are equal. Then delete the second one | A backup that cannot be restored is none: no event before this works                                         |
| 13  | Try the way back: a second release (or **Redeploy**), then [Instant Rollback](DEPLOYMENT.md#going-back-to-an-earlier-version), then forward again with **Manage** | –                                     | The site works after each, and a tournament made in between **is still there**                                             | –                                                                                                            |

**A rollback changes the code only.** Tables, migrations and results stay as they are. Data comes back only from a backup.

## Part D: open it, for a rehearsal with people

Everybody with the address can open the site after this. Do it on another day than parts A to C, when `check:live` was `ok` again. Then rehearse with
friends ([REAL_TOURNAMENT_TEST.md](../REAL_TOURNAMENT_TEST.md)). A club comes only after [gate 2](RELEASE.md#gate-2-invite-the-first-club).

| #   | You                                                                                                                                                                                                         | Done when                                                                         | If not                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 14  | **Deployment Protection:** from All Deployments to **Standard Protection**. Delete the bypass secret                                                                                                        | A phone without Wi-Fi opens the site                                              | Back to All Deployments: that shuts it                  |
| 15  | `npm run check:live -- https://…` in a **new** window, without the secret                                                                                                                                   | Every line `ok`, among them **opens to the public** and **needs the invite code** | The invite code fails: lock the site again, then repair |
| 16  | What only an open site can show: the preview in WhatsApp; a second person on mobile data sees a result within 30 seconds; [free protection](DEPLOYMENT.md#step-7-free-protection-against-misuse-10-minutes) | All three work                                                                    | –                                                       |

## Details

### `check:live` on a locked site

In your own PowerShell window, in the project folder:

```powershell
$env:VERCEL_AUTOMATION_BYPASS_SECRET = Read-Host "Paste the bypass secret"
```

```powershell
npm run check:live -- https://your-app.vercel.app
```

The secret is sent to that address only and is never printed. Close the window afterwards.

### The check by hand

On the real address, with an iPhone (Safari) and an Android phone (Chrome). While the site is locked, sign in to Vercel once on each phone. Use
made-up names. [REAL_TOURNAMENT_TEST.md](../REAL_TOURNAMENT_TEST.md) is the long version, for the rehearsal with people.

- [ ] Creating a tournament with a wrong invite code is refused, with the right one it works. Save the admin link.
- [ ] Open the sign-up, enter two teams from the iPhone, accept one and decline the other. Only the accepted one is public.
- [ ] Groups and knockout with 8 teams: enter all results. The tables are right, the knockout fills by itself, a champion is shown.
- [ ] A **scorekeeper** link on the Android phone: enters a result, cannot change teams. Stop the link: the phone is out at once.
- [ ] A **co-organizer** link: can change teams, cannot remove the tournament or replace the admin link.
- [ ] The admin page without a link, in a private window: "Admin link needed".
- [ ] [A lost admin link](DEPLOYMENT.md#lost-or-leaked-admin-link): make a new one. The old one is refused, the helper still works.
- [ ] Download the **Backup** and the tables (CSV). Restore the backup as a new tournament: same results.
- [ ] **Remove tournament** on the copy: its address says "Not found", the original is unchanged.
- [ ] Privacy page: your name and address are right.
- [ ] **The database asleep:** leave everything closed for 10 minutes, then open a tournament. It opens; note how long it takes.
- [ ] **The database restarted:** Neon → your branch → **Postgres database → Computes** → menu of the compute → **Restart compute**. One error is normal, then it works again without your help.
- [ ] Lock a phone for 2 minutes and unlock it: the page catches up.
- [ ] On the computer, press F12 → **Console** on the home, public and admin pages: no red line.
- [ ] Vercel → **Logs**: no `config_problem` and no `request_failed` you cannot explain; no invite code, admin link or team name.

### What starts a deployment

| Event                               | With the gate, as Vercel's pages say it                             | If the gate should fail                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Push to a branch, or a pull request | Nothing                                                             | A preview build that fails: it has no settings, because they are for Production only                                    |
| **Merge or push to `main`**         | Nothing                                                             | **The live database is migrated and the new version goes online.** So each merge needs your yes until step 4 has passed |
| **Create Deployment**, Redeploy     | A release, started by you                                           | The same                                                                                                                |
| Import of the repository (step 2)   | Not documented                                                      | A build that fails: no settings yet                                                                                     |
| A Deploy Hook                       | None exists. Do not make one: whoever has its address could release | –                                                                                                                       |

Sources: [Git settings](https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled),
[Create Deployment](https://vercel.com/docs/git#creating-a-deployment-from-a-git-reference). The gate works only on branches that hold `vercel.json` with that line, as
[one user found](https://github.com/vercel/vercel/issues/11176); that report of a setting ignored is still open. Hence step 4.

## After this page

One club, one event, no money: [PILOT.md](PILOT.md). Shutting everything at any time: All Deployments again (step 3), or
**Settings → General → Pause Project**.
