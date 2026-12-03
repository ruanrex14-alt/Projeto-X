import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Chaves de API dos clientes ficam criptografadas no banco (AES-256-GCM).
// SAY_ENCRYPTION_KEY: 32 bytes em base64 (gere com `openssl rand -base64 32`).

function masterKey(): Buffer {
  const raw = process.env.SAY_ENCRYPTION_KEY;
  if (!raw) throw new Error("SAY_ENCRYPTION_KEY não configurada");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("SAY_ENCRYPTION_KEY precisa ter 32 bytes em base64");
  return key;
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(".");
}

export function decryptSecret(payload: string): string {
  const [v, iv, tag, enc] = payload.split(".");
  if (v !== "v1" || !iv || !tag || !enc) throw new Error("Segredo em formato inválido");
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]).toString("utf8");
}

/** Mostra só o final da chave na tela, nunca ela inteira. */
export function maskSecret(plain: string): string {
  return plain.length <= 4 ? "••••" : `••••${plain.slice(-4)}`;
}
