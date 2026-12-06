import { escapeHtml } from "@/features/email-marketing/content";
import type { Locale } from "@/lib/i18n";

const messages = {
  en: {
    subject: (tenant: string) => `You're invited to join ${tenant} on Orodix`,
    intro: (inviter: string, tenant: string, role: string) =>
      `${inviter} invited you to join ${tenant} on Orodix as ${role}.`,
    action: "Accept invitation",
    expiry: (days: number) => `This link works once and expires in ${days} days.`,
    ignore: "If you did not expect this invitation, you can ignore this email.",
    roles: { admin: "Admin", manager: "Manager", staff: "Staff" },
  },
  de: {
    subject: (tenant: string) => `Einladung zu ${tenant} auf Orodix`,
    intro: (inviter: string, tenant: string, role: string) =>
      `${inviter} hat Sie eingeladen, ${tenant} auf Orodix als ${role} beizutreten.`,
    action: "Einladung annehmen",
    expiry: (days: number) => `Dieser Link funktioniert einmal und läuft in ${days} Tagen ab.`,
    ignore: "Wenn Sie diese Einladung nicht erwartet haben, können Sie diese E-Mail ignorieren.",
    roles: { admin: "Admin", manager: "Manager/in", staff: "Mitarbeiter/in" },
  },
  fr: {
    subject: (tenant: string) => `Invitation à rejoindre ${tenant} sur Orodix`,
    intro: (inviter: string, tenant: string, role: string) =>
      `${inviter} vous invite à rejoindre ${tenant} sur Orodix en tant que ${role}.`,
    action: "Accepter l'invitation",
    expiry: (days: number) => `Ce lien fonctionne une seule fois et expire dans ${days} jours.`,
    ignore: "Si vous n'attendiez pas cette invitation, vous pouvez ignorer cet e-mail.",
    roles: { admin: "Admin", manager: "Responsable", staff: "Collaborateur" },
  },
} as const;

export function buildTeamInviteEmail(params: {
  locale: Locale;
  tenantName: string;
  inviterName: string;
  role: "admin" | "manager" | "staff";
  acceptUrl: string;
  ttlDays: number;
}) {
  const copy = messages[params.locale];
  const role = copy.roles[params.role];
  const intro = copy.intro(params.inviterName, params.tenantName, role);

  return {
    subject: copy.subject(params.tenantName),
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<p><a href="${escapeHtml(params.acceptUrl)}">${copy.action}</a></p>`,
      `<p>${copy.expiry(params.ttlDays)}</p>`,
      `<p>${copy.ignore}</p>`,
    ].join("\n"),
    text: [intro, "", `${copy.action}: ${params.acceptUrl}`, "", copy.expiry(params.ttlDays), copy.ignore].join("\n"),
  };
}
