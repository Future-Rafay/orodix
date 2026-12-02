import { NextResponse, type NextRequest } from "next/server";

import {
  buildLocalePath,
  extractLocaleFromPathname,
  getPathnameWithoutLocale,
  isAuthPath,
  isOnboardingPath,
  isProtectedPath,
  resolveLocaleFromPathname,
} from "@/lib/auth/paths";
import { loadAuthStateFromSupabase } from "@/lib/auth/session";
import { createSupabaseMiddlewareClient } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const locale = extractLocaleFromPathname(pathname);

  if (!locale) {
    const target = new URL(buildLocalePath(resolveLocaleFromPathname(pathname), pathname), request.url);
    target.search = search;

    return NextResponse.redirect(target);
  }

  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createSupabaseMiddlewareClient(request, response);
  const authState = await loadAuthStateFromSupabase(supabase);

  const pathWithoutLocale = getPathnameWithoutLocale(pathname);
  const isProtected = isProtectedPath(pathname);
  const isAuth = isAuthPath(pathname);
  const isOnboarding = isOnboardingPath(pathname);

  if (!authState.user && (isProtected || isOnboarding)) {
    const loginUrl = new URL(buildLocalePath(locale, "/login"), request.url);
    loginUrl.searchParams.set("redirect", `${pathname}${search}`);

    return NextResponse.redirect(loginUrl);
  }

  if (authState.user) {
    const hasMembership = authState.hasTenantMembership;

    if (isProtected && !hasMembership) {
      return NextResponse.redirect(new URL(buildLocalePath(locale, "/onboarding"), request.url));
    }

    if (isOnboarding && hasMembership) {
      return NextResponse.redirect(new URL(buildLocalePath(locale, "/dashboard"), request.url));
    }

    if (isAuth && pathWithoutLocale !== "/reset-password") {
      return NextResponse.redirect(
        new URL(buildLocalePath(locale, hasMembership ? "/dashboard" : "/onboarding"), request.url),
      );
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
