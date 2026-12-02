import type { Route } from "next";
import { redirect } from "next/navigation";

import { defaultLocale } from "@/lib/i18n";

export default function IndexPage() {
  redirect(`/${defaultLocale}` as Route);
}
