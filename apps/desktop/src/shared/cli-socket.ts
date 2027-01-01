import { z } from "zod";

/** What a client on this computer needs to reach the running app. The worker writes it (ADR 0028). */
export const CLI_FILE = "cli.json";
export const CLI_SOCKET_FILE = "cli.sock";
/** Off, no socket opens and no `cli.json` is written. */
export const CLI_SOCKET_ENABLED = true;

export const cliEndpointSchema = z.object({
  path: z.string().min(1),
  token: z.string().min(1),
  version: z.string().min(1),
});
export type CliEndpoint = z.infer<typeof cliEndpointSchema>;

/** The first line a client sends. Anything else closes the connection unanswered. */
export const cliHelloSchema = cliEndpointSchema.pick({ token: true, version: true });

/** Worker to main: no client has been connected for a while and nothing is running. */
export const cliIdleSchema = z.object({ type: z.literal("cli-idle") });
export const CLI_IDLE: z.infer<typeof cliIdleSchema> = { type: "cli-idle" };
