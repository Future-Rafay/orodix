import { notFound } from "next/navigation";

import { UiKitchenSink } from "./ui-kitchen-sink";

/** Development-only: every primitive on the current tokens, to judge consistency in one place. */
export default function DevUiPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return <UiKitchenSink />;
}
