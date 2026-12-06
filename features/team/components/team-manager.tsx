"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailPlus, MoreHorizontal, RotateCw, ShieldCheck, UserCheck, UserX, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { StatusBadge } from "@/components/layout/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { TenantRole } from "@/features/_shared/server/tenant-access";
import type { ActionResult } from "@/features/_shared/types/action-result";
import {
  changeMemberRoleAction,
  inviteMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
  setMemberActiveAction,
} from "@/features/team/actions";
import { assignableRoles, canManageMember } from "@/features/team/roles";
import { inviteMemberSchema, type InviteMemberValues } from "@/features/team/schemas";
import type { TeamInvitation, TeamMember } from "@/features/team/server/repository";
import type { Locale } from "@/lib/i18n";

type TeamManagerProps = {
  tenantId: string;
  actorRole: TenantRole;
  actorUserId: string;
  members: TeamMember[];
  invitations: TeamInvitation[];
};

type PendingConfirm =
  | { kind: "deactivate"; member: TeamMember }
  | { kind: "revoke"; invitation: TeamInvitation }
  | null;

export function TeamManager({ tenantId, actorRole, actorUserId, members, invitations }: TeamManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Team");
  const ui = useTranslations("Ui");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirm>(null);
  const [isPending, startTransition] = useTransition();
  const roles = assignableRoles(actorRole);
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  const form = useForm<InviteMemberValues>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "", role: roles.includes("staff") ? "staff" : roles[0] },
  });

  function showResult(result: ActionResult<unknown> | undefined, successText: string) {
    if (!result) return;
    if (result.ok) {
      setNotice({ tone: "success", text: successText });
    } else {
      setNotice({ tone: "error", text: t.has(`errors.${result.error}`) ? t(`errors.${result.error}`) : t("errors.unexpected") });
    }
  }

  function run(action: () => Promise<ActionResult<unknown>>, successText: string) {
    setNotice(null);
    startTransition(async () => showResult(await action(), successText));
  }

  function onInvite(values: InviteMemberValues) {
    setNotice(null);
    startTransition(async () => {
      const result = await inviteMemberAction({ locale, tenantId, values });
      if (result.ok) {
        form.reset({ email: "", role: values.role });
        setNotice({ tone: result.data.emailSent ? "success" : "error", text: result.data.emailSent ? t("notices.invited") : t("notices.emailFailed") });
        return;
      }
      showResult(result, "");
    });
  }

  function onConfirm() {
    if (!confirm) return;
    if (confirm.kind === "deactivate") {
      run(() => setMemberActiveAction({ locale, tenantId, membershipId: confirm.member.membershipId, isActive: false }), t("notices.deactivated"));
    } else {
      run(() => revokeInvitationAction({ locale, tenantId, invitationId: confirm.invitation.id }), t("notices.revoked"));
    }
    setConfirm(null);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("members.title")}</CardTitle>
            <CardDescription>{t("members.description", { count: members.length })}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.map((member) => {
              const isSelf = member.userId === actorUserId;
              const manageable = !isSelf && canManageMember(actorRole, member.role);
              return (
                <div key={member.membershipId} className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {member.name ?? member.email ?? t("members.unknown")}
                      {isSelf ? <span className="ml-2 text-sm font-normal text-muted-foreground">{t("members.you")}</span> : null}
                    </div>
                    <div className="truncate text-sm text-muted-foreground">
                      {member.name && member.email ? `${member.email} · ` : ""}
                      {t("members.joined", { date: dateFormat.format(new Date(member.joinedAt)) })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status="info" label={t(`roles.${member.role}`)} />
                    <StatusBadge status={member.isActive ? "active" : "inactive"} label={member.isActive ? t("states.active") : t("states.inactive")} />
                    {manageable ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={ui("moreActions")} disabled={isPending}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          {member.isActive
                            ? roles
                                .filter((role) => role !== member.role)
                                .map((role) => (
                                  <DropdownMenuItem
                                    key={role}
                                    onSelect={() =>
                                      run(
                                        () => changeMemberRoleAction({ locale, tenantId, membershipId: member.membershipId, role }),
                                        t("notices.roleChanged"),
                                      )
                                    }
                                  >
                                    <ShieldCheck />
                                    {t("actions.makeRole", { role: t(`roles.${role}`) })}
                                  </DropdownMenuItem>
                                ))
                            : (
                                <DropdownMenuItem
                                  onSelect={() =>
                                    run(
                                      () => setMemberActiveAction({ locale, tenantId, membershipId: member.membershipId, isActive: true }),
                                      t("notices.reactivated"),
                                    )
                                  }
                                >
                                  <UserCheck />
                                  {t("actions.reactivate")}
                                </DropdownMenuItem>
                              )}
                          {member.isActive ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ kind: "deactivate", member })}>
                                <UserX />
                                {t("actions.deactivate")}
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("invitations.title")}</CardTitle>
            <CardDescription>{t("invitations.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {invitations.length ? (
              invitations.map((invitation) => {
                const manageable = roles.includes(invitation.role);
                return (
                  <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{invitation.email}</div>
                      <div className="text-sm text-muted-foreground">
                        {invitation.isExpired
                          ? t("invitations.expired")
                          : t("invitations.expires", { date: dateFormat.format(new Date(invitation.expiresAt)) })}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status="info" label={t(`roles.${invitation.role}`)} />
                      <StatusBadge status={invitation.isExpired ? "warning" : "draft"} label={invitation.isExpired ? t("states.expired") : t("states.pending")} />
                      {manageable ? (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              run(() => resendInvitationAction({ locale, tenantId, invitationId: invitation.id }), t("notices.resent"))
                            }
                          >
                            <RotateCw />
                            {t("actions.resend")}
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={ui("moreActions")} disabled={isPending}>
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ kind: "revoke", invitation })}>
                                <XCircle />
                                {t("actions.revoke")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-md border border-dashed bg-muted p-6 text-sm text-muted-foreground">
                {roles.length ? t("invitations.empty") : t("invitations.emptyReadOnly")}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        {roles.length ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("invite.title")}</CardTitle>
              <CardDescription>{t("invite.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={form.handleSubmit(onInvite)} noValidate>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="invite-email">{t("invite.email")}</label>
                  <Input id="invite-email" type="email" autoComplete="off" {...form.register("email")} />
                  <FieldError message={form.formState.errors.email ? t("invite.emailError") : undefined} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="invite-role">{t("invite.role")}</label>
                  <Select id="invite-role" {...form.register("role")}>
                    {roles.map((role) => (
                      <option key={role} value={role}>{t(`roles.${role}`)}</option>
                    ))}
                  </Select>
                  <p className="text-sm text-muted-foreground">{t("invite.roleHint")}</p>
                </div>
                <Button type="submit" disabled={isPending}>
                  <MailPlus />
                  {isPending ? t("invite.sending") : t("invite.submit")}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">{t("readOnly")}</CardContent>
          </Card>
        )}
        {notice ? (
          <p role="status" className={notice.tone === "success" ? "text-sm text-success" : "text-sm text-danger"}>
            {notice.text}
          </p>
        ) : null}
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => (open ? null : setConfirm(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "deactivate" ? t("confirm.deactivateTitle") : t("confirm.revokeTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "deactivate"
                ? t("confirm.deactivateDescription", { name: confirm.member.name ?? confirm.member.email ?? "" })
                : confirm?.kind === "revoke"
                  ? t("confirm.revokeDescription", { email: confirm.invitation.email })
                  : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{ui("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirm}>
              {confirm?.kind === "deactivate" ? t("actions.deactivate") : t("actions.revoke")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
