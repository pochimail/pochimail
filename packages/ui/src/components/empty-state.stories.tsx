import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator, narrowDecorator } from "./story-utils";

const meta = {
  title: "Components/EmptyState",
  component: EmptyState,
  decorators: [lightDecorator],
  args: { object: "ledger" },
  render: (args) => (
    <EmptyState {...args}>
      <EmptyStateTitle>Nothing done yet</EmptyStateTitle>
      <EmptyStateDescription>
        Each act you confirm gets a line here, with what changed, when, and Undo.
      </EmptyStateDescription>
      <EmptyStateActions>
        <Button>Back to overview</Button>
      </EmptyStateActions>
    </EmptyState>
  ),
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Page: Story = {};
export const PageDark: Story = { decorators: [darkDecorator] };
export const Panel: Story = {
  args: { size: "panel", object: "tray" },
  render: (args) => (
    <EmptyState {...args}>
      <EmptyStateTitle>Nobody is waiting on you</EmptyStateTitle>
      <EmptyStateDescription>
        People who wrote and expect a reply appear here after each check, oldest first.
      </EmptyStateDescription>
    </EmptyState>
  ),
};
export const PanelDark: Story = { ...Panel, decorators: [darkDecorator] };
export const PanelWithLink: Story = {
  args: { size: "panel", object: "folder" },
  render: (args) => (
    <EmptyState {...args}>
      <EmptyStateTitle>A document opens here</EmptyStateTitle>
      <EmptyStateDescription>
        Choose an issuer to see its newest files and where each is saved.
      </EmptyStateDescription>
      <EmptyStateActions>
        <Button variant="link" size="inline">
          Choose the folder now
        </Button>
      </EmptyStateActions>
    </EmptyState>
  ),
};
export const FailureWithSecondary: Story = {
  args: { object: "mailbox" },
  render: (args) => (
    <EmptyState {...args}>
      <EmptyStateTitle>I lost access to your Gmail</EmptyStateTitle>
      <EmptyStateDescription>
        Google asked you to sign in again. Your sorting and settings are safe.
      </EmptyStateDescription>
      <EmptyStateActions>
        <Button>Reconnect</Button>
        <Button variant="ghost" className="text-muted-foreground">
          Remove account
        </Button>
      </EmptyStateActions>
    </EmptyState>
  ),
};
export const FailureDark: Story = { ...FailureWithSecondary, decorators: [darkDecorator] };
export const LongFrench: Story = {
  decorators: [narrowDecorator],
  args: { object: "plane" },
  render: (args) => (
    <EmptyState {...args}>
      <EmptyStateTitle>Je n’ai pas pu télécharger le modèle de l’assistant</EmptyStateTitle>
      <EmptyStateDescription>
        Je peux trier avec des règles simples pendant que vous réessayez.
      </EmptyStateDescription>
      <EmptyStateActions>
        <Button>Réessayer le téléchargement</Button>
        <Button variant="ghost" className="text-muted-foreground">
          Continuer avec les règles
        </Button>
      </EmptyStateActions>
    </EmptyState>
  ),
};
export const LongJapanese: Story = {
  decorators: [narrowDecorator],
  args: { size: "panel", object: "pigeonholes" },
  render: (args) => (
    <EmptyState {...args}>
      <EmptyStateTitle>古いメールがたまると、ここに手順が並びます</EmptyStateTitle>
      <EmptyStateDescription>
        チェックのたびに、大きいものから順に、整理の手順を用意します。
      </EmptyStateDescription>
      <EmptyStateActions>
        <Button variant="link" size="inline">
          Back to overview
        </Button>
      </EmptyStateActions>
    </EmptyState>
  ),
};
