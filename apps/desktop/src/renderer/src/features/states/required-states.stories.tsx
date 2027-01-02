import { darkDecorator } from "@pochimail/ui/components/story-utils";
import type * as React from "react";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { NeedsReconnectState } from "./required-states.tsx";

const noop = () => {};

export default {
  title: "States/Required states",
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-85 max-w-full p-6">
        <Story />
      </div>
    ),
  ],
};

export const NeedsReconnecting = {
  render: () => (
    <NeedsReconnectState
      name="me@example.com"
      provider="gmail"
      onAction={noop}
      onSecondary={noop}
    />
  ),
};
export const EmptyCategory = { render: () => <EmptyCategoryState /> };

const dark = [darkDecorator];
export const NeedsReconnectingDark = { ...NeedsReconnecting, decorators: dark };
export const EmptyCategoryDark = { ...EmptyCategory, decorators: dark };
