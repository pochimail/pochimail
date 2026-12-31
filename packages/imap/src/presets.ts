import { ISPDB } from "./ispdb.ts";

export type ImapProviderId = "icloud" | "fastmail" | "yahoo" | "gmx";

interface ImapPreset {
  readonly provider: ImapProviderId;
  readonly host: string;
  readonly port: number;
  /** TLS from the first byte, the only kind `net` opens. */
  readonly security: "tls";
  readonly auth: "password" | "app-password";
}

const PROVIDERS = [
  { id: "icloud", server: ISPDB.icloud, auth: "app-password" },
  // The snapshot lists only Fastmail's mail-exchange domain.
  {
    id: "fastmail",
    server: ISPDB.fastmail,
    auth: "app-password",
    ownDomains: ["fastmail.com", "fastmail.fm"],
  },
  { id: "yahoo", server: ISPDB.yahoo, auth: "app-password" },
  { id: "gmx", server: ISPDB.gmxCom, auth: "password" },
  { id: "gmx", server: ISPDB.gmxNet, auth: "password" },
] as const;

const presetOf = ({ id, server, auth }: (typeof PROVIDERS)[number]): ImapPreset => ({
  provider: id,
  host: server.hostname,
  port: server.port,
  security: "tls",
  auth,
});

const BY_DOMAIN: ReadonlyMap<string, ImapPreset> = new Map(
  PROVIDERS.flatMap((provider) => {
    const preset = presetOf(provider);
    const own = "ownDomains" in provider ? provider.ownDomains : [];
    return [...provider.server.domains, ...own].map((domain) => [domain, preset] as const);
  }),
);

/** Looks the domain up in the bundled list; `null` means the server is typed by hand. */
export function resolvePreset(address: string): ImapPreset | null {
  const at = address.lastIndexOf("@");
  if (at < 1) return null;
  const domain = address.slice(at + 1).trim();
  return BY_DOMAIN.get(domain.toLowerCase()) ?? null;
}

/** The provider a typed or stored server belongs to. */
export function providerAt(host: string): ImapProviderId | null {
  return PROVIDERS.find(({ server }) => server.hostname === host.toLowerCase())?.id ?? null;
}

/** The server of a provider picked by name: the address's own when it is one of theirs. */
export function presetFor(provider: ImapProviderId, address: string): ImapPreset | null {
  const own = resolvePreset(address);
  if (own?.provider === provider) return own;
  const first = PROVIDERS.find(({ id }) => id === provider);
  return first === undefined ? null : presetOf(first);
}
