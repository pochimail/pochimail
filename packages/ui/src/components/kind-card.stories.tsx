import { Button } from "@pochimail/ui/components/button";
import { KindIcon } from "@pochimail/ui/components/doc-glyph";
import {
  KindCard,
  KindCardBar,
  KindCardDestination,
  KindCardSelect,
} from "@pochimail/ui/components/kind-card";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const kinds = [
  { kind: "invoice", count: 128, saved: 94, folder: "~/Finance/Invoices" },
  { kind: "payslip", count: 24, saved: 24, folder: "~/Finance/Payslips" },
  { kind: "id", count: 6, saved: 5, folder: "Default folder" },
  { kind: "contract", count: 0, saved: 0, folder: "Default folder" },
] as const;

const cards = () => (
  <div className="@container grid grid-cols-2 gap-3">
    {kinds.map((each, index) => (
      <KindCard key={each.kind}>
        <KindCardSelect aria-pressed={index === 0} disabled={each.count === 0}>
          <KindIcon kind={each.kind} className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate font-medium capitalize">{each.kind}</span>
          <span className="font-display text-section">{each.count}</span>
        </KindCardSelect>
        <KindCardBar value={each.saved} max={each.count} />
        <KindCardDestination>
          <span className="truncate">{each.folder}</span>
          <Button variant="link" size="sm" className="h-auto min-h-0 p-0 text-caption">
            Change
          </Button>
        </KindCardDestination>
      </KindCard>
    ))}
  </div>
);

const meta = {
  title: "Components/KindCard",
  component: KindCard,
  decorators: [lightDecorator],
  render: cards,
} satisfies Meta<typeof KindCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Kinds: Story = {};
export const KindsDark: Story = { decorators: [darkDecorator] };
