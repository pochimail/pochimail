import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const split = (stays: number, canGo: number, unit = "MB"): SpaceSegment[] => [
  { id: "stays", label: "Stays", value: stays, valueLabel: `${stays} ${unit}`, pattern: "solid" },
  {
    id: "can-go",
    label: "Can go",
    value: canGo,
    valueLabel: `${canGo} ${unit}`,
    pattern: "hatched",
  },
];

const meta = {
  title: "Data/SpaceBar",
  component: SpaceBar,
  decorators: [lightDecorator],
  args: {
    total: 1900,
    children: "1.9 GB used: 520 MB stays, 640 MB can go.",
    segments: split(520, 640),
  },
} satisfies Meta<typeof SpaceBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Typical: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const TinyShare: Story = {
  args: {
    total: 102400,
    segments: split(1, 40960),
    children: "1 MB stays, 40 GB can go, of 100 GB.",
  },
};
export const DominantShare: Story = {
  args: { total: 1000, segments: split(1, 999), children: "Almost everything can go." },
};
export const Full: Story = {
  args: { total: 1000, segments: split(300, 700), children: "Nothing is left over." },
};
export const OverTotal: Story = {
  args: { total: 100, segments: split(80, 90), children: "The segments add up past the total." },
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
    segments: [
      {
        id: "stays",
        label: "Stays in your mailbox for good",
        value: 520,
        valueLabel: "520 MB",
        pattern: "solid",
      },
      {
        id: "can-go",
        label: "Can go to the Trash after you approve",
        value: 640,
        valueLabel: "640 MB",
        pattern: "hatched",
      },
    ],
  },
};
export const Empty: Story = { args: { total: 0, segments: [], children: "No space used." } };
