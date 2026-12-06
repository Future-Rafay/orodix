import { z } from "zod";

import { invitableRoles } from "@/features/team/roles";

export const memberRoleSchema = z.enum(invitableRoles);

export const inviteMemberSchema = z.object({
  email: z.email().max(254),
  role: memberRoleSchema,
});

export const inviteSignUpSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    password: z.string().min(8),
    confirmPassword: z.string().min(8),
  })
  .refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"] });

export type InviteMemberValues = z.infer<typeof inviteMemberSchema>;
export type InviteSignUpValues = z.infer<typeof inviteSignUpSchema>;
