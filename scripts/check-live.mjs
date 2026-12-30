// `npm run check:live -- https://your-site`: is a deployed Podium working? It creates and changes
// nothing. A site that is open to everybody on purpose fails the line about the invite code.
const base = process.argv[2]?.replace(/\/+$/, "");
if (!base || !URL.canParse(base)) {
  console.error("Usage: npm run check:live -- https://your-site");
  process.exit(1);
}

// While Vercel keeps everybody else out, this secret opens the site for the checks. Redirects are
// not followed: a login wall is one, and the secret must not travel to another address.
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
// Pasted wrongly: some of these cannot be sent, and the error about it would print the value.
if (secret && /[^\x21-\x7e]|["'`]/.test(secret)) {
  console.error(
    "The bypass secret holds a quotation mark, a space or an unusual letter: paste it again",
  );
  process.exit(1);
}
const pass = secret ? { "x-vercel-protection-bypass": secret } : {};
const get = (path, headers = pass) =>
  fetch(base + path, { headers, redirect: "manual", signal: AbortSignal.timeout(30_000) });

const checks = {
  "Address uses https": async () => base.startsWith("https://"),
  ...(secret && {
    "Strangers are kept out": async () =>
      !(await get("/", {})).ok && !(await get("/api/health", {})).ok,
  }),
  [secret ? "Home page opens for you" : "Home page opens to the public"]: async () => {
    const page = await get("/");
    return page.ok && (await page.text()).includes("Podium");
  },
  "Competitions page opens": async () => (await get("/competitions")).ok,
  "Create page opens and refuses frames": async () => {
    const page = await get("/new");
    const policy = page.headers.get("content-security-policy") ?? "";
    return page.ok && policy.includes("frame-ancestors 'none'");
  },
  "Creating a tournament needs the invite code": async () => {
    // Without a code this is refused before it is read; were it read, an empty one is no tournament.
    const answer = await fetch(`${base}/api/tournaments`, {
      method: "POST",
      headers: { ...pass, "content-type": "application/json" },
      body: "{}",
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    return answer.status === 403 && (await answer.json()).error?.code === "INVITE_REQUIRED";
  },
  "Database answers": async () => {
    // Only a working database can say that this tournament does not exist; otherwise it is a 500.
    const answer = await get("/api/t/check-live-no-such-tournament");
    return answer.status === 404 && (await answer.json()).error?.code === "NOT_FOUND";
  },
  "Database has the newest tables": async () => (await get("/api/health")).ok,
  "Link preview picture is drawn": async () => {
    const picture = await get("/t/check-live-no-such-tournament/opengraph-image");
    return picture.ok && picture.headers.get("content-type") === "image/png";
  },
  "Link previews use the public address": async () =>
    !(await (await get("/")).text()).includes("http://localhost"),
};

let failed = 0;
for (const [name, check] of Object.entries(checks)) {
  let problem = "";
  try {
    if (!(await check())) problem = " (unexpected answer)";
  } catch (error) {
    problem = ` (${error.cause?.code ?? error.message})`;
  }
  if (problem) failed += 1;
  console.log(`${problem ? "FAIL" : "ok  "}  ${name}${problem}`);
}
process.exitCode = failed ? 1 : 0;
