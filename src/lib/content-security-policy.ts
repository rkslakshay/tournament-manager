/** SHA-256 of `THEME_SCRIPT`, the one inline script of our own. A test fails when it is out of date. */
export const THEME_SCRIPT_HASH = "sha256-P5624hfIIzoYI+aWRKG2XlIGCnsZyxtBrgd+ihRSL3Y=";

/**
 * What a page may load and do. With a nonce, only scripts from this site and those that Next.js marks
 * with it run, so text that ends up as HTML by mistake cannot start one. Pages made at build time
 * cannot have a nonce, and Next.js puts scripts of its own in them that differ in every build.
 */
export function contentSecurityPolicy({
  nonce,
  framable = false,
}: { nonce?: string; framable?: boolean } = {}): string {
  const inline = nonce ? `'nonce-${nonce}' '${THEME_SCRIPT_HASH}'` : "'unsafe-inline'";
  return [
    "default-src 'self'",
    `script-src 'self' ${inline}`,
    // `style` attributes hold sizes and positions. <style> elements are refused where browsers can
    // tell the two apart.
    "style-src 'self' 'unsafe-inline'",
    "style-src-elem 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    ...(framable ? [] : ["frame-ancestors 'none'"]),
  ].join("; ");
}
