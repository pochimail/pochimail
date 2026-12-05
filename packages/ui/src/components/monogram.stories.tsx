import { Monogram } from "@pochimail/ui/components/monogram";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const issuers = ["Harbor Energy", "Northwind Telecom", "Atlas", "山田商店", "Pixel Cloud", "x"];

const row = () => (
  <div className="flex flex-wrap gap-4">
    {issuers.map((issuer) => (
      <Monogram key={issuer} issuer={issuer} />
    ))}
  </div>
);

const meta = {
  title: "Components/Monogram",
  component: Monogram,
  decorators: [lightDecorator],
  args: { issuer: "Harbor Energy" },
  render: row,
} satisfies Meta<typeof Monogram>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Issuers: Story = {};
export const IssuersDark: Story = { decorators: [darkDecorator] };
