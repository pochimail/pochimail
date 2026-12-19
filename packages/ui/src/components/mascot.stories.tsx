import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Mascot, MascotProvider } from "./mascot";
import { darkDecorator } from "./story-utils";

const meta = {
  title: "Components/Mascot",
  component: Mascot,
  args: { alt: "" },
} satisfies Meta<typeof Mascot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Reading: Story = { args: { pose: "reading" } };
export const Happy: Story = { args: { pose: "happy" } };
export const Sleepy: Story = { args: { pose: "sleepy" } };
export const Lean: Story = { args: { pose: "lean" } };
export const SignedOut: Story = { args: { pose: "signedout" } };
export const Offline: Story = { args: { pose: "offline" } };
export const Docs: Story = { args: { pose: "docs" } };

export const DefaultDark: Story = { decorators: [darkDecorator] };
export const SignedOutDark: Story = { args: { pose: "signedout" }, decorators: [darkDecorator] };

export const MiniStill: Story = { args: { size: "mini" } };
export const MiniStillDark: Story = { args: { size: "mini" }, decorators: [darkDecorator] };
export const Small: Story = { args: { size: "sm" } };
export const Large: Story = { args: { size: "lg" } };

export const FoundReaction: Story = {
  args: { pose: "reading", reaction: "found" },
};

export const AnimationsOff: Story = {
  decorators: [
    (Story) => (
      <MotionProvider animations={false}>
        <Story />
      </MotionProvider>
    ),
  ],
};

export const ShowPochiOff: Story = {
  decorators: [
    (Story) => (
      <MascotProvider showPochi={false}>
        <div className="flex items-center gap-2 border border-dashed border-border p-2">
          <Story />
          <span className="text-ui text-muted-foreground">Layout space remains.</span>
        </div>
      </MascotProvider>
    ),
  ],
};

export const ReducedMotion: Story = {
  decorators: [
    (Story) => {
      const original = window.matchMedia;
      window.matchMedia = ((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;
      try {
        return <Story />;
      } finally {
        window.matchMedia = original;
      }
    },
  ],
};
