import {
  deriveInvoiceStatus,
  resolveReminderFee,
  resolveReminderLocale,
} from "@/features/invoices/server/engine";
import type { InvoiceStatus } from "@/features/invoices/types";
import { todayIn } from "@/lib/dates";

type ReminderEligibilityInput = {
  status: InvoiceStatus;
  balanceAmount: number;
  dueDate: string;
  remindersDisabled: boolean;
  intervalDays: number;
  lastReminderAt?: string | null;
  today?: string;
};

function toDateOnly(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export function isInvoiceOverdue(input: {
  status: InvoiceStatus;
  balanceAmount: number;
  dueDate: string;
  today?: string;
}) {
  return deriveInvoiceStatus({
    currentStatus: input.status,
    totalAmount: input.balanceAmount,
    paidAmount: 0,
    balanceAmount: input.balanceAmount,
    dueDate: input.dueDate,
    today: input.today,
  }) === "overdue";
}

export function getNextReminderEligibleDate(lastReminderAt: string, intervalDays: number) {
  const nextDate = new Date(lastReminderAt);
  nextDate.setUTCDate(nextDate.getUTCDate() + intervalDays);
  return nextDate.toISOString().slice(0, 10);
}

export function canSendReminder(input: ReminderEligibilityInput) {
  if (input.remindersDisabled) {
    return { allowed: false, reason: "reminders-disabled" as const };
  }

  if (!["issued", "partially_paid", "overdue"].includes(input.status)) {
    return { allowed: false, reason: "invalid-status" as const };
  }

  if (!isInvoiceOverdue(input)) {
    return { allowed: false, reason: "not-overdue" as const };
  }

  if (input.balanceAmount <= 0) {
    return { allowed: false, reason: "no-balance" as const };
  }

  if (input.lastReminderAt) {
    const today = input.today ?? todayIn();
    const nextEligibleDate = getNextReminderEligibleDate(input.lastReminderAt, input.intervalDays);

    if (toDateOnly(today) < toDateOnly(nextEligibleDate)) {
      return { allowed: false, reason: "interval-not-reached" as const, nextEligibleDate };
    }
  }

  return { allowed: true as const };
}

export { deriveInvoiceStatus, resolveReminderFee, resolveReminderLocale };
