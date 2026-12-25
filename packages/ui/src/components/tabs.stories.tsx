import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, lightDecorator, narrowDecorator } from "./story-utils";

function Example({ first, second }: { first: string; second: string }) {
  return (
    <Tabs defaultValue="first">
      <TabsList aria-label={`${first} / ${second}`}>
        <TabsTrigger value="first">{first}</TabsTrigger>
        <TabsTrigger value="second">{second}</TabsTrigger>
      </TabsList>
      <TabsContent value="first" className="pt-4">
        {first}
      </TabsContent>
      <TabsContent value="second" className="pt-4">
        {second}
      </TabsContent>
    </Tabs>
  );
}

const meta = {
  title: "Components/Tabs",
  component: Tabs,
  decorators: [lightDecorator],
  render: () => <Example first="Today" second="Your mailbox" />,
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Light: Story = {};
export const Dark: Story = { decorators: [darkDecorator] };
export const LongFrench: Story = {
  decorators: [narrowDecorator],
  render: () => <Example first="Aujourd’hui" second="Votre boîte de messagerie" />,
};
export const LongJapanese: Story = {
  decorators: [narrowDecorator],
  render: () => <Example first="今日" second="メールボックス" />,
};
