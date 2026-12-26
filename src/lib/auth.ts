import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { ensureDemoWorkspace } from "@/lib/seed";

export const SESSION_COOKIE_NAME = "invoiceflow_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  const g = globalThis as unknown as { __invoiceflowDevSecret?: string };
  if (!g.__invoiceflowDevSecret) {
    g.__invoiceflowDevSecret =
      process.env.NODE_ENV === "production"
        ? crypto.randomBytes(32).toString("hex")
        : "dev-session-secret-change-in-production-" + process.cwd();
  }
  return g.__invoiceflowDevSecret;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { uid: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(payload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string; exp?: number };

    if (!decoded.uid || !decoded.exp) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;

    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
}

/**
 * Resolves the authenticated user from the signed HTTP-only session cookie.
 * If no cookie is present, falls back to the seeded demo workspace user so
 * first-time visitors can immediately explore the full SaaS workflow, while
 * signed-in users get strictly isolated workspaces.
 */
export async function getSessionUser(): Promise<SessionUser> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const verified = verifySessionToken(token);
    if (verified) {
      const user = await prisma.user.findUnique({
        where: { id: verified.uid },
        select: { id: true, email: true, name: true },
      });
      if (user) {
        return {
          ...user,
          isDemo: user.email === "demo@invoiceflow.app",
        };
      }
    }
  }

  const demoUser = await ensureDemoWorkspace();
  return {
    id: demoUser.id,
    email: demoUser.email,
    name: demoUser.name,
    isDemo: true,
  };
}

/**
 * Strict session check without demo fallback (for sensitive account actions).
 */
export async function getAuthenticatedCookieUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const user = await prisma.user.findUnique({
    where: { id: verified.uid },
    select: { id: true, email: true, name: true },
  });
  if (!user) return null;
  return {
    ...user,
    isDemo: user.email === "demo@invoiceflow.app",
  };
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
