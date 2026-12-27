import { createServer, type TLSSocket } from "node:tls";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { createTestCertificate } from "./fake-imap-certificate.ts";
import { type FakeImapMessage, fetchReply } from "./fake-imap-replies.ts";

export const FAKE_IMAP_USER = "owner@example.com";
export const FAKE_IMAP_PASSWORD = "app-password";
export const FAKE_IMAP_TOKEN = "access-2";

type Fault = "drop" | "throttle" | "unavailable";

export interface FakeImapOptions {
  readonly condstore?: boolean;
  readonly keywords?: boolean;
}

const certificate = createTestCertificate();

const inSet = (set: string, uid: number, highest: number): boolean =>
  set.split(",").some((range) => {
    const [from = 0, to = from] = range.split(":").map((n) => (n === "*" ? highest : Number(n)));
    return uid >= Math.min(from, to) && uid <= Math.max(from, to);
  });

/** A scripted IMAP server over TLS on 127.0.0.1, holding one INBOX. */
export async function startFakeImapServer(options: FakeImapOptions = {}) {
  const condstore = options.condstore ?? true;
  const capabilities = `IMAP4rev1 AUTH=PLAIN AUTH=XOAUTH2${condstore ? " CONDSTORE ENABLE" : ""}`;
  let uidValidity = 1;
  let uidNext = 1;
  let modseq = 1;
  let messages: FakeImapMessage[] = [];
  let faults: { readonly command: string; readonly fault: Fault }[] = [];
  const commands: string[] = [];
  const sockets = new Set<TLSSocket>();

  const select = (tag: string) => [
    `* ${messages.length} EXISTS`,
    `* OK [UIDVALIDITY ${uidValidity}] ok`,
    `* OK [UIDNEXT ${uidNext}] ok`,
    condstore ? `* OK [HIGHESTMODSEQ ${modseq}] ok` : "* OK [NOMODSEQ] ok",
    `* OK [PERMANENTFLAGS (\\Seen${options.keywords === false ? "" : " \\*"})] ok`,
    `${tag} OK [READ-WRITE] done`,
  ];

  const search = (criteria: string): number[] => {
    const [key, value = ""] = criteria.split(" ");
    return messages
      .filter((m) => {
        if (key === "UID") return inSet(value, m.uid, uidNext - 1);
        return key === "MODSEQ" ? m.modseq >= Number(value) : true;
      })
      .map((m) => m.uid);
  };

  const credentialsOk = (mechanism: string, response: string): boolean => {
    const decoded = Buffer.from(response, "base64").toString("utf8");
    return mechanism === "PLAIN"
      ? decoded.endsWith(`\0${FAKE_IMAP_USER}\0${FAKE_IMAP_PASSWORD}`)
      : decoded.includes(`Bearer ${FAKE_IMAP_TOKEN}\x01`);
  };

  const serve = (socket: TLSSocket) => {
    let buffered = "";
    let login: { tag: string; mechanism: string } | undefined;
    const send = (...lines: string[]) => socket.write(`${lines.join("\r\n")}\r\n`);
    const handle = (line: string) => {
      if (login) {
        const { tag, mechanism } = login;
        login = undefined;
        if (credentialsOk(mechanism, line)) return send(`${tag} OK done`);
        return send(`${tag} NO [AUTHENTICATIONFAILED] wrong credentials`);
      }
      const [, tag = "", uid, name = "", rest = ""] = /^(\S+) (UID )?(\S+) ?(.*)$/.exec(line) ?? [];
      const command = name.toUpperCase();
      commands.push(`${uid ?? ""}${command} ${command === "AUTHENTICATE" ? "" : rest}`.trim());
      const fault = faults.find((f) => f.command === command)?.fault;
      if (fault) {
        faults = faults.filter((f) => f.command !== command);
        if (fault === "drop") return socket.destroy();
        if (fault === "unavailable") return send(`${tag} NO [UNAVAILABLE] try later`);
        return send(`${tag} BAD Request is throttled. Suggested Backoff Time: 20 milliseconds`);
      }
      switch (command) {
        case "CAPABILITY":
          return send(`* CAPABILITY ${capabilities}`, `${tag} OK done`);
        case "AUTHENTICATE":
          login = { tag, mechanism: rest.split(" ")[0] ?? "" };
          return send("+ ");
        case "LIST":
          return send('* LIST () "/" INBOX', `${tag} OK done`);
        case "SELECT":
        case "EXAMINE":
          return send(...select(tag));
        case "SEARCH":
          return send(`* SEARCH ${search(rest).join(" ")}`.trim(), `${tag} OK done`);
        case "FETCH": {
          const [set = "", ...items] = rest.split(" ");
          const found = messages.flatMap((m, i) =>
            inSet(set, m.uid, uidNext - 1) ? [fetchReply(m, i + 1, items.join(" "))] : [],
          );
          return send(...found, `${tag} OK done`);
        }
        case "LOGOUT":
          send("* BYE", `${tag} OK done`);
          return socket.end();
        default:
          return send(`${tag} OK done`);
      }
    };
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
    socket.on("data", (chunk) => {
      buffered += chunk.toString("utf8");
      const lines = buffered.split("\r\n");
      buffered = lines.pop() ?? "";
      for (const line of lines) handle(line);
    });
    send(`* OK [CAPABILITY ${capabilities}] ready`);
  };

  const server = createServer(certificate, serve);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  server.unref();
  const bound = server.address();

  return {
    endpoint: {
      host: "127.0.0.1",
      port: typeof bound === "object" && bound ? bound.port : 0,
      ca: certificate.cert,
    },
    commands,
    add(source: IncomingMessage, body: { text?: string; html?: string } = { text: "Hello" }) {
      modseq += 1;
      messages.push({ uid: uidNext++, modseq, seen: source.opened, source, ...body });
    },
    markSeen(id: string) {
      modseq += 1;
      for (const m of messages) if (m.source.id === id) Object.assign(m, { seen: true, modseq });
    },
    /** What a server does when it rebuilds a mailbox: same mail, new validity and UIDs. */
    renumber() {
      uidValidity += 1;
      uidNext = 100;
      messages = messages.map((m) => ({ ...m, uid: uidNext++ }));
    },
    failNext(command: "SEARCH" | "SELECT" | "EXAMINE" | "FETCH", fault: Fault) {
      faults.push({ command, fault });
    },
    close() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}
