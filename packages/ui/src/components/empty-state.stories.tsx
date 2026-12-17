import { EmptyState } from "@pochimail/ui/components/empty-state";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator, narrowDecorator } from "./story-utils";

const meta = {
  title: "Components/EmptyState",
  component: EmptyState,
  decorators: [lightDecorator],
  args: {
    object: "ledger",
    title: "Nothing done yet",
    description: "Each act you confirm gets a line here, with what changed, when, and Undo.",
    action: { label: "Back to overview", onClick: () => {} },
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Page: Story = {};
export const PageDark: Story = { decorators: [darkDecorator] };
export const Panel: Story = {
  args: {
    size: "panel",
    object: "tray",
    title: "Nobody is waiting on you",
    description: "People who wrote and expect a reply appear here after each check, oldest first.",
    action: undefined,
  },
};
export const PanelDark: Story = { ...Panel, decorators: [darkDecorator] };
export const PanelWithLink: Story = {
  args: {
    size: "panel",
    object: "folder",
    title: "A document opens here",
    description: "Choose an issuer to see its newest files and where each is saved.",
    action: { label: "Choose the folder now", onClick: () => {} },
  },
};
export const FailureWithSecondary: Story = {
  args: {
    object: "mailbox",
    title: "I lost access to your Gmail",
    description: "Google asked you to sign in again. Your sorting and settings are safe.",
    action: { label: "Reconnect", onClick: () => {} },
    secondaryAction: { label: "Remove account", onClick: () => {} },
  },
};
export const FailureDark: Story = { ...FailureWithSecondary, decorators: [darkDecorator] };
export const LongFrench: Story = {
  decorators: [narrowDecorator],
  args: {
    object: "plane",
    title: "Je n’ai pas pu télécharger le modèle de l’assistant",
    description: "Je peux trier avec des règles simples pendant que vous réessayez.",
    action: { label: "Réessayer le téléchargement", onClick: () => {} },
    secondaryAction: { label: "Continuer avec les règles", onClick: () => {} },
  },
};
export const LongJapanese: Story = {
  decorators: [narrowDecorator],
  args: {
    size: "panel",
    object: "pigeonholes",
    title: "古いメールがたまると、ここに手順が並びます",
    description: "チェックのたびに、大きいものから順に、整理の手順を用意します。",
  },
};
