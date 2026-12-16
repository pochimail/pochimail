import { darkDecorator, lightDecorator } from "@pochimail/ui/components/story-utils";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type * as React from "react";
import {
  ActivityScene,
  CleanupScene,
  DocumentsScene,
  NightScene,
  OverviewScene,
  SettingsScene,
  SetupScene,
} from "./scenes";
import type { Universe } from "./tones";

function Wall({ u, children }: { u: Universe; children: React.ReactNode }) {
  return (
    <div data-u={u} className="rounded-xl bg-(--u-wall)">
      {children}
    </div>
  );
}

const meta = {
  title: "Illustrations/Scenes",
  component: OverviewScene,
  decorators: [lightDecorator],
} satisfies Meta<typeof OverviewScene>;

export default meta;
type Story = StoryObj<typeof meta>;

const dark = { decorators: [darkDecorator] } satisfies Story;

export const Overview: Story = {
  render: () => (
    <Wall u="overview">
      <OverviewScene />
    </Wall>
  ),
};
export const OverviewDark: Story = { ...Overview, ...dark };
export const Cleanup: Story = {
  render: () => (
    <Wall u="cleanup">
      <CleanupScene />
    </Wall>
  ),
};
export const CleanupDark: Story = { ...Cleanup, ...dark };
export const Documents: Story = {
  render: () => (
    <Wall u="documents">
      <DocumentsScene />
    </Wall>
  ),
};
export const DocumentsDark: Story = { ...Documents, ...dark };
export const Activity: Story = {
  render: () => (
    <Wall u="activity">
      <ActivityScene />
    </Wall>
  ),
};
export const ActivityDark: Story = { ...Activity, ...dark };
export const Setup: Story = {
  render: () => (
    <Wall u="setup">
      <SetupScene />
    </Wall>
  ),
};
export const SetupDark: Story = { ...Setup, ...dark };
export const Settings: Story = {
  render: () => (
    <Wall u="settings">
      <SettingsScene />
    </Wall>
  ),
};
export const SettingsDark: Story = { ...Settings, ...dark };
export const Night: Story = {
  render: () => (
    <Wall u="night">
      <NightScene />
    </Wall>
  ),
};
export const NightDark: Story = { ...Night, ...dark };
