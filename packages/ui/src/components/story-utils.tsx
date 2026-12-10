import type { Decorator } from "@storybook/react-vite";

const darkDecorator: Decorator = (Story) => (
  <div className="dark w-160 max-w-full rounded-xl bg-background p-6 text-foreground">
    <Story />
  </div>
);

const lightDecorator: Decorator = (Story) => (
  <div className="w-160 max-w-full p-6">
    <Story />
  </div>
);

const narrowDecorator: Decorator = (Story) => (
  <div className="w-80 max-w-full border border-dashed border-border p-2">
    <Story />
  </div>
);

export { darkDecorator, lightDecorator, narrowDecorator };
