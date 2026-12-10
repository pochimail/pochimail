import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const segment = (
  pattern: SpaceSegment["pattern"],
  label: string,
  value: number,
  id: string = pattern,
): SpaceSegment => ({
  id,
  label,
  value,
  valueLabel: `${value.toLocaleString("en")} emails`,
  pattern,
});

/** The full mailbox of the design: 104,882 emails, four acts and what stays. */
const mailbox: SpaceSegment[] = [
  segment("archive", "Archive", 31260),
  segment("unsubscribe", "Unsubscribe", 9840),
  segment("trash", "Trash", 18940),
  segment("call", "Your call", 18200),
  segment("stays", "Stays", 26642),
];

const acts: SpaceSegment["pattern"][] = [
  "archive",
  "unsubscribe",
  "trash",
  "call",
  "stays",
  "kept",
];

const meta = {
  title: "Data/SpaceBar",
  component: SpaceBar,
  decorators: [lightDecorator],
  args: {
    total: 104882,
    children: "104,882 emails: what each move does, and what stays.",
    segments: mailbox,
  },
} satisfies Meta<typeof SpaceBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Typical: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const EveryAct: Story = {
  args: {
    total: 106762,
    segments: [...mailbox, segment("kept", "Kept", 1880)],
    children: "Every act, each with its own pattern.",
  },
};
export const EveryActDark: Story = { ...EveryAct, decorators: [darkDecorator] };
export const WithNotes: Story = {
  args: {
    segments: mailbox.map((each, index) => ({
      ...each,
      note:
        [
          "to the Archive: out of the inbox, still searchable",
          "unsubscribe, then archive",
          "to the provider’s Trash, after you approve",
          "you open these sometimes",
          "you chose Keep, or Pochi protects them",
        ][index] ?? "",
    })),
  },
};
export const SmallMailbox: Story = {
  args: {
    total: 190,
    segments: [
      segment("archive", "Archive", 52),
      segment("unsubscribe", "Unsubscribe", 33),
      segment("trash", "Trash", 28),
      segment("call", "Your call", 31),
      segment("stays", "Stays", 46),
    ],
    children: "190 emails.",
  },
};
export const HundredThousandEmails: Story = {
  args: {
    total: 100000,
    segments: [segment("trash", "Trash", 99988), segment("stays", "Stays", 12)],
    children: "100,000 emails, almost all to the Trash.",
  },
};
export const SixtySenders: Story = {
  args: {
    total: 60 * 1700,
    segments: Array.from({ length: 60 }, (_, index) =>
      segment(
        acts[index % acts.length] ?? "stays",
        `notifications.sender-${index + 1}.example`,
        1700 - index * 25,
        `sender-${index + 1}`,
      ),
    ),
    children: "60 senders, one segment each.",
  },
};
export const OneSegment: Story = {
  args: { total: 412, segments: [segment("stays", "Stays", 412)], children: "Everything stays." },
};
export const OverTotal: Story = {
  args: {
    total: 100,
    segments: [segment("archive", "Archive", 80), segment("stays", "Stays", 90)],
    children: "The segments add up past the total.",
  },
};
export const LongLabels: Story = {
  decorators: [
    (Story) => (
      <div className="w-72 max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    segments: [
      segment("stays", "Stays in your mailbox for good", 26642),
      segment("trash", "Moves to the provider's Trash after you approve", 18940),
      segment("call", "notifications.extremely-long-subdomain-for-a-project-tracker.example", 2410),
    ],
  },
};
export const Empty: Story = { args: { total: 0, segments: [], children: "No emails." } };
