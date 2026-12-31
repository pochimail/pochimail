import type { AccountId, MessageId } from "@pochimail/kernel/ids";

/**
 * Where each message was last seen, kept in memory. Only a hint: a UID is trusted after its
 * envelope gives the same id, so a move elsewhere or a new UIDVALIDITY costs a scan, never a mistake.
 */
export class UidHints {
  private readonly seen = new Map<MessageId, Map<string, number>>();

  /** Whose messages these are: their ids are made with it. */
  constructor(readonly accountId: AccountId) {}

  remember(path: string, id: MessageId, uid: number): void {
    const places = this.seen.get(id) ?? new Map<string, number>();
    this.seen.set(id, places.set(path, uid));
  }

  forget(path: string, id: MessageId): void {
    this.seen.get(id)?.delete(path);
  }

  /** The UIDs expected to hold these messages in a folder. */
  at(path: string, ids: Iterable<MessageId>): Map<number, MessageId> {
    const expected = new Map<number, MessageId>();
    for (const id of ids) {
      const uid = this.seen.get(id)?.get(path);
      if (uid !== undefined) expected.set(uid, id);
    }
    return expected;
  }
}
