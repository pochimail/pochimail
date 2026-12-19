import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator, narrowDecorator } from "./story-utils";

const meta = {
  title: "Components/NextUp",
  component: NextUp,
  decorators: [lightDecorator],
  args: { title: "What comes next" },
} satisfies Meta<typeof NextUp>;

export default meta;
type Story = StoryObj<typeof meta>;

const steps = (
  <>
    <NextUpStep
      state="done"
      object="mailbox"
      title="Connect"
      description="Your Gmail is connected, read-only."
    />
    <NextUpStep
      state="now"
      object="trayFull"
      title={
        <>
          Read <NextUpNow>now</NextUpNow>
        </>
      }
      description="Headers only, about 3 minutes."
    />
    <NextUpStep
      object="pigeonholes"
      title="Sort"
      description="Moves land in Clean up, biggest first."
    />
  </>
);

export const ThreeSteps: Story = { args: { children: steps } };
export const ThreeStepsDark: Story = { args: { children: steps }, decorators: [darkDecorator] };
export const ThreeStepsNarrow: Story = { args: { children: steps }, decorators: [narrowDecorator] };
export const OneStep: Story = {
  args: {
    children: (
      <NextUpStep
        state="now"
        object="ledger"
        title={
          <>
            Your first act <NextUpNow>now</NextUpNow>
          </>
        }
        description="Each act you confirm gets a line here, with Undo."
      />
    ),
  },
};
export const NoSteps: Story = { args: { children: null } };
export const LongTitles: Story = {
  decorators: [narrowDecorator],
  args: {
    title: "Ce qui vient ensuite",
    children: (
      <>
        <NextUpStep
          state="done"
          object="mailbox"
          title="Connecter votre compte professionnel"
          description="Votre messagerie est connectée en lecture seule."
        />
        <NextUpStep
          object="cabinet"
          title="Ranger les factures et les fiches de paie"
          description="Je propose de les enregistrer dans votre dossier."
        />
      </>
    ),
  },
};
