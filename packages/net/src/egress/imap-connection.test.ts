import { describe, expect, it } from "vitest";
import { createImapConnection } from "./imap-connection.ts";

describe("IMAP connection", () => {
  it("takes a certificate authority only for a server on this computer", () => {
    // Guards: a shipped caller replacing the trusted roots of a real mail server.
    const connect = () =>
      createImapConnection(
        { host: "imap.example.com", port: 993, ca: "certificate" },
        { user: "owner@example.com", pass: "password" },
      );
    expect(connect).toThrow(/only accepted/);
  });
});
