import { ICON_NAMES, Icon } from "@pochimail/ui/components/icon";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = { title: "Components/Icon" } satisfies Meta;

export default meta;

export const Glyphs: StoryObj<typeof meta> = {
  render: () => (
    <ul className="m-0 flex list-none flex-wrap gap-4 p-0 text-foreground">
      {ICON_NAMES.map((name) => (
        <li key={name} className="flex w-20 flex-col items-center gap-2 text-caption">
          <Icon name={name} />
          {name}
        </li>
      ))}
    </ul>
  ),
};
