import { Icon, type IconName } from "@pochimail/ui/components/icon";

type DocKind = "invoice" | "payslip" | "contract" | "id" | "ticket" | "other";

const iconOf: Record<DocKind, IconName> = {
  invoice: "doc",
  payslip: "sheet",
  contract: "contract",
  id: "key",
  ticket: "cal",
  other: "clip",
};

function KindIcon({ kind, className }: { kind: DocKind; className?: string | undefined }) {
  return <Icon name={iconOf[kind]} className={className} />;
}

export { KindIcon };
