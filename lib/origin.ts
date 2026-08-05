/**
 * Rejects cross-origin state changes.
 *
 * SlotFlow has no cookies, so nothing can be stolen by CSRF in the classic
 * sense. It still matters: without this, any page on the internet could
 * script a request that cancels every booking in the demo. A mutating
 * endpoint that accepts calls from anywhere is a defect regardless of what
 * there is to steal.
 *
 * Same-origin browser requests always carry Origin on a POST. A request
 * with no Origin at all is a non-browser caller (curl, an n8n HTTP node),
 * which is allowed on purpose so the API stays scriptable.
 */
export function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const host = request.headers.get("host");
  if (!host) return false;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
