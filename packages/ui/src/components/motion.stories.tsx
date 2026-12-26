import { Button } from "@pochimail/ui/components/button";
import { Checkbox } from "@pochimail/ui/components/checkbox";
import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@pochimail/ui/components/sheet";
import { StatusStrip } from "@pochimail/ui/components/status-strip";
import { Switch } from "@pochimail/ui/components/switch";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";

const meta = {
  title: "Motion/Catalog",
  parameters: { layout: "padded" },
  args: { animations: true },
  argTypes: { animations: { control: "boolean", name: "Animations setting" } },
  decorators: [
    (Story, { args }) => (
      <MotionProvider animations={args["animations"] as boolean}>
        <div className="w-105 max-w-full">
          <Story />
        </div>
      </MotionProvider>
    ),
  ],
} satisfies Meta<{ animations: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

const findings = [
  "Labeled 214 emails as Job search",
  "Found 120 newsletters",
  "Archived 1,204 old promotions",
];

export const LiveProgress: Story = {
  render: () => {
    const [run, setRun] = useState(0);
    const [step, setStep] = useState(0);
    // biome-ignore lint/correctness/useExhaustiveDependencies: `run` restarts the replay.
    useEffect(() => {
      setStep(0);
      const id = setInterval(() => setStep((s) => Math.min(s + 1, findings.length)), 1400);
      return () => clearInterval(id);
    }, [run]);
    return (
      <div className="flex flex-col gap-4">
        <StatusStrip
          progress={step * 33}
          headline="Sorting privately on this computer"
          status={findings[Math.max(0, step - 1)] ?? ""}
        />
        <Button variant="secondary" size="sm" onClick={() => setRun((r) => r + 1)}>
          Replay
        </Button>
      </div>
    );
  },
};

export const SheetArrives: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button>Open</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Sheet</SheetTitle>
          <SheetDescription>I checked 18,402 emails.</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
};

export const ScreenToScreen: Story = {
  render: () => {
    const [screen, setScreen] = useState(1);
    return (
      <div className="flex flex-col items-start gap-4">
        <div key={screen} className="animate-screen-in font-display text-2xl">
          Screen {screen}
        </div>
        <Button size="sm" onClick={() => setScreen((s) => s + 1)}>
          Next
        </Button>
      </div>
    );
  },
};

export const ChoicesRespond: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <Checkbox aria-label="Choice" />
      <Switch aria-label="Setting" />
    </div>
  ),
};
