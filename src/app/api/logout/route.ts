
import { headers } from "next/headers";
import {
  auth,
  clearAdminSession,
} from "@/lib/auth";

export async function POST() {
  try {
    // Clear the environment-based admin session
    await clearAdminSession();

    // Also sign out any Better Auth customer session
    await auth.api.signOut({
      headers: await headers(),
    }).catch(() => null);

    return Response.json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return Response.json(
      { error: "Unable to logout" },
      { status: 500 }
    );
  }
}
