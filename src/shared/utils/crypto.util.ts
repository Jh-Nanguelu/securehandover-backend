import { createHash, randomInt } from 'node:crypto';

export function generateHandoverCode(): string {
  const num = randomInt(10000, 99999);
  return `SH-${num}`;
}

export function generateCertificateCode(): string {
  const year = new Date().getFullYear();
  const num = randomInt(100000, 999999);
  return `CERT-${year}-${num}`;
}

export function computeSha256Hash(payload: unknown): string {
  const canonical = JSON.stringify(payload);
  return createHash('sha256').update(canonical).digest('hex');
}