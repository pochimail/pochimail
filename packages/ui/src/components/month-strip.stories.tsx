import { MonthStrip, MonthStripLabel, MonthStripMark } from "@pochimail/ui/components/month-strip";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const months = [
  { n: 1, name: "January", state: "saved" },
  { n: 2, name: "February", state: "saved" },
  { n: 3, name: "March", state: "saved" },
  { n: 4, name: "April", state: "missing" },
  { n: 5, name: "May", state: "missing" },
  { n: 6, name: "June", state: "none" },
  { n: 7, name: "July", state: "none" },
  { n: 8, name: "August", state: "saved" },
  { n: 9, name: "September", state: "none" },
  { n: 10, name: "October", state: "none" },
  { n: 11, name: "November", state: "none" },
  { n: 12, name: "December", state: "none" },
] as const;

const strip = () => (
  <div className="flex w-80 flex-col gap-1">
    <MonthStrip className="w-full">
      {months
        .filter((month) => month.n % 3 === 1)
        .map((month) => (
          <MonthStripLabel key={month.n} className="col-span-3 text-left">
            {month.name.slice(0, 3)}
          </MonthStripLabel>
        ))}
    </MonthStrip>
    <MonthStrip role="group" aria-label="2026 by month" className="w-full">
      {months.map((month) => (
        <MonthStripMark
          key={month.n}
          state={month.state}
          aria-label={`${month.name} 2026 · ${month.state}`}
          title={`${month.name} 2026 · ${month.state}`}
        />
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
