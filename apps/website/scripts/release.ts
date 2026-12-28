import type { Release } from "../src/context.ts";

const SUM_LINE = /^([0-9a-f]{64}) {2}(\S+)$/gm;
const VERSION = /^v(\d+\.\d+\.\d+)\/SHA256SUMS$/;

const answer = async (get: typeof fetch, url: string, init?: RequestInit): Promise<Response> => {
  const response = await get(url, { ...init, signal: AbortSignal.timeout(10_000) });
  if (response.status >= 400) throw new Error(`${url} answered ${response.status}`);
  return response;
};

/* GitHub's "latest" address never answers with a draft or a prerelease. */
export const latestRelease = async (
  repositoryUrl: string,
  installers: readonly string[],
  get: typeof fetch,
): Promise<Release | undefined> => {
  try {
    const latest = `${repositoryUrl}/releases/latest/download/SHA256SUMS`;
    const location = (await answer(get, latest, { redirect: "manual" })).headers.get("location");
    const downloads = `${repositoryUrl}/releases/download/`;
    const version = location?.startsWith(downloads)
      ? location.slice(downloads.length).match(VERSION)?.[1]
      : undefined;
    if (!location || !version) throw new Error(`${latest} names no version`);
    const sums = await (await answer(get, location)).text();
    const hashes = new Map([...sums.matchAll(SUM_LINE)].map(([, hash, file]) => [file, hash]));
    return {
      version,
      files: installers.map((name) => {
        const sha256 = hashes.get(name);
        if (!sha256) throw new Error(`SHA256SUMS lists no ${name}`);
        return { name, sha256 };
      }),
    };
  } catch (error) {
    console.warn(`website built without release downloads: ${String(error)}`);
    return undefined;
  }
};
