// The isolated visual preview uses a placeholder auth endpoint. Only enable
// uploads when the developer explicitly selects a local Supabase instance.
export function reviewScoringEnabled(
  enabled = process.env.NEXT_PUBLIC_LOCAL_REVIEW_SCORING,
  endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL,
) {
  if (enabled !== "1" || !endpoint) return false;
  try {
    const url = new URL(endpoint);
    return ["http:", "https:"].includes(url.protocol)
      && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      && url.pathname === "/";
  } catch {
    return false;
  }
}
