import { Sparkline } from "@pochimail/ui/components/sparkline";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const counts = [92, 104, 98, 120, 131, 126, 140, 152, 147, 161, 170, 188];

const meta = {
  title: "Data/Sparkline",
  component: Sparkline,
  decorators: [lightDecorator],
  args: {
    children: "Newsletters per month, rising from 92 in January to 188 in December.",
    data: months.map((label, index) => ({
      label,
      value: counts[index] ?? 0,
      valueLabel: `${counts[index]} emails`,
    })),
  },
} satisfies Meta<typeof Sparkline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
