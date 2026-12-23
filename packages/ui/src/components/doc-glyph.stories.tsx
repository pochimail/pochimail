import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const kinds = ["invoice", "payslip", "contract", "id", "ticket", "other"] as const;

const meta = {
  title: "Components/DocGlyph",
  component: DocGlyph,
  decorators: [lightDecorator],
  args: { kind: "invoice" },
  render: () => (
    <div className="flex flex-wrap gap-6">
      {kinds.map((kind) => (
        <DocGlyph key={kind} kind={kind} />
      ))}
    </div>
  ),
} satisfies Meta<typeof DocGlyph>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Kinds: Story = {};
export const KindsDark: Story = { decorators: [darkDecorator] };
