import { MonthStrip, MonthStripLabel, MonthStripMark } from "@pochimail/ui/components/month-strip";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const months = [
  { n: 1, letter: "J", state: "saved" },
  { n: 2, letter: "F", state: "saved" },
  { n: 3, letter: "M", state: "saved" },
  { n: 4, letter: "A", state: "missing" },
  { n: 5, letter: "M", state: "missing" },
  { n: 6, letter: "J", state: "none" },
  { n: 7, letter: "J", state: "none" },
  { n: 8, letter: "A", state: "saved" },
  { n: 9, letter: "S", state: "none" },
  { n: 10, letter: "O", state: "none" },
  { n: 11, letter: "N", state: "none" },
  { n: 12, letter: "D", state: "none" },
] as const;

const strip = () => (
  <div className="flex w-80 flex-col gap-1">
    <MonthStrip className="w-full">
      {months.map((month) => (
        <MonthStripLabel key={month.n}>{month.letter}</MonthStripLabel>
      ))}
    </MonthStrip>
    <MonthStrip aria-label="Saved in 4 months, 2 only in Gmail" className="w-full">
      {months.map((month) => (
        <MonthStripMark key={month.n} state={month.state} />
      ))}
    </MonthStrip>
  </div>
);

const meta = {
  title: "Components/MonthStrip",
  component: MonthStrip,
  decorators: [lightDecorator],
  render: strip,
} satisfies Meta<typeof MonthStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Year: Story = {};
export const YearDark: Story = { decorators: [darkDecorator] };
