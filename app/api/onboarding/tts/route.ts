import { NextResponse } from "next/server";
import { POST as synthesize } from "../../tts/route";
import { isOnboardingAudioTarget } from "@/lib/onboarding/personalized/firstLesson/audioTargets";

/** Visitors can hear authored onboarding content without an account or purchase. */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({error:"JSON required"}, {status:415});
  }
  try {
    const body = await request.json();
    if (!body || typeof body.text !== "string" || body.text.length > 600 || !isOnboardingAudioTarget(body.text)) {
      return NextResponse.json({error:"Invalid onboarding audio target"}, {status:400});
    }
    return synthesize(new Request(request.url, {
      method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({text:body.text, rate:body.rate}),
    }));
  } catch {
    return NextResponse.json({error:"Invalid request"}, {status:400});
  }
}
