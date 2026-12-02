import { NextResponse, type NextRequest } from "next/server";

import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ locale: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const localeParam = (await context.params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const requestedNext = request.nextUrl.searchParams.get("next");
  const nextPath =
    requestedNext &&
    requestedNext.startsWith("/") &&
    (requestedNext.startsWith(`/${locale}/`) || requestedNext === buildLocalePath(locale, "/dashboard"))
      ? requestedNext
      : buildLocalePath(locale, "/dashboard");
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(new URL(buildLocalePath(locale, "/login"), request.url));
    }
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
