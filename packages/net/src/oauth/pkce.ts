import { createHash, randomBytes } from "node:crypto";

export interface PkcePair {
  readonly verifier: string;
  readonly challenge: string;
  readonly method: "S256";
}

export const randomToken = (bytes = 32, random: (size: number) => Buffer = randomBytes): string =>
  random(bytes).toString("base64url");

export const createPkce = (random: (size: number) => Buffer = randomBytes): PkcePair => {
  const verifier = randomToken(32, random);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge, method: "S256" };
};
