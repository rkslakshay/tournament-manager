# Needs you

Everything left needs your own accounts. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) in order;
it has every click and command.

1. Merge the pull request once its checks are green, then wait for the green tick on `main` (step 1).
2. Create a free Neon database in Singapore (step 2).
3. Import the repository into Vercel with two secrets, Production only (step 3).
4. Set the site address, `OPERATOR_NAME`, `OPERATOR_CONTACT` and, for a trial, `CREATE_CODE`, then redeploy (step 4 and
   [settings](docs/DEPLOYMENT.md#environment-variables)).
5. Load the demos (step 5, optional) and check the live site with `npm run check:live` (step 6).
6. Run [REAL_TOURNAMENT_TEST.md](REAL_TOURNAMENT_TEST.md) before any real event.
7. Replace "not deployed yet" in `README.md` with your address.

Never paste a connection string or an admin link into a chat. Skip Redis for the trial: the site
works without it, with updates up to about 30 seconds late.
