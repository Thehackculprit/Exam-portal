import { scrypt, randomBytes, timingSafeEqual, createHash } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePasswords(supplied: string, stored: string) {
  try {
    const [hashed, salt] = stored.split(".");
    
    // Check if this is a legacy SHA-256 hash (64 hex chars = 32 bytes)
    if (hashed.length === 64) {
      // Legacy SHA-256+salt format
      const legacyHash = createHash("sha256").update(supplied + salt).digest("hex");
      return legacyHash === hashed;
    }
    
    // New scrypt format (128 hex chars = 64 bytes)
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    console.error("Password comparison error:", error);
    return false;
  }
}

export async function migrateLegacyPassword(password: string, stored: string): Promise<string> {
  const [hashed, salt] = stored.split(".");
  
  // If this is a legacy hash and the password matches, return new scrypt hash
  if (hashed.length === 64) {
    const legacyHash = createHash("sha256").update(password + salt).digest("hex");
    if (legacyHash === hashed) {
      return await hashPassword(password);
    }
  }
  
  return stored; // No migration needed
}