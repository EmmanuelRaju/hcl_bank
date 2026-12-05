import { constants, generateKeyPairSync, privateDecrypt } from "node:crypto";

// RSA-OAEP (SHA-256) key pair used to receive passwords encrypted in the browser.
// The private key is generated in memory at startup and never leaves the process, so a restart
// invalidates any key a browser already fetched (the client fetches a fresh key on every sign-in).
// A 2048-bit key with OAEP-SHA256 can encrypt up to 190 bytes, well above the 128-char password limit.
export function createPasswordCipher() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const publicKeyBase64 = publicKey.export({ type: "spki", format: "der" }).toString("base64");

  return {
    /** Base64 SPKI public key, importable with WebCrypto `importKey("spki", ...)`. */
    publicKeyBase64,
    /** Returns the plaintext password, or null if the payload is malformed or wasn't encrypted for this key. */
    decrypt(encryptedBase64: string): string | null {
      try {
        return privateDecrypt(
          { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
          Buffer.from(encryptedBase64, "base64"),
        ).toString("utf8");
      } catch {
        return null;
      }
    },
  };
}
