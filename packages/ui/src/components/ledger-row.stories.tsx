import { LedgerCount, LedgerLabel, LedgerRow } from "@pochimail/ui/components/ledger-row";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator, narrowDecorator } from "./story-utils";

const row = (label: string, count: string) => () => (
  <ul className="m-0 border-b border-border p-0">
    <LedgerRow className="border-t border-border">
      <LedgerLabel>{label}</LedgerLabel>
      <LedgerCount>{count}</LedgerCount>
    </LedgerRow>
  </ul>
);

const meta = {
  title: "Components/LedgerRow",
  component: LedgerRow,
  decorators: [lightDecorator],
  render: row("Newsletters", "10,410"),
} satisfies Meta<typeof LedgerRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const LongFrench: Story = {
  decorators: [narrowDecorator],
  render: row("Messages de newsletters et de promotions que vous n’avez jamais ouverts", "10 410"),
};
export const LongJapanese: Story = {
  decorators: [narrowDecorator],
  render: row("一度も開いていないニュースレターとプロモーションのメール", "10,410"),
};
