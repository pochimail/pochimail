import { z } from "zod";
import { MAIL_SERVICES, OAUTH_CONFIGS, PROVIDERS } from "#providers/registry.ts";
import type { Transport } from "./transport.ts";

type BrowserTransport = Pick<Transport, "post" | "onMessage">;

const SIGN_IN_HOSTS = OAUTH_CONFIGS.map((config) => new URL(config.authorizeUrl).hostname);

const PASSWORD_PAGES: readonly string[] = Object.values(MAIL_SERVICES).flatMap(
  (service) => service.passwordPage ?? [],
);

export const isPasswordPage = (raw: string): boolean => PASSWORD_PAGES.includes(raw);

const WEB_MAIL_HOSTS = [
  ...PROVIDERS.flatMap((entry) => entry.webHosts ?? []),
  ...Object.values(MAIL_SERVICES).flatMap((service) =>
    service.webmail === undefined ? [] : new URL(service.webmail).hostname,
  ),
];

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

export const isWebMailPage = (raw: string): boolean => isPageOn(WEB_MAIL_HOSTS, raw);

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
    if (!isSignInUrl(url) && !isPasswordPage(url) && !isWebMailPage(url)) {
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

/** Where one email can be opened. A Message-ID comes from the sender: it is never trusted. */
export interface EmailTarget {
  readonly messageId?: string;
  /** The webmail page: the email itself, or the service's home. */
  readonly web?: string;
}

export interface EmailApps {
  hasMailApp(): Promise<boolean>;
  /** False when there was nothing to open it with. */
  open(target: EmailTarget): Promise<boolean>;
}

const emailRequestSchema = z.object({
  id: z.number().int().nonnegative(),
  type: z.literal("open-email"),
  /** Left out to ask whether a mail app could open one. */
  target: z.object({ messageId: z.string().optional(), web: z.string().optional() }).optional(),
});
const emailResponseSchema = z.object({
  id: z.number().int().nonnegative(),
  type: z.literal("email-answer"),
  ok: z.boolean(),
});

export const serveEmailApps = (transport: BrowserTransport, apps: EmailApps): void => {
  transport.onMessage((data) => {
    const request = emailRequestSchema.safeParse(data);
    if (!request.success) return;
    const { id, target } = request.data;
    const answer = (ok: boolean): void => transport.post({ id, type: "email-answer", ok });
    const run = target === undefined ? apps.hasMailApp() : apps.open(target as EmailTarget);
    // The reason would name the link, so it goes nowhere.
    run.then(answer, () => answer(false));
  });
};

export const createEmailApps = (transport: BrowserTransport, timeoutMs = 5000): EmailApps => {
  let nextId = 0;
  const pending = new Map<number, (ok: boolean) => void>();
  transport.onMessage((data) => {
    const response = emailResponseSchema.safeParse(data);
    if (response.success) pending.get(response.data.id)?.(response.data.ok);
  });
  const ask = (target?: EmailTarget): Promise<boolean> =>
    new Promise((resolve) => {
      const id = nextId++;
      const done = (ok: boolean): void => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      pending.set(id, done);
      transport.post({ id, type: "open-email", ...(target === undefined ? {} : { target }) });
    });
  return { hasMailApp: () => ask(), open: ask };
};
