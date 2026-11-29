import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt);
  return salt + ":" + key.toString("hex");
}

export async function verifyPassword(password: string, hash: string | undefined) {
  const [salt, encoded] = (hash ?? "").split(":");
  const key = await derive(password, salt || "00000000000000000000000000000000");
  const expected = Buffer.from(encoded ?? "", "hex");
  return expected.length === key.length && timingSafeEqual(key, expected);
}

