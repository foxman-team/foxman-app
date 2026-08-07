const STORAGE_KEY = "foxman-master-password";

export const ITERATIONS = 100_000;
export const MASTER_PASSWORD_MIN_LENGTH = 8;

export type MasterPasswordRecord = {
  version: 1;
  salt: string;
  hash: string;
  iterations: number;
};

export type MasterPasswordResult =
  | { ok: true }
  | { ok: false; error: string };

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

export async function deriveBits(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export function loadMasterPasswordRecord(): MasterPasswordRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MasterPasswordRecord>;
    if (
      parsed.version !== 1 ||
      typeof parsed.salt !== "string" ||
      typeof parsed.hash !== "string" ||
      typeof parsed.iterations !== "number"
    ) {
      return null;
    }
    return {
      version: 1,
      salt: parsed.salt,
      hash: parsed.hash,
      iterations: parsed.iterations,
    };
  } catch {
    return null;
  }
}

function saveMasterPasswordRecord(record: MasterPasswordRecord) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}

export function clearMasterPasswordRecord() {
  localStorage.removeItem(STORAGE_KEY);
}

export function hasMasterPassword(): boolean {
  return loadMasterPasswordRecord() !== null;
}

export function validateMasterPasswordInput(password: string): string | null {
  if (password.length < MASTER_PASSWORD_MIN_LENGTH) {
    return `Use at least ${MASTER_PASSWORD_MIN_LENGTH} characters.`;
  }
  return null;
}

/** Re-derive from the stored salt and compare against the stored verifier. */
export async function verifyMasterPassword(
  password: string,
): Promise<MasterPasswordResult> {
  const record = loadMasterPasswordRecord();
  if (!record) {
    return { ok: false, error: "No master password is set." };
  }
  const bits = await deriveBits(
    password,
    base64ToBytes(record.salt),
    record.iterations,
  );
  if (!timingSafeEqual(bits, base64ToBytes(record.hash))) {
    return { ok: false, error: "Incorrect master password." };
  }
  return { ok: true };
}

async function writeMasterPassword(
  password: string,
): Promise<MasterPasswordResult> {
  const invalid = validateMasterPasswordInput(password);
  if (invalid) return { ok: false, error: invalid };

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await deriveBits(password, salt, ITERATIONS);
  saveMasterPasswordRecord({
    version: 1,
    salt: bytesToBase64(salt),
    hash: bytesToBase64(bits),
    iterations: ITERATIONS,
  });
  return { ok: true };
}

export async function enableMasterPassword(
  password: string,
): Promise<MasterPasswordResult> {
  if (hasMasterPassword()) {
    return { ok: false, error: "A master password is already set." };
  }
  return writeMasterPassword(password);
}

export async function changeMasterPassword(
  currentPassword: string,
  nextPassword: string,
): Promise<MasterPasswordResult> {
  const current = await verifyMasterPassword(currentPassword);
  if (!current.ok) return current;
  return writeMasterPassword(nextPassword);
}

export async function disableMasterPassword(
  password: string,
): Promise<MasterPasswordResult> {
  const current = await verifyMasterPassword(password);
  if (!current.ok) return current;
  clearMasterPasswordRecord();
  return { ok: true };
}
