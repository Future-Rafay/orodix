import { Badge } from "@/components/ui/badge";

export type StatusTone =
  | "active"
  | "inactive"
  | "draft"
  | "issued"
  | "sent"
  | "paid"
  | "overdue"
  | "void"
  | "blocked"
  | "low-stock"
  | "warning"
  | "info"
  | "error";

type StatusBadgeProps = {
  status: StatusTone;
  label: string;
};

const toneMap = {
  active: "success",
  inactive: "soft",
  draft: "soft",
  issued: "info",
  sent: "info",
  paid: "success",
  overdue: "warning",
  void: "danger",
  blocked: "danger",
  "low-stock": "warning",
  warning: "warning",
  info: "info",
  error: "danger",
} as const;

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return <Badge variant={toneMap[status]}>{label}</Badge>;
}
