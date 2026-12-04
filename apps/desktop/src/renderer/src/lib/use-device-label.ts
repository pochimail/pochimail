import { useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** What to call this computer in words ("Mac", "PC", else "device"): the name is "device" until the worker has answered. */
export function useDeviceLabel(): string {
  const client = useWorkerClient();
  const locale = useLocale();
  const name = useQuery({
    queryKey: queryKeys.deviceName(),
    queryFn: () => client.call("device.name"),
  });
  return deviceLabel(name.data ?? "device", locale);
}
