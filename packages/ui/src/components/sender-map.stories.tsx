import {
  type SenderBox,
  SenderMap,
  type SenderMapProps,
} from "@pochimail/ui/components/sender-map";
import { formatCount } from "@pochimail/ui/lib/format-number";
import { splitTail } from "@pochimail/ui/lib/split-tail";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const sender = (label: string, value: number, pick = false): SenderBox => ({
  id: label,
  label,
  value,
  valueLabel: `${formatCount(value, "en")} emails${pick ? ", Pochi would leave it" : ""}`,
  pick,
});

/** What the app does: the biggest senders get a box, the tail is one entry with its own words. */
const mapOf = (all: SenderBox[]): Pick<SenderMapProps, "senders" | "smaller"> => {
  const { shown, tail } = splitTail(all);
  if (tail.length === 0) return { senders: shown, smaller: undefined };
  const emails = tail.reduce((sum, each) => sum + each.value, 0);
  const picks = tail.filter((each) => each.pick).length;
  return {
    senders: shown,
    smaller: {
      id: "smaller",
      label: `${tail.length} smaller senders`,
      value: emails,
      valueLabel: `${formatCount(emails, "en")} emails · In the List view`,
      picks: picks > 0 ? `${picks} picks` : undefined,
    },
  };
};

const named: [string, number, boolean][] = [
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
];

/** A mailbox with a long tail: counts fall off like a power law, a sixth of the senders are picks. */
const longTail = (length: number, biggest: number): SenderBox[] =>
  Array.from({ length }, (_, index) =>
    sender(
      `Sender ${index + 1}`,
      Math.max(1, Math.round(biggest / (index + 1) ** 1.1)),
      index % 6 === 2,
    ),
  );

const meta = {
  title: "Data/SenderMap",
  component: SenderMap,
  decorators: [lightDecorator],
  args: {
    ...mapOf(named.map(([label, count, pick]) => sender(label, count, pick))),
    onSelect: () => {},
    children:
      "Newsletter senders by number of emails. Striped boxes are the ones Pochi would leave.",
  },
} satisfies Meta<typeof SenderMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Typical: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const OneSender: Story = { args: mapOf([sender("Local Post", 15)]) };
export const FifteenEmails: Story = {
  args: mapOf([
    sender("Local Post", 6),
    sender("Field Gazette", 4, true),
    sender("Little Brief", 3),
    sender("Pixel Review", 1),
    sender("Slow Digest", 1),
  ]),
};
export const SixtySenders: Story = { args: mapOf(longTail(60, 4200)) };
export const HugeMailbox: Story = { args: mapOf(longTail(60, 128400)) };
export const FiveHundredSenders: Story = { args: mapOf(longTail(500, 18000)) };
export const FlatMailbox: Story = {
  args: mapOf(Array.from({ length: 500 }, (_, index) => sender(`Sender ${index + 1}`, 12))),
};
export const HugeMailboxDark: Story = {
  decorators: [darkDecorator],
  args: mapOf(longTail(60, 128400)),
};
export const Empty: Story = { args: mapOf([]) };
