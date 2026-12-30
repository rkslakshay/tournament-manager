import { isIP } from "node:net";

/** Everybody whose address is not known for certain is counted together under this name. */
export const UNKNOWN_CLIENT = "unknown";

/**
 * How many proxies in front of the app can be trusted to add the address they were called from to
 * `X-Forwarded-For`. Vercel replaces whatever the client sent, so there it is one. Anywhere else the
 * header may come from the client itself and is ignored until `TRUSTED_PROXIES` says otherwise.
 */
function trustedProxies(): number {
  const value = Number(process.env.TRUSTED_PROXIES || (process.env.VERCEL ? 1 : 0));
  return Number.isInteger(value) && value > 0 ? value : 0;
}

/**
 * The network address a request came from, or `UNKNOWN_CLIENT`. Each trusted proxy adds one entry
 * at the end, so with one proxy the last entry is certain and everything before it is only claimed.
 *
 * @example
 * // TRUSTED_PROXIES=1, and the client tried to pass for 1.1.1.1
 * clientAddress(request); // "9.9.9.9" from "1.1.1.1, 9.9.9.9"
 */
export function clientAddress(request: Request): string {
  const proxies = trustedProxies();
  if (proxies === 0) return UNKNOWN_CLIENT;
  const entries = request.headers.get("x-forwarded-for")?.split(",") ?? [];
  return networkOf(entries.at(-proxies)?.trim() ?? "");
}

/** One customer usually has a whole IPv6 /64, so that counts as one address. */
function networkOf(address: string): string {
  const version = isIP(address);
  if (version === 4) return address;
  if (version !== 6 || address.includes("%")) return UNKNOWN_CLIENT;
  const short = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const [head = "", tail] = short.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  // An IPv4 address written as IPv6 (::ffff:1.2.3.4).
  if (groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    return groups
      .slice(6)
      .flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255])
      .join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}
