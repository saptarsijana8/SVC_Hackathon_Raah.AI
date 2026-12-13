import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

/** Storage abstraction. Local disk now; implement the same interface for S3-compatible storage later. */
export interface FileStorage {
  save(storedName: string, data: Buffer): Promise<void>;
  read(storedName: string): Promise<Buffer>;
  remove(storedName: string): Promise<void>;
}

class LocalStorage implements FileStorage {
  private root = path.resolve(env.UPLOAD_DIR);
  private resolve(storedName: string) {
    // storedName is always server-generated (uuid + fixed extension); still guard against traversal.
    if (!/^[a-f0-9-]{36}\.(pdf|docx)$/.test(storedName)) throw new Error("Invalid stored file name");
    const full = path.join(this.root, storedName);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Path traversal blocked");
    return full;
  }
  async save(storedName: string, data: Buffer) {
    await fs.mkdir(this.root, { recursive: true, mode: 0o700 });
    await fs.writeFile(this.resolve(storedName), data, { mode: 0o600 });
  }
  read(storedName: string) { return fs.readFile(this.resolve(storedName)); }
  async remove(storedName: string) { await fs.rm(this.resolve(storedName), { force: true }); }
}

export const storage: FileStorage = new LocalStorage();
