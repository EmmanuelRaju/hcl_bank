function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Encrypts a password with the server's RSA public key (base64 SPKI) using RSA-OAEP / SHA-256.
 * Returns base64 ciphertext. WebCrypto is only available in secure contexts (https or localhost).
 */
export async function encryptPassword(password: string, publicKeyBase64: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "spki",
    base64ToBytes(publicKeyBase64),
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"],
  );
  const encrypted = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, new TextEncoder().encode(password));
  return bytesToBase64(new Uint8Array(encrypted));
}
