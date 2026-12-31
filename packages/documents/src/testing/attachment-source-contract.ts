import type { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { AttachmentSource } from "../ports/attachment-source.ts";

export interface AttachmentSourceHarness {
  readonly source: AttachmentSource;
  readonly account: AccountId;
  attach(
    messageId: string,
    file: { readonly name: string; readonly mimeType: string; readonly bytes: Uint8Array },
  ): void;
}

const live = () => new AbortController().signal;
const pdf = {
  name: "invoice.pdf",
  mimeType: "application/pdf",
  bytes: new Uint8Array([0, 200, 7]),
};

const checks: readonly Check<AttachmentSourceHarness>[] = [
  check(
    "lists name, type and size for the asked messages only (guards a file saved for the wrong email)",
    async ({ source, account, attach }) => {
      attach("msg-1", pdf);
      attach("msg-2", { ...pdf, name: "other.pdf" });
      const listed = unwrap(await source.list(account, ["msg-1", "msg-3"], live()));
      expect(listed).toEqual([
        {
          messageId: "msg-1",
          partId: expect.any(String),
          name: "invoice.pdf",
          mimeType: "application/pdf",
          sizeBytes: 3,
          inline: false,
        },
      ]);
    },
  ),
  check(
    "downloads the bytes of a listed file and fails for one that is not there (guards a corrupt or empty save)",
    async ({ source, account, attach }) => {
      attach("msg-1", pdf);
      const [file] = unwrap(await source.list(account, ["msg-1"], live()));
      const bytes = unwrap(await source.download(account, "msg-1", file?.partId ?? "", live()));
      expect([...bytes]).toEqual([...pdf.bytes]);
      expect((await source.download(account, "msg-1", "gone", live())).ok).toBe(false);
    },
  ),
  check(
    "every call is Cancelled when the signal is already aborted (guards reads after cancel)",
    async ({ source, account }) => {
      const c = new AbortController();
      c.abort();
      const results = [
        await source.list(account, ["msg-1"], c.signal),
        await source.download(account, "msg-1", "1", c.signal),
      ];
      for (const r of results) expect(!r.ok && r.error.code).toBe("operation.cancelled");
    },
  ),
];

export function attachmentSourceContract(
  make: () => AttachmentSourceHarness | Promise<AttachmentSourceHarness>,
): void {
  registerContract("AttachmentSource contract", checks, make);
}
