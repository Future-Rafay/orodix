import type { Route } from "next";
import { redirect } from "next/navigation";

type InventoryPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function InventoryPage({ params }: InventoryPageProps) {
  const locale = (await params)?.locale ?? "en";
  redirect(`/${locale}/inventory/stock-overview` as Route);
}
