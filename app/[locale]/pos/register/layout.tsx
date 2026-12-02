type PosRegisterStandaloneLayoutProps = {
  children: React.ReactNode;
};

export default function PosRegisterStandaloneLayout({
  children,
}: PosRegisterStandaloneLayoutProps) {
  return <div className="min-h-screen bg-[var(--background)]">{children}</div>;
}
