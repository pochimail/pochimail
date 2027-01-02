import { Button } from "@pochimail/ui/components/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetCornerClose,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@pochimail/ui/components/sheet";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

const meta = {
  title: "Components/Sheet",
  component: Sheet,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof meta>;

const ExampleSheet = ({
  container,
  ...args
}: React.ComponentProps<typeof Sheet> & { container?: HTMLElement | null }) => (
  <Sheet {...args}>
    <SheetTrigger asChild>
      <Button variant="secondary">Open</Button>
    </SheetTrigger>
    <SheetContent container={container}>
      <SheetHeader>
        <p className="text-ui text-muted-foreground">
          From Pochi · 19 November 2026 · on this computer
        </p>
        <SheetTitle>While you were away</SheetTitle>
        <SheetDescription>I checked 128 new emails.</SheetDescription>
      </SheetHeader>
      <dl className="grid grid-cols-3 gap-4">
        {[
          ["128", "checked"],
          ["9", "to review"],
          ["340 MB", "to free"],
        ].map(([figure, label]) => (
          <div key={label}>
            <dd className="font-display text-3xl tabular-nums">{figure}</dd>
            <dt className="text-ui text-muted-foreground">{label}</dt>
          </div>
        ))}
      </dl>
      <div className="flex justify-end gap-2">
        <SheetClose asChild>
          <Button variant="ghost">Later</Button>
        </SheetClose>
        <Button>Review 9 emails</Button>
      </div>
      <SheetCornerClose />
    </SheetContent>
  </Sheet>
);

export const Desktop: Story = {
  render: (args) => <ExampleSheet {...args} />,
  args: { defaultOpen: true },
};

function PhoneFrame(args: React.ComponentProps<typeof Sheet>) {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  return (
    <div
      ref={setFrame}
      className="relative h-160 w-97.5 overflow-hidden border"
      style={{ contain: "layout paint" }}
    >
      {frame ? <ExampleSheet {...args} container={frame} /> : null}
    </div>
  );
}

export const Phone: Story = {
  render: (args) => <PhoneFrame {...args} />,
  args: { defaultOpen: true },
};
