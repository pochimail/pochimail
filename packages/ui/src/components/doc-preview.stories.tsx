import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import { DocPreview, DocPreviewStack } from "@pochimail/ui/components/doc-preview";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator } from "./story-utils";

const PAGE = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120"><rect width="90" height="120" fill="white"/><rect x="8" y="10" width="40" height="8" fill="black"/><g fill="gray"><rect x="8" y="30" width="74" height="3"/><rect x="8" y="38" width="70" height="3"/><rect x="8" y="46" width="74" height="3"/><rect x="8" y="54" width="60" height="3"/></g><rect x="52" y="100" width="30" height="6" fill="black"/></svg>',
)}`;

const previews = () => (
  <div className="flex items-end gap-10 pt-4 pl-2">
    <DocPreview>
      <img src={PAGE} alt="" />
    </DocPreview>
    <DocPreviewStack>
      <DocPreview>
        <img src={PAGE} alt="" />
      </DocPreview>
    </DocPreviewStack>
    <DocPreviewStack>
      <DocGlyph kind="invoice" issuer="Harbor Energy" />
    </DocPreviewStack>
  </div>
);

const meta = {
  title: "Components/DocPreview",
  component: DocPreview,
  decorators: [lightDecorator],
  render: previews,
} satisfies Meta<typeof DocPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnThisDevice: Story = {};
export const OnThisDeviceDark: Story = { decorators: [darkDecorator] };
