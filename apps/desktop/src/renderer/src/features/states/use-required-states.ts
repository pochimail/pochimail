import { useEffect, useReducer } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import {
  noRequiredStates,
  type RequiredStateEvent,
  reduceRequiredStates,
} from "./required-state-reducer.ts";

export function useRequiredStates(client: Pick<RpcClient, "subscribe">) {
  const [states, dispatch] = useReducer(reduceRequiredStates, noRequiredStates);
  useEffect(() => {
    try {
      return client.subscribe("app.events", undefined, (event) => dispatch(event));
    } catch (error) {
      logFailure("app.state", error);
      return undefined;
    }
  }, [client]);
  return [states, dispatch as (event: RequiredStateEvent) => void] as const;
}
