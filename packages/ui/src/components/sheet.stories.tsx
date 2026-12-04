import { Button } from "@pochimail/ui/components/button";
import { PillRadioGroup, PillRadioGroupItem } from "@pochimail/ui/components/pill-radio-group";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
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

/** A sheet with plain primitives: a header, a few figures, a choice and two actions. */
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
        <p className="text-ui text-muted-foreground">From Pochi · 19 November 2026 · on this Mac</p>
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
      <PillRadioGroup defaultValue="weekly" aria-label="Keep it tidy">
        <PillRadioGroupItem value="weekly">Once a week</PillRadioGroupItem>
        <PillRadioGroupItem value="daily">Once a day</PillRadioGroupItem>
      </PillRadioGroup>
      <SheetFooter>
        <SheetClose asChild>
          <Button variant="ghost">Later</Button>
        </SheetClose>
        <Button>Review 9 emails</Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
);

export const Desktop: Story = {
  render: (args) => <ExampleSheet {...args} />,
  args: { defaultOpen: true },
};

/** Mounted inside a 390px frame (`contain` makes the fixed layer relative to it), so the bottom-sheet layout shows on any viewport. */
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
