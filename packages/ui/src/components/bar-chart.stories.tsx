import { BarChart } from "@pochimail/ui/components/bar-chart";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const meta = {
  title: "Data/BarChart",
  component: BarChart,
  decorators: [lightDecorator],
  args: {
    children:
      "Emails by kind: alerts 1,412, newsletters 1,240, promotions 980, personal 702, transactional 466.",
    data: [
      { label: "Alert emails", value: 1412, valueLabel: "1,412 emails" },
      { label: "Newsletters", value: 1240, valueLabel: "1,240 emails", pick: true },
      { label: "Promotions", value: 980, valueLabel: "980 emails", pick: true },
      { label: "Personal", value: 702, valueLabel: "702 emails" },
      { label: "Transactional", value: 466, valueLabel: "466 emails" },
    ],
  },
} satisfies Meta<typeof BarChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
