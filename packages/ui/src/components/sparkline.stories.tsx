import { Sparkline } from "@pochimail/ui/components/sparkline";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const series = (values: number[]) =>
  values.map((value, index) => ({
    id: `${index}`,
    label: months[index % months.length] ?? String(index),
    value,
    valueLabel: `${value} emails`,
  }));

const meta = {
  title: "Data/Sparkline",
  component: Sparkline,
  decorators: [lightDecorator],
  args: {
    children: "Newsletters per month, rising from 92 in January to 188 in December.",
    data: series([92, 104, 98, 120, 131, 126, 140, 152, 147, 161, 170, 188]),
  },
} satisfies Meta<typeof Sparkline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Typical: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const Flat: Story = { args: { data: series([40, 40, 40, 40, 40, 40]) } };
export const AllZero: Story = { args: { data: series([0, 0, 0, 0, 0, 0]) } };
export const HugeRange: Story = { args: { data: series([3, 5, 4, 120000, 98000, 131000]) } };
export const OnePoint: Story = { args: { data: series([15]) } };
export const Empty: Story = { args: { data: [] } };
