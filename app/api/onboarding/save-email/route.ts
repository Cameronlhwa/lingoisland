import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isSameOriginMutation } from "@/lib/security/sameOrigin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CAPTURE_BUCKET = "onboarding-email-captures";
const SAVE_ERROR = "We couldn’t save your email. Please try again.";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (Number(request.headers.get("content-length")) > 4096) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  const raw = await request.text();
  if (raw.length > 4096) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  let body: { email?: unknown; topic?: unknown } | null;
  try { body = JSON.parse(raw); }
  catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  const topic = typeof body?.topic === "string" ? body.topic.trim().slice(0, 200) : null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: SAVE_ERROR }, { status: 503 });

  try {
    // One deadline covers the table attempt and the complete storage fallback.
    const signal = AbortSignal.timeout(12000);
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal }) },
    });
    const capture = { email, topic, captured_at: new Date().toISOString() };
    const { error } = await supabase.from("onboarding_email_captures").insert(capture);
    // An existing primary-key email has already been retained; repeat submissions are safe.
    if (!error || error.code === "23505") return NextResponse.json({ ok: true });
    if (error.code !== "PGRST205" && error.code !== "42P01") throw new Error("Email table insert failed");

    // Some environments do not yet have the capture-table migration. Retain the
    // email in private Supabase Storage instead of claiming a failed insert worked.
    let bucket = await supabase.storage.getBucket(CAPTURE_BUCKET);
    if (bucket.error) {
      const created = await supabase.storage.createBucket(CAPTURE_BUCKET, { public: false });
      if (created.error && !/already exists|duplicate/i.test(created.error.message)) throw new Error("Capture bucket creation failed");
      bucket = await supabase.storage.getBucket(CAPTURE_BUCKET);
    }
    if (bucket.error || !bucket.data || bucket.data.public !== false) throw new Error("Private capture bucket unavailable");
    // Keep email addresses out of object URLs and make retries overwrite one record.
    const path = `${createHash("sha256").update(email).digest("hex")}.json`;
    const saved = await supabase.storage.from(CAPTURE_BUCKET).upload(path, JSON.stringify(capture), {
      contentType: "application/json", upsert: true, cacheControl: "0",
    });
    if (saved.error) throw new Error("Email capture upload failed");
    return NextResponse.json({ ok: true });
  } catch {
    console.error("[save-email] Email capture could not be persisted");
    return NextResponse.json({ error: SAVE_ERROR }, { status: 503 });
  }
}
