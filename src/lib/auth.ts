
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { Pool } from "pg";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

import {
  ac,
  adminRole,
  userRole,
  waiterRole,
} from "@/lib/permissions";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});


export const auth = betterAuth({
  database: pool,

  emailAndPassword: {
    enabled: true,
  },

  plugins: [
  admin({
    ac,
    roles: {
      admin: adminRole,
      user: userRole,
      waiter: waiterRole,
    },
    defaultRole: "user",
  }),
],
});
// Separate session for the environment-based administrator
const ADMIN_COOKIE_NAME = "food_house_admin";
const ADMIN_SESSION_DURATION = 8 * 60 * 60;

function getAdminSignature(expiresAt: number) {
  const secret = process.env.BETTER_AUTH_SECRET;

  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET is not configured.");
  }

  return createHmac("sha256", secret)
    .update(`admin:${expiresAt}`)
    .digest("base64url");
}

export async function createAdminSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_DURATION;
  const signature = getAdminSignature(expiresAt);

  const cookieStore = await cookies();

  cookieStore.set(
    ADMIN_COOKIE_NAME,
    `${expiresAt}.${signature}`,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_SESSION_DURATION,
    }
  );
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (!token) return false;

  const [expiryText, signature] = token.split(".");
  const expiresAt = Number(expiryText);

  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= Math.floor(Date.now() / 1000) ||
    !signature
  ) {
    return false;
  }

  try {
    const expectedSignature = getAdminSignature(expiresAt);

    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (actualBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return timingSafeEqual(actualBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

export async function clearAdminSession() {
  const cookieStore = await cookies();

  cookieStore.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
