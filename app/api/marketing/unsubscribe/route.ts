import { NextResponse, type NextRequest } from "next/server";

import { unsubscribeWithToken } from "@/features/email-marketing/actions";
import { isLocale } from "@/lib/i18n";

// RFC 8058 one-click unsubscribe: mail providers POST here from their own "Unsubscribe" button.
export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  try {
    const ok = await unsubscribeWithToken(token);
    return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

// A person opening the link gets the confirmation page instead.
export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const requested = request.nextUrl.searchParams.get("locale") ?? "";
  const locale = isLocale(requested) ? requested : "en";
  return NextResponse.redirect(new URL(`/${locale}/unsubscribe?token=${encodeURIComponent(token)}`, request.url));
}
