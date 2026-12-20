import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const meta = {
  title: "Components/PochiPresence",
  component: PochiPresence,
  decorators: [lightDecorator],
  args: { size: "md" },
} satisfies Meta<typeof PochiPresence>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { args: { state: "idle" } };
export const LookToward: Story = { args: { state: "lookToward", lean: 8 } };
export const Thinking: Story = { args: { state: "thinking" } };
export const Celebrate: Story = { args: { state: "celebrate" } };
export const Sleepy: Story = { args: { state: "sleepy" } };
export const SignedOut: Story = { args: { state: "signedOut" } };
export const Offline: Story = { args: { state: "offline" } };
export const Docs: Story = { args: { state: "docs" } };

export const IdleDark: Story = { args: { state: "idle" }, decorators: [darkDecorator] };
export const ThinkingDark: Story = { args: { state: "thinking" }, decorators: [darkDecorator] };
export const SleepyDark: Story = { args: { state: "sleepy" }, decorators: [darkDecorator] };

export const AnimationsOff: Story = {
  args: { state: "sleepy" },
  decorators: [
    (Story) => (
      <MotionProvider animations={false}>
        <Story />
      </MotionProvider>
    ),
  ],
};
