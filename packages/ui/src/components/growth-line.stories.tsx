import { GrowthLine } from "@pochimail/ui/components/growth-line";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const series = (labels: string[], values: number[], picks: number[] = []) =>
  labels.map((label, index) => ({
    id: `${index}`,
    label,
    value: values[index] ?? 0,
    valueLabel: `${values[index] ?? 0} MB`,
    pick: picks.includes(index),
  }));

const months = ["Sep", "Oct", "Nov", "Dec"];

const meta = {
  title: "Data/GrowthLine",
  component: GrowthLine,
  decorators: [lightDecorator],
  args: {
    children:
      "Space freed since September, 330 MB in total. Pochi's Autopilot freed 70 MB in October.",
    data: series(months, [0, 110, 180, 330], [1]),
  },
} satisfies Meta<typeof GrowthLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Typical: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const Tiny: Story = { args: { data: series(["Today"], [0]) } };
export const OnePoint: Story = { args: { data: series(["Today"], [48]) } };
export const Flat: Story = { args: { data: series(months, [50, 50, 50, 50]) } };
export const HugeRange: Story = {
  args: {
    data: series(
      Array.from({ length: 36 }, (_, index) => `Month ${index + 1}`),
      Array.from({ length: 36 }, (_, index) => 2 ** (index / 2)),
      [12, 24],
    ),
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
    data: series(["A very long first period label", "An equally long last period label"], [10, 90]),
  },
};
export const Empty: Story = { args: { data: [] } };
