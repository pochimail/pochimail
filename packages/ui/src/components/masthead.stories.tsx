import { Button } from "@pochimail/ui/components/button";
import { Mascot } from "@pochimail/ui/components/mascot";
import {
  Masthead,
  MastheadActs,
  MastheadAside,
  MastheadDescription,
  MastheadHeader,
  MastheadSay,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Masthead",
  component: Masthead,
  args: { universe: "cleanup" },
  render: (args) => (
    <Masthead {...args}>
      <MastheadHeader>
        <MastheadTitle>Clean up</MastheadTitle>
        <MastheadDescription>33,726 emails from 6 senders</MastheadDescription>
      </MastheadHeader>
      <MastheadSay
        size="sm"
        pochi={<Mascot pose="idle" size="sm" />}
        lead="Each move is one act you already know, on many senders."
      >
        Three moves are ready, biggest first.
      </MastheadSay>
      <MastheadActs>
        <Button>Review the first move</Button>
      </MastheadActs>
    </Masthead>
  ),
} satisfies Meta<typeof Masthead>;

export default meta;
type Story = StoryObj<typeof meta>;

const width =
  (px: number, dark = false): Decorator =>
  (Story) => (
    <div
      className={dark ? "dark bg-background p-4 text-foreground" : "p-4"}
      style={{ width: px, maxWidth: "100%" }}
    >
      <Story />
    </div>
  );

export const Wide: Story = { decorators: [width(1100)] };
export const WideDark: Story = { decorators: [width(1100, true)] };
export const Medium: Story = { decorators: [width(860)] };
export const Narrow: Story = { decorators: [width(420)] };
export const NarrowDark: Story = { decorators: [width(420, true)] };
export const Compact: Story = {
  args: { universe: "documents" },
  decorators: [width(1100)],
  render: (args) => (
    <Masthead {...args}>
      <MastheadHeader>
        <MastheadTitle>Archive 4,790 alert emails</MastheadTitle>
        <MastheadDescription>2 senders</MastheadDescription>
        <MastheadAside>
          <Button variant="secondary" size="sm">
            All moves
          </Button>
        </MastheadAside>
      </MastheadHeader>
    </Masthead>
  ),
};
export const CompactNarrow: Story = { ...Compact, decorators: [width(420)] };
export const LongTitle: Story = {
  args: { universe: "activity" },
  decorators: [width(1100)],
  render: (args) => (
    <Masthead {...args}>
      <MastheadTitle>Tout ce que j’ai fait pour vous ces trente derniers jours</MastheadTitle>
      <MastheadSay pochi={<Mascot pose="reading" size="sm" />}>
        J’ai archivé 8 120 e-mails d’alertes et je n’ai rien mis à la corbeille sans vous.
      </MastheadSay>
    </Masthead>
  ),
};
export const LongTitleNarrow: Story = { ...LongTitle, decorators: [width(420)] };
export const Gate: Story = {
  args: { universe: "setup", size: "gate" },
  decorators: [width(1100)],
  render: (args) => (
    <Masthead {...args}>
      <MastheadTitle>Hi, I’m Pochi.</MastheadTitle>
      <MastheadSay pochi={<Mascot pose="idle" size="md" />}>
        I tidy the email accounts you already have, right here on this computer.
      </MastheadSay>
    </Masthead>
  ),
};
export const GateNarrow: Story = { ...Gate, decorators: [width(420)] };
