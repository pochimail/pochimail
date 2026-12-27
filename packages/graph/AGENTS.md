# Mail adapter rules
- Delete moves to Trash; restore is the inverse (ADR 0012). At Connect request no Graph scope beyond `Mail.ReadWrite`, `offline_access` and `User.Read` (the address, from `/me`); `Mail.Send` is opt-in (ADR 0007).
- Fetch display fields and unsubscribe headers live, by id, in batches; never persist them (ADR 0014).
- Test against recorded, scrubbed fixtures. They are still owed, before #440 wires Outlook in: today's tests use a fake server written from Microsoft's documentation.
