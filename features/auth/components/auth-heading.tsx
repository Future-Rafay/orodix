type AuthHeadingProps = {
  eyebrow?: string;
  title: string;
  description?: string;
};

/** Heading above every auth card, so the auth pages match each other. */
export function AuthHeading({ eyebrow, title, description }: AuthHeadingProps) {
  return (
    <div className="space-y-1.5 text-center">
      {eyebrow ? <p className="text-xs font-semibold uppercase tracking-wide text-primary">{eyebrow}</p> : null}
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description ? <p className="text-sm leading-6 text-muted-foreground">{description}</p> : null}
    </div>
  );
}
