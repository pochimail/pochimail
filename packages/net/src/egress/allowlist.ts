export const canonicalHost = (host: string): string => {
  const lower = host.toLowerCase();
  return lower.length > 1 && lower.endsWith(".") ? lower.slice(0, -1) : lower;
};

export const STATIC_EGRESS_HOSTS: readonly string[] = [
  "gmail.googleapis.com",
  "oauth2.googleapis.com",
  "graph.microsoft.com",
  "login.microsoftonline.com",
];

const MODEL_DOWNLOAD_HOSTS: readonly string[] = [
  "huggingface.co",
  "us.aws.cdn.hf.co",
  "us.gcp.cdn.hf.co",
  "cdn-lfs-us-1.hf.co",
  "cdn-lfs-eu-1.hf.co",
  "transfer.xethub.hf.co",
  "transfer.xethub-eu.hf.co",
];

const UPDATE_CHECK_HOSTS: readonly string[] = [
  "github.com",
  "release-assets.githubusercontent.com",
];

export interface HostAllowlist {
  hosts(): readonly string[];
  allows(rawUrl: string | URL): boolean;
}

const normaliseHost = (raw: string): string => {
  const host = canonicalHost(raw.trim());
  if (host === "" || host.includes("*") || /\s/.test(host))
    throw new Error("Invalid egress host: expected one exact host name");
  let parsed: URL;
  try {
    parsed = new URL(`https://${host}`);
  } catch {
    throw new Error("Invalid egress host: expected one exact host name");
  }
  if (canonicalHost(parsed.hostname) !== host)
    throw new Error("Invalid egress host: expected one exact host name");
  return host;
};

const splitEntry = (entry: string): { host: string; port: string | undefined } => {
  if (entry.startsWith("[")) {
    const close = entry.indexOf("]");
    if (close === -1) return { host: entry, port: undefined };
    const tail = entry.slice(close + 1);
    return {
      host: entry.slice(0, close + 1),
      port: tail.startsWith(":") ? tail.slice(1) : undefined,
    };
  }
  const colon = entry.indexOf(":");
  return colon === -1
    ? { host: entry, port: undefined }
    : { host: entry.slice(0, colon), port: entry.slice(colon + 1) };
};

const defaultPort = (protocol: string): string => {
  if (protocol === "http:") return "80";
  if (protocol === "https:") return "443";
  return "";
};

export const matchesAllowlistEntry = (entry: string, url: URL): boolean => {
  const { host, port } = splitEntry(entry);
  if (canonicalHost(url.hostname) !== host) return false;
  if (port === undefined) return url.port === "";
  const effectivePort = url.port === "" ? defaultPort(url.protocol) : url.port;
  return effectivePort === port;
};

const NETWORK_PROTOCOLS = new Set(["http:", "https:"]);

export const createHostAllowlist = (
  staticHosts: readonly string[] = STATIC_EGRESS_HOSTS,
): HostAllowlist => {
  const staticEntries = staticHosts.map(normaliseHost);

  return {
    hosts: () => [...staticEntries],
    allows: (rawUrl) => {
      let url: URL;
      try {
        url = rawUrl instanceof URL ? rawUrl : new URL(rawUrl);
      } catch {
        return false;
      }
      if (url.hostname === "" || !NETWORK_PROTOCOLS.has(url.protocol)) return false;
      return staticEntries.some((entry) => matchesAllowlistEntry(entry, url));
    },
  };
};

export const egressPolicy = {
  staticHosts: STATIC_EGRESS_HOSTS,
  create: (): HostAllowlist => createHostAllowlist(STATIC_EGRESS_HOSTS),
  createForModelDownloads: (): HostAllowlist => createHostAllowlist(MODEL_DOWNLOAD_HOSTS),
  createForUpdateCheck: (): HostAllowlist => createHostAllowlist(UPDATE_CHECK_HOSTS),
} as const;
