import { GrowthLine } from "@pochimail/ui/components/growth-line";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const months = ["Sep", "Oct", "Nov", "Dec"];
const freed = [0, 110, 180, 330];

const meta = {
  title: "Data/GrowthLine",
  component: GrowthLine,
  decorators: [lightDecorator],
  args: {
    children:
      "Space freed since September, 330 MB in total. Pochi's Autopilot freed 70 MB in October.",
    data: months.map((label, index) => ({
      label,
      value: freed[index] ?? 0,
      valueLabel: `${freed[index]} MB`,
      pick: index === 1,
    })),
  },
} satisfies Meta<typeof GrowthLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
