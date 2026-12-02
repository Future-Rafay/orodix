import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { ListPageShell } from "@/components/layout/list-page-shell";
import { StatusBadge, type StatusTone } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";

type StubPageProps = {
  titleKey: string;
  descriptionKey: string;
  actionLabelKey: string;
  emptyTitleKey: string;
  emptyDescriptionKey: string;
  searchPlaceholderKey: string;
  status: StatusTone;
};

export async function StubPage({
  titleKey,
  descriptionKey,
  actionLabelKey,
  emptyTitleKey,
  emptyDescriptionKey,
  searchPlaceholderKey,
  status,
}: StubPageProps) {
  const t = await getTranslations();
  const statusLabel = t(`Status.${status}`);

  return (
    <ListPageShell
      title={t(titleKey)}
      description={t(descriptionKey)}
      headerAction={<StatusBadge status={status} label={statusLabel} />}
      toolbar={
        <DataTableToolbar
          placeholder={t(searchPlaceholderKey)}
          actions={<Button>{t(actionLabelKey)}</Button>}
        />
      }
    >
      <EmptyState
        title={t(emptyTitleKey)}
        description={t(emptyDescriptionKey)}
        action={<Button variant="secondary">{t(actionLabelKey)}</Button>}
      />
    </ListPageShell>
  );
}
