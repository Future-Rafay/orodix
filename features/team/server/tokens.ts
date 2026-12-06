import "server-only";

import { createHash, randomBytes } from "node:crypto";

/** A URL-safe one-time token for the invite link; only its hash is stored. */
export function createInvitationToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInvitationToken(token) };
}

export function hashInvitationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
