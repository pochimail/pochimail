import { SpaceBar } from "@pochimail/ui/components/space-bar";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const meta = {
  title: "Data/SpaceBar",
  component: SpaceBar,
  decorators: [lightDecorator],
  args: {
    total: 1900,
    children: "1.9 GB used: 520 MB stays, 640 MB can go.",
    segments: [
      { label: "Stays", value: 520, valueLabel: "520 MB", pattern: "solid" },
      { label: "Can go", value: 640, valueLabel: "640 MB", pattern: "hatched" },
    ],
  },
} satisfies Meta<typeof SpaceBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
