import { StampTag } from "@pochimail/ui/components/stamp-tag";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const meta = {
  title: "Components/StampTag",
  component: StampTag,
  decorators: [lightDecorator],
  args: { children: "Pochi’s pick" },
} satisfies Meta<typeof StampTag>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pick: Story = {};
export const PickDark: Story = { decorators: [darkDecorator] };
export const InARow: Story = {
  render: (args) => (
    <span className="flex flex-wrap items-center gap-2 text-body">
      Archive 8,120 alert emails
      <StampTag {...args} />
    </span>
  ),
};
export const LongFrench: Story = { args: { children: "Le choix de Pochi" } };
