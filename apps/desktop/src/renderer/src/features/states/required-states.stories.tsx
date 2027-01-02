import { darkDecorator } from "@pochimail/ui/components/story-utils";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type * as React from "react";
import { PageSay } from "#renderer/lib/page-say.tsx";
import { needsReconnectState } from "./required-states.ts";

const noop = () => {};

function NeedsReconnect() {
  const t = useT();
  const lost = { name: "me@example.com", provider: "gmail", onReconnect: noop, onRemove: noop };
  return <PageSay state={needsReconnectState(lost, t)} />;
}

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

export const NeedsReconnecting = { render: () => <NeedsReconnect /> };

export const NeedsReconnectingDark = { ...NeedsReconnecting, decorators: [darkDecorator] };
