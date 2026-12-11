import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import {
  STAFF_SESSION_TTL_SECONDS,
  VOTER_SESSION_TTL_SECONDS,
  type AppRole,
  type SessionIdentity,
  type UserRole,
} from "@sandira/shared";
import { getSessionSecretBytes } from "../env";

export const SESSION_COOKIE_NAME = "sandira_session";

export async function signSessionToken(
  identity: SessionIdentity,
  ttlSeconds: number,
): Promise<string> {
  return await new SignJWT({
    role: identity.role,
    userId: identity.userId,
    userName: identity.userName,
    userEmail: identity.userEmail,
    staffRole: identity.staffRole,
    cycleId: identity.cycleId,
    voterTokenHash: identity.voterTokenHash,
    sandboxSessionId: identity.sandboxSessionId,
    caseSlug: identity.caseSlug,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(getSessionSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretBytes());
    const role = payload.role as AppRole | undefined;
    if (!role) return null;

    return {
      role,
      userId: typeof payload.userId === "string" ? payload.userId : undefined,
      userName: typeof payload.userName === "string" ? payload.userName : undefined,
      userEmail: typeof payload.userEmail === "string" ? payload.userEmail : undefined,
      staffRole: payload.staffRole as UserRole | undefined,
      cycleId: typeof payload.cycleId === "string" ? payload.cycleId : undefined,
      voterTokenHash:
        typeof payload.voterTokenHash === "string" ? payload.voterTokenHash : undefined,
      sandboxSessionId:
        typeof payload.sandboxSessionId === "string" ? payload.sandboxSessionId : undefined,
      caseSlug: typeof payload.caseSlug === "string" ? payload.caseSlug : undefined,
    };
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionIdentity> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) {
    return { role: "PUBLIK" };
  }
  const verified = await verifySessionToken(raw);
  return verified ?? { role: "PUBLIK" };
}

export async function writeSessionCookie(identity: SessionIdentity): Promise<void> {
  const ttl =
    identity.role === "WARGA" && !identity.sandboxSessionId
      ? VOTER_SESSION_TTL_SECONDS
      : STAFF_SESSION_TTL_SECONDS;
  const token = await signSessionToken(identity, ttl);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ttl,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
