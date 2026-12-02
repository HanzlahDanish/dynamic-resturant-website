
import { headers } from "next/headers";
import { auth, isAdminAuthenticated } from "@/lib/auth";

export async function GET() {
  try {
    // Check the environment-based admin session first
    if (await isAdminAuthenticated()) {
      return Response.json(
        {
          authenticated: true,
          role: "admin",
          user: {
            id: "environment-admin",
            name: "Restaurant Admin",
            email: null,
          },
        },
        {
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    // Otherwise, check the customer's Better Auth session
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    const role = session?.user.role ?? null;

    return Response.json(
      {
        authenticated: false,
        role,
        user: session
          ? {
              id: session.user.id,
              name: session.user.name,
              email: session.user.email,
            }
          : null,
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Session check error:", error);

    return Response.json(
      {
        authenticated: false,
        role: null,
        user: null,
      },
      { status: 500 }
    );
  }
}
