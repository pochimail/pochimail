import { z } from "zod";
import { MAIL_SERVICES } from "#shared/mail-services.ts";
import type { Transport } from "./transport.ts";

type BrowserTransport = Pick<Transport, "post" | "onMessage">;

const SIGN_IN_HOSTS = ["accounts.google.com", "login.microsoftonline.com"] as const;

const PASSWORD_PAGES: readonly string[] = Object.values(MAIL_SERVICES).flatMap(
  (service) => service.passwordPage ?? [],
);

export const isPasswordPage = (raw: string): boolean => PASSWORD_PAGES.includes(raw);

/** Where Outlook on the web shows a message: work or school accounts, then personal ones. */
const OUTLOOK_HOSTS = ["outlook.office365.com", "outlook.office.com", "outlook.live.com"] as const;

const isPageOn = (hosts: readonly string[], raw: string): boolean => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    hosts.includes(url.hostname)
  );
};

export const isSignInUrl = (raw: string): boolean => isPageOn(SIGN_IN_HOSTS, raw);

export const isOutlookPage = (raw: string): boolean => isPageOn(OUTLOOK_HOSTS, raw);

const requestSchema = z.object({
  id: z.number().int().nonnegative(),
  type: z.literal("open-browser"),
  url: z.string(),
});
const responseSchema = z.object({
  id: z.number().int().nonnegative(),
  type: z.literal("open-browser"),
  ok: z.boolean(),
});

export const serveOpenBrowser = (
  transport: BrowserTransport,
  open: (url: string) => Promise<void>,
): void => {
  transport.onMessage((data) => {
    const request = requestSchema.safeParse(data);
    if (!request.success) return;
    const { id, url } = request.data;
    const answer = (opened: boolean): void =>
      transport.post({ id, type: "open-browser", ok: opened });
    if (!isSignInUrl(url) && !isPasswordPage(url) && !isOutlookPage(url)) {
      answer(false);
      return;
    }
    open(new URL(url).href).then(
      () => answer(true),
      () => answer(false),
    );
  });
};

export const createBrowserOpener = (
  transport: BrowserTransport,
  timeoutMs = 5000,
): ((url: string) => Promise<void>) => {
  let nextId = 0;
  const pending = new Map<number, (opened: boolean) => void>();
  transport.onMessage((data) => {
    const response = responseSchema.safeParse(data);
    if (!response.success) return;
    pending.get(response.data.id)?.(response.data.ok);
    pending.delete(response.data.id);
  });

  return (url: string): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("the system browser did not open"));
      }, timeoutMs);
      pending.set(id, (opened) => {
        clearTimeout(timer);
        pending.delete(id);
        if (opened) resolve();
        else reject(new Error("the system browser did not open"));
      });
      transport.post({ id, type: "open-browser", url });
    });
};
