import { BarChart } from "@pochimail/ui/components/bar-chart";
import { formatCount } from "@pochimail/ui/lib/format-number";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const kinds = (values: number[], picks: number[] = []) =>
  ["Alert emails", "Newsletters", "Promotions", "Personal", "Transactional"]
    .slice(0, values.length)
    .map((label, index) => ({
      id: label,
      label,
      value: values[index] ?? 0,
      valueLabel: `${formatCount(values[index] ?? 0, "en")} emails`,
      pick: picks.includes(index),
    }));

const meta = {
  title: "Data/BarChart",
  component: BarChart,
  decorators: [lightDecorator],
  args: {
    children: "Emails by kind.",
    data: kinds([1412, 1240, 980, 702, 466], [1, 2]),
  },
} satisfies Meta<typeof BarChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Typical: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const Tiny: Story = { args: { data: kinds([9, 4, 2, 0, 0], [1]) } };
export const Huge: Story = { args: { data: kinds([128400, 3, 52900, 410, 0], [2]) } };
export const OneBar: Story = { args: { data: kinds([42]) } };
export const Empty: Story = { args: { data: [] } };
export const SixtyBars: Story = {
  args: {
    data: Array.from({ length: 60 }, (_, index) => ({
      id: `week-${index}`,
      label: `Week ${index + 1}`,
      value: 20 + ((index * 37) % 90),
      valueLabel: `${20 + ((index * 37) % 90)} emails`,
      pick: index % 9 === 0,
    })),
  },
};
