import { generateKeyPairSync, sign, X509Certificate } from "node:crypto";

/** One DER element. Node makes keys and signatures but no certificates. */
function der(tag: number, ...content: readonly Buffer[]): Buffer {
  const body = Buffer.concat(content);
  // Electron's TLS refuses a length written longer than it needs to be.
  const long =
    body.length < 256 ? [0x81, body.length] : [0x82, body.length >> 8, body.length & 0xff];
  const length = body.length < 128 ? [body.length] : long;
  return Buffer.concat([Buffer.from([tag, ...length]), body]);
}

const sequence = (...content: readonly Buffer[]) => der(0x30, ...content);
const bytes = (...values: number[]) => Buffer.from(values);
const oid = (...values: number[]) => der(0x06, bytes(...values));
const utcTime = (at: Date) =>
  der(0x17, Buffer.from(`${at.toISOString().replace(/[-:T]/g, "").slice(2, 14)}Z`));
const extension = (id: Buffer, value: Buffer) => sequence(id, der(0x04, value));

/** A throwaway self-signed certificate for 127.0.0.1, made per run so that no key is committed. */
export function createTestCertificate(): { readonly key: string; readonly cert: string } {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const ecdsaSha256 = sequence(oid(0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02));
  const commonName = sequence(oid(0x55, 0x04, 0x03), der(0x0c, Buffer.from("127.0.0.1")));
  const name = sequence(der(0x31, commonName));
  const day = 86_400_000;
  const certificateAuthority = extension(oid(0x55, 0x1d, 0x13), sequence(der(0x01, bytes(0xff))));
  const altName = extension(oid(0x55, 0x1d, 0x11), sequence(der(0x87, bytes(127, 0, 0, 1))));
  const body = sequence(
    der(0xa0, der(0x02, bytes(2))),
    der(0x02, bytes(1)),
    ecdsaSha256,
    name,
    sequence(utcTime(new Date(Date.now() - day)), utcTime(new Date(Date.now() + day))),
    name,
    publicKey.export({ type: "spki", format: "der" }),
    der(0xa3, sequence(certificateAuthority, altName)),
  );
  const signature = der(0x03, bytes(0), sign("sha256", body, privateKey));
  return {
    key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    cert: new X509Certificate(sequence(body, ecdsaSha256, signature)).toString(),
  };
}
