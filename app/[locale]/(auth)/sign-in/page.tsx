import { redirect } from "next/navigation";

type SignInAliasPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SignInAliasPage({ params }: SignInAliasPageProps) {
  const locale = (await params)?.locale ?? "en";

  redirect(`/${locale}/login`);
}
