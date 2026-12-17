import { darkDecorator, lightDecorator } from "@pochimail/ui/components/story-utils";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { SCENES } from "./scenes";
import type { Universe } from "./tones";

function Wall({ u }: { u: Universe }) {
  const Scene = SCENES[u];
  return (
    <div data-u={u} className="rounded-xl bg-(--u-wall)">
      <Scene />
    </div>
  );
}

const meta = {
  title: "Illustrations/Scenes",
  component: Wall,
  decorators: [lightDecorator],
} satisfies Meta<typeof Wall>;

export default meta;
type Story = StoryObj<typeof meta>;

const dark = { decorators: [darkDecorator] } satisfies Partial<Story>;

export const Overview: Story = { args: { u: "overview" } };
export const OverviewDark: Story = { ...Overview, ...dark };
export const Cleanup: Story = { args: { u: "cleanup" } };
export const CleanupDark: Story = { ...Cleanup, ...dark };
export const Documents: Story = { args: { u: "documents" } };
export const DocumentsDark: Story = { ...Documents, ...dark };
export const Activity: Story = { args: { u: "activity" } };
export const ActivityDark: Story = { ...Activity, ...dark };
export const Setup: Story = { args: { u: "setup" } };
export const SetupDark: Story = { ...Setup, ...dark };
export const Settings: Story = { args: { u: "settings" } };
export const SettingsDark: Story = { ...Settings, ...dark };
export const Night: Story = { args: { u: "night" } };
export const NightDark: Story = { ...Night, ...dark };
