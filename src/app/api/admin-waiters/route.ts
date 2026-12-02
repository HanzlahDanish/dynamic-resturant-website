
import { auth, isAdminAuthenticated } from "@/lib/auth";

// Get all waiter accounts - Admin Only
export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const context = await auth.$context;
    const adapter = context.internalAdapter;

    const users = await adapter.listUsers(1000);

    const waiters = users
      .filter((user) => {
        const role = (user as typeof user & { role?: string }).role;
        return role === "waiter";
      })
      .map((waiter) => ({
        id: waiter.id,
        name: waiter.name,
        email: waiter.email,
        role: "waiter",
      }));

    return Response.json(
      { success: true, waiters },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Waiter listing error:", error);

    return Response.json(
      { error: "Unable to load waiter accounts." },
      { status: 500 }
    );
  }
}

// Update waiter details - Admin Only
export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();

    const id = String(body.id ?? "").trim();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!id || !name || !email) {
      return Response.json(
        { error: "Waiter ID, name and email are required." },
        { status: 400 }
      );
    }

    const context = await auth.$context;
    const adapter = context.internalAdapter;

    const users = await adapter.listUsers(1000);

    const waiter = users.find(
      (user) =>
        user.id === id &&
        (user as typeof user & { role?: string }).role === "waiter"
    );

    if (!waiter) {
      return Response.json(
        { error: "Waiter account not found." },
        { status: 404 }
      );
    }

    const updatedWaiter = await adapter.updateUser(id, {
      name,
      email,
    });

    return Response.json({
      success: true,
      message: "Waiter details updated successfully.",
      waiter: {
        id: updatedWaiter.id,
        name: updatedWaiter.name,
        email: updatedWaiter.email,
        role: "waiter",
      },
    });
  } catch (error) {
    console.error("Waiter update error:", error);

    return Response.json(
      { error: "Unable to update waiter details. Check whether the email is already registered." },
      { status: 400 }
    );
  }
}
// Delete waiter account - Admin Only
export async function DELETE(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const id = String(body.id ?? "").trim();

    if (!id) {
      return Response.json(
        { error: "Waiter ID is required." },
        { status: 400 }
      );
    }

    const context = await auth.$context;
    const adapter = context.internalAdapter;

    const users = await adapter.listUsers(1000);

    const waiter = users.find(
      (user) =>
        user.id === id &&
        (user as typeof user & { role?: string }).role === "waiter"
    );

    if (!waiter) {
      return Response.json(
        { error: "Waiter account not found." },
        { status: 404 }
      );
    }

    // Revoke all active sessions before deleting the account
    await adapter.deleteUserSessions(id);
    await adapter.deleteUser(id);

    return Response.json({
      success: true,
      message: "Waiter account deleted successfully.",
    });
  } catch (error) {
    console.error("Waiter deletion error:", error);

    return Response.json(
      { error: "Unable to delete waiter account." },
      { status: 500 }
    );
  }
}
export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();

    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!name || !email || password.length < 8) {
      return Response.json(
        { error: "Name, valid email and password of at least 8 characters are required." },
        { status: 400 }
      );
    }

    const context = await auth.$context;
    const adapter = context.internalAdapter;

   const waiter = await adapter.createUser(
  {
    name,
    email,
    emailVerified: true,
  },
  {
    method: "email-password",
  }
);

    try {
      const hashedPassword = await context.password.hash(password);

      await adapter.createAccount({
        userId: waiter.id,
        providerId: "credential",
        accountId: waiter.id,
        password: hashedPassword,
      });

      await adapter.updateUser(waiter.id, {
        role: "waiter",
      });
    } catch (error) {
      await adapter.deleteUser(waiter.id);
      throw error;
    }

    return Response.json(
      {
        success: true,
        message: "Waiter account created successfully.",
        waiter: {
          id: waiter.id,
          name: waiter.name,
          email: waiter.email,
          role: "waiter",
        },
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Waiter creation error:", error);

    return Response.json(
      { error: "Unable to create waiter account. Check whether the email is already registered." },
      { status: 400 }
    );
  }
}
