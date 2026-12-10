import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIpKey } from "@/lib/billing/security";
import { safeRelativeRedirect } from "@/lib/security/sanitize";

export async function GET(request: Request) {
  const rate = checkRateLimit(`auth-callback:${getClientIpKey(request)}`, 20, 60_000);
  const requestUrl = new URL(request.url);
  if (!rate.allowed) {
    const throttled = new URL("/login", requestUrl.origin);
    throttled.searchParams.set("error", "auth_callback");
    return NextResponse.redirect(throttled);
  }

  const code = requestUrl.searchParams.get("code");
  const safePath = safeRelativeRedirect(requestUrl.searchParams.get("next"), "/");
  const safeDestination = new URL(safePath, requestUrl.origin);

  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(safeDestination);
    } catch {
      // Missing project configuration and invalid/expired codes return to sign-in.
    }
  }

  const login = new URL("/login", requestUrl.origin);
  login.searchParams.set("error", "auth_callback");
  return NextResponse.redirect(login);
}
