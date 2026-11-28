import { describe, expect, it } from "vitest";
import {
  createHostAllowlist,
  egressPolicy,
  matchesAllowlistEntry,
  STATIC_EGRESS_HOSTS,
} from "./allowlist.ts";

describe("host allow-list", () => {
  // Guards: a mis-set wildcard would turn the deny-by-default policy into allow-all for that suffix.
  it("rejects wildcard and path entries at configuration time", () => {
    expect(() => createHostAllowlist(["*.example.com"])).toThrow();
    expect(() => createHostAllowlist(["example.com/path"])).toThrow();
    expect(() => createHostAllowlist(["example.com"])).not.toThrow(); // exact portless hosts are fine
  });
});

describe("egress policy matching", () => {
  // Guards: a lookalike host, another scheme or port, or a trailing-dot spelling slipping past the exact-host rule.
  it("allows exact hosts only, whatever the case or trailing dot, and refuses other schemes, ports, credentials and junk", () => {
    const policy = egressPolicy.create();
    expect(policy.allows("https://gmail.googleapis.com/gmail/v1/users/me")).toBe(true);
    expect(policy.allows("https://GMAIL.googleapis.com./x")).toBe(true);
    expect(policy.allows(new URL("https://oauth2.googleapis.com/token"))).toBe(true);
    for (const denied of [
      "https://gmail.googleapis.com.evil.example/x",
      "https://evil-gmail.googleapis.com/x",
      "https://gmail.googleapis.com:8443/x",
      "ftp://gmail.googleapis.com/x",
      "file:///etc/passwd",
      "not a url",
      "https://example.com/",
    ])
      expect(policy.allows(denied), denied).toBe(false);
    expect(policy.hosts()).toEqual([...STATIC_EGRESS_HOSTS]);
  });

  // Guards: ports ignored in an entry, or an IPv6 entry mis-split.
  it("matches an entry's recorded port, the default port of its scheme, and bracketed IPv6", () => {
    const at = (entry: string, url: string) => matchesAllowlistEntry(entry, new URL(url));
    expect(at("localhost:8080", "http://localhost:8080/x")).toBe(true);
    expect(at("localhost:8080", "http://localhost/x")).toBe(false);
    expect(at("example.test:443", "https://example.test/x")).toBe(true);
    expect(at("example.test:443", "http://example.test/x")).toBe(false);
    expect(matchesAllowlistEntry("[::1]:9000", new URL("http://[::1]:9000/"))).toBe(true);
    expect(matchesAllowlistEntry("[::1", new URL("http://[::1]/"))).toBe(false);
    expect(matchesAllowlistEntry("[::1]", new URL("http://[::1]:9000/"))).toBe(false);
  });

  // Guards: the model-download and update-check hosts leaking into the mail client's policy.
  it("keeps the model-download and update hosts out of the mail policy", () => {
    expect(egressPolicy.create().allows("https://huggingface.co/x")).toBe(false);
    expect(egressPolicy.createForModelDownloads().allows("https://huggingface.co/x")).toBe(true);
    expect(egressPolicy.createForUpdateCheck().allows("https://github.com/x")).toBe(true);
    expect(egressPolicy.createForUpdateCheck().allows("https://gmail.googleapis.com/x")).toBe(
      false,
    );
  });
});
