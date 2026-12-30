# Needs you

Everything left needs your own accounts. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) in order;
it has every click and command.

What is decided, tested and still open: [docs/RELEASE.md](docs/RELEASE.md).

1. Merge the [pull request](https://github.com/rkslakshay/tournament-manager/pull/2) once its checks are green, then wait for the green tick on `main` (step 1).
2. Create a free Neon database in Singapore (step 2).
3. Import the repository into Vercel with five settings, Production only: two connection strings, the invite code, your name and
   your contact (step 3). Set them **before** the first deployment.
4. Set the site address, then redeploy (step 4).
5. Load the demos (step 5, optional) and check the live site with `npm run check:live` (step 6).
6. Run [REAL_TOURNAMENT_TEST.md](REAL_TOURNAMENT_TEST.md) before any real event.
7. Invite the first club: [docs/PILOT.md](docs/PILOT.md).
8. Replace "not deployed yet" in `README.md` with your address.

Never paste a connection string or an admin link into a chat. Skip Redis for the trial: the site
works without it, with updates up to about 30 seconds late.
