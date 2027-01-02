import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import { InlineConfirm } from "./protected-confirm.tsx";

const takeFocus = (button: HTMLButtonElement | null) => button?.focus();

/** Emails move as well, which can be undone. */
export function EmailsMoveToo() {
  const t = useT();
  return <span className="block">{t("section.confirm.moved")}</span>;
}

export function UnsubscribeConfirm({
  title,
  action,
  senders,
  ready,
  onCancel,
  onConfirm,
  children,
}: {
  readonly title: string;
  readonly action: string;
  /** Lists left, which cannot be undone. */
  readonly senders: number;
  readonly ready: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  /** What else happens, such as `EmailsMoveToo`. */
  readonly children?: ReactNode;
}) {
  const t = useT();
  return (
    <InlineConfirm className="justify-end">
      <p className="m-0 w-full text-body">
        <strong className="block font-semibold">{title}</strong>
        {t("section.confirm.unsubscribe", { count: senders })}
        {children}
      </p>
      <Button ref={takeFocus} variant="secondary" onClick={onCancel}>
        {t("review.confirm.cancel")}
      </Button>
      <Button variant="destructive" disabled={!ready} onClick={onConfirm}>
        {action}
      </Button>
    </InlineConfirm>
  );
}
