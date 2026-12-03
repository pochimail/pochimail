import { type SenderBox, SenderMap } from "@pochimail/ui/components/sender-map";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const names = [
  ["Local Post", 163, false],
  ["Field Gazette", 96, true],
  ["Little Brief", 70, false],
  ["Local Gazette", 55, true],
  ["Common Dispatch", 48, false],
  ["Pixel Journal", 41, true],
  ["Pixel Review", 37, false],
  ["Paper Dispatch", 33, false],
  ["Common Letter", 30, false],
  ["Slow Brief", 25, true],
  ["Field Journal", 22, true],
  ["Slow Digest", 21, false],
  ["Sunday Notes", 18, false],
  ["Studio Review", 16, true],
  ["Open Round", 14, true],
  ["Weekly Folio", 11, false],
  ["Quiet Press", 9, true],
  ["Daily Margin", 7, false],
] as const;

const senders: SenderBox[] = names.map(([label, count, pick]) => ({
  id: label,
  label,
  count,
  countLabel: `${count} emails`,
  ...(pick ? { pick: "Pochi would leave it" } : {}),
}));

const meta = {
  title: "Data/SenderMap",
  component: SenderMap,
  decorators: [lightDecorator],
  args: {
    senders,
    onSelect: () => {},
    children:
      "Newsletter senders by number of emails. Striped boxes are the ones Pochi would leave.",
  },
} satisfies Meta<typeof SenderMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
