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

const meta = {
  title: "Components/DocGlyph",
  component: DocGlyph,
  decorators: [lightDecorator],
  args: { kind: "invoice", issuer: "Harbor Energy" },
  render: () => (
    <div className="flex gap-6">
      {issuers.map(([kind, issuer]) => (
        <DocGlyph key={kind} kind={kind} issuer={issuer} />
      ))}
    </div>
  ),
} satisfies Meta<typeof DocGlyph>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Kinds: Story = {};
export const KindsDark: Story = { decorators: [darkDecorator] };
