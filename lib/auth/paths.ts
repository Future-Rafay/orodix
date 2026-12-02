import type { Route } from "next";

import { withLocale } from "@/lib/routes";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n";

const authPaths = ["/login", "/register", "/forgot-password", "/reset-password"] as const;
const onboardingPath = "/onboarding" as const;
const protectedPrefixes = [
  "/dashboard",
  "/dev",
  "/sales",
  "/pos",
  "/catalog",
  "/customers",
  "/inventory",
  "/operations",
  "/reports",
  "/settings",
  "/subscription",
] as const;

export function extractLocaleFromPathname(pathname: string): Locale | null {
  const [, segment] = pathname.split("/");

  return segment && isLocale(segment) ? segment : null;
}

export function resolveLocaleFromPathname(pathname: string) {
  return extractLocaleFromPathname(pathname) ?? defaultLocale;
}

export function getPathnameWithoutLocale(pathname: string) {
  const locale = extractLocaleFromPathname(pathname);

  if (!locale) {
    return pathname;
  }

  const nextPath = pathname.slice(locale.length + 1);

  return nextPath.startsWith("/") ? nextPath : nextPath ? `/${nextPath}` : "/";
}

export function buildLocalePath(locale: Locale, pathname: string) {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;

  return withLocale(locale, normalized) as Route;
}

export function isAuthPath(pathname: string) {
  const path = getPathnameWithoutLocale(pathname);

  return authPaths.some((entry) => path === entry);
}

export function isOnboardingPath(pathname: string) {
  return getPathnameWithoutLocale(pathname) === onboardingPath;
}

export function isProtectedPath(pathname: string) {
  const path = getPathnameWithoutLocale(pathname);

  return protectedPrefixes.some((entry) => path === entry || path.startsWith(`${entry}/`));
}
