import { Icon } from "@pochimail/ui/components/icon";
import {
  RecommendationAction,
  RecommendationContent,
  RecommendationDescription,
  RecommendationIcon,
  RecommendationMeta,
  RecommendationRow,
  RecommendationTitle,
} from "@pochimail/ui/components/recommendation-row";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator, narrowDecorator } from "./story-utils";

const row = (title: string, description: string, meta: string, action: string) => () => (
  <ul className="m-0 border-y border-border p-0">
    <RecommendationRow>
      <RecommendationIcon>
        <Icon name="unsub" />
      </RecommendationIcon>
      <RecommendationContent>
        <RecommendationTitle>{title}</RecommendationTitle>
        <RecommendationDescription>{description}</RecommendationDescription>
      </RecommendationContent>
      <RecommendationMeta>{meta}</RecommendationMeta>
      <RecommendationAction>{action}</RecommendationAction>
    </RecommendationRow>
  </ul>
);

const meta = {
  title: "Components/RecommendationRow",
  component: RecommendationRow,
  decorators: [lightDecorator],
  render: row(
    "Unsubscribe from 120 newsletters",
    "You haven’t opened any of them in 6 months. 10,410 emails.",
    "1.2 GB",
    "Review",
  ),
} satisfies Meta<typeof RecommendationRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const Narrow: Story = { decorators: [narrowDecorator] };
export const LongFrench: Story = {
  decorators: [narrowDecorator],
  render: row(
    "Se désabonner de 120 newsletters que vous ne lisez plus",
    "Vous n’en avez ouvert aucune depuis six mois. 10 410 emails.",
    "1,2 Go",
    "Examiner",
  ),
};
export const LongJapanese: Story = {
  decorators: [narrowDecorator],
  render: row(
    "120件のニュースレターの配信を停止する",
    "6か月間、一度も開いていません。10,410件のメール。",
    "1.2 GB",
    "確認する",
  ),
};
