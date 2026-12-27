import { ISPDB } from "./ispdb.ts";

interface ImapPreset {
  readonly host: string;
  readonly port: number;
  /** TLS from the first byte, the only kind `net` opens. */
  readonly security: "tls";
  readonly auth: "password" | "app-password";
}

const PROVIDERS = [
  { server: ISPDB.icloud, auth: "app-password" },
  // The snapshot lists only Fastmail's mail-exchange domain.
  { server: ISPDB.fastmail, auth: "app-password", ownDomains: ["fastmail.com", "fastmail.fm"] },
  { server: ISPDB.yahoo, auth: "app-password" },
  { server: ISPDB.gmxCom, auth: "password" },
  { server: ISPDB.gmxNet, auth: "password" },
] as const;

const BY_DOMAIN: ReadonlyMap<string, ImapPreset> = new Map(
  PROVIDERS.flatMap((provider) => {
    const { server, auth } = provider;
    const preset: ImapPreset = {
      host: server.hostname,
      port: server.port,
      security: "tls",
      auth,
    };
    const own = "ownDomains" in provider ? provider.ownDomains : [];
    return [...server.domains, ...own].map((domain) => [domain, preset] as const);
  }),
);

/** Looks the domain up in the bundled list; `null` means the server is typed by hand. */
export function resolvePreset(address: string): ImapPreset | null {
  const at = address.lastIndexOf("@");
  if (at < 1) return null;
  const domain = address.slice(at + 1).trim();
  return BY_DOMAIN.get(domain.toLowerCase()) ?? null;
}
