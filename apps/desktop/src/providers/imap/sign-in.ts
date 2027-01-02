import type { MailSignIn, SignInRefusal } from "@pochimail/accounts/ports/mail-sign-in";
import { ConnectionFailed } from "@pochimail/imap/errors";
import { presetFor, resolvePreset } from "@pochimail/imap/presets";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { AuthExpired, Offline, ProviderFailed, RateLimited } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { serviceNamed } from "@pochimail/providers/registry";
import { z } from "zod";

/** What the secret store holds for an IMAP account: nothing else remembers the server. */
const secretSchema = z.object({
  host: z.string().min(1),
  port: z.int().min(1).max(65535),
  password: z.string().min(1),
  /** The name the server took, when it refused the full address. */
  user: z.string().min(1).optional(),
});
type ImapSecret = z.infer<typeof secretSchema>;

export const readSecret = (stored: string): ImapSecret | undefined => {
  try {
    return secretSchema.safeParse(JSON.parse(stored)).data;
  } catch {
    return undefined;
  }
};

export interface ImapLogin extends ImapSecret {
  readonly address: string;
}

/** Signs in to the server once, before anything is saved. */
type LoginCheck = (login: ImapLogin, signal: CancelSignal) => AsyncResult<unknown, Error>;

const refusalOf = (error: Error): SignInRefusal["reason"] => {
  if (error instanceof AuthExpired) return "wrong-password";
  if (error instanceof Offline || error instanceof ConnectionFailed) return "unreachable";
  if (error instanceof ProviderFailed || error instanceof RateLimited) return "provider-failed";
  return "unknown";
};

export const createPasswordSignIn = (check: LoginCheck): MailSignIn => {
  const signInNames = async (login: ImapLogin, signal: CancelSignal) => {
    const full = await check(login, signal);
    const refused = !full.ok && refusalOf(full.error) === "wrong-password";
    const service = resolvePreset(login.address)?.provider;
    if (!refused || serviceNamed(service)?.shortUserName !== true)
      return { signedIn: full, user: undefined };
    const user = login.address.slice(0, login.address.lastIndexOf("@"));
    return { signedIn: await check({ ...login, user }, signal), user };
  };
  return {
    signIn: async (request, signal) => {
      if (request.kind !== "password") return err({ reason: "unknown" });
      const { address, password, service, server } = request;
      const endpoint = server ?? (service === undefined ? null : presetFor(service, address));
      if (endpoint === null) return err({ reason: "unreachable" });
      const { host, port } = endpoint;
      const login = { address: address.trim().toLowerCase(), host, port, password };
      const { signedIn, user } = await signInNames(login, signal);
      if (signal.aborted) return err({ reason: "cancelled" });
      if (!signedIn.ok) return err({ reason: refusalOf(signedIn.error) });
      const credentials = JSON.stringify({ host, port, password, user } satisfies ImapSecret);
      return ok({ address: login.address, credentials });
    },
    // A password can only be withdrawn in the account itself.
    revoke: async () => ok(undefined),
  };
};
