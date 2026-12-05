import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { ScanProgress, ScanProgressPaused } from "@pochimail/ui/components/scan-progress";
import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator } from "./story-utils";

const inShell: Decorator = (Story) => (
  <div className="w-160 max-w-full overflow-hidden rounded-lg border border-border bg-card">
    <Story />
    <p className="p-6 text-ui text-muted-foreground">The scan status at the foot of the sidebar.</p>
  </div>
);
const animationsOff: Decorator = (Story) => (
  <MotionProvider animations={false}>
    <Story />
  </MotionProvider>
);
const shell = [inShell];
const shellDark = [inShell, darkDecorator];

const meta = {
  title: "Components/ScanProgress",
  component: ScanProgress,
  args: { value: 42, children: "Reading your mailbox, 42% done" },
} satisfies Meta<typeof ScanProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Determinate: Story = { decorators: shell };
export const JustStarted: Story = {
  decorators: shell,
  args: { value: 0, children: "Reading your mailbox" },
};
export const Almost: Story = {
  decorators: shell,
  args: { value: 99.6, children: "Reading your mailbox, 99% done" },
};
export const Done: Story = {
  decorators: shell,
  args: { value: 100, children: "Finished reading your mailbox" },
};
export const UnknownTotal: Story = {
  decorators: shell,
  render: () => <ScanProgress>Reading your mailbox</ScanProgress>,
};
export const UnknownTotalStill: Story = {
  decorators: [animationsOff, inShell],
  render: () => <ScanProgress>Reading your mailbox</ScanProgress>,
};
export const Paused: Story = {
  decorators: shell,
  render: () => <ScanProgressPaused value={42}>Paused</ScanProgressPaused>,
};
export const DeterminateDark: Story = { decorators: shellDark };
export const UnknownTotalDark: Story = {
  decorators: shellDark,
  render: () => <ScanProgress>Reading your mailbox</ScanProgress>,
};
export const PausedDark: Story = {
  decorators: shellDark,
  render: () => <ScanProgressPaused value={42}>Paused</ScanProgressPaused>,
};
