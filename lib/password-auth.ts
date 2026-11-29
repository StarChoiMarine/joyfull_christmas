const LEGACY_PBKDF2_ITERATIONS = 210_000;
const PBKDF2_ITERATIONS = 100_000;
const HASH_PREFIX = "pbkdf2-sha256-100000:";
export const MIN_PASSWORD_LENGTH = 6;
const encoder = new TextEncoder();

export async function hashPassword(password: string, salt = randomHex(16)) {
  const hash = await derivePasswordHash(password, salt, PBKDF2_ITERATIONS);
  return { hash: HASH_PREFIX + hash, salt };
}

async function derivePasswordHash(password: string, salt: string, iterations: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: hexToBytes(salt),
      iterations,
    },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function verifyPassword(password: string, expectedHash: string, salt: string) {
  const versioned = expectedHash.startsWith(HASH_PREFIX);
  const expected = versioned ? expectedHash.slice(HASH_PREFIX.length) : expectedHash;
  if (!/^[a-f0-9]{64}$/.test(expected)) return false;
  const iterations = versioned ? PBKDF2_ITERATIONS : LEGACY_PBKDF2_ITERATIONS;
  return timingSafeEqual(await derivePasswordHash(password, salt, iterations), expected);
}

export function createTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const body = Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
  return `Tree!${body}`;
}

export function createSessionToken() {
  return randomHex(32);
}

export async function hashSessionToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return bytesToHex(new Uint8Array(digest));
}

function randomHex(length: number) {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(length)));
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string) {
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
