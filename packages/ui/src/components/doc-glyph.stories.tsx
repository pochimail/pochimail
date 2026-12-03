import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const issuers = [
  ["invoice", "Harbor Energy"],
  ["payslip", "Common Works Ltd"],
  ["contract", "Bright Mobile"],
  ["id", "City Hall"],
  ["ticket", "Rail Co"],
  ["other", "Atlas Water"],
] as const;

const row = (items: readonly (readonly [(typeof issuers)[number][0], string | undefined])[]) => (
  <div className="flex flex-wrap gap-6">
    {items.map(([kind, issuer]) => (
      <DocGlyph key={`${kind}-${issuer}`} kind={kind} issuer={issuer} />
    ))}
  </div>
);

const meta = {
  title: "Components/DocGlyph",
  component: DocGlyph,
  decorators: [lightDecorator],
  args: { kind: "invoice", issuer: "Harbor Energy" },
  render: () => row(issuers),
} satisfies Meta<typeof DocGlyph>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Kinds: Story = {};
export const KindsDark: Story = { decorators: [darkDecorator] };
const longAndMissing = () =>
  row([
    [
      "invoice",
      "The Northern Regional Electricity and Gas Distribution Company of the Eastern Provinces",
    ],
    ["payslip", undefined],
    ["contract", "   "],
    ["id", "山田商店"],
    ["ticket", "42 Rail"],
    ["other", "x"],
  ]);

export const LongAndMissingIssuers: Story = { render: longAndMissing };
export const LongAndMissingIssuersDark: Story = {
  decorators: [darkDecorator],
  render: longAndMissing,
};
