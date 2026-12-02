
import { Pool } from "pg";
import { headers } from "next/headers";
import { auth, isAdminAuthenticated } from "@/lib/auth";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function getUserRole() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return session?.user ? String(session.user.role ?? "user") : null;
}

// GET: Admin and waiter can view all customer orders
export async function GET() {
  try {
    const isEnvironmentAdmin = await isAdminAuthenticated();
    const role = isEnvironmentAdmin ? "admin" : await getUserRole();

    if (role !== "admin" && role !== "waiter") {
      return Response.json(
        { error: "Admin or waiter access required." },
        { status: 401 }
      );
    }

    const result = await pool.query(`
      SELECT
        o.id,
        o.user_id,
        u.name AS customer_name,
        u.email AS customer_email,
        o.total_amount,
        o.status,
        o.created_at,
        COALESCE(
          json_agg(
            json_build_object(
              'item_name', oi.item_name,
              'quantity', oi.quantity,
              'price', oi.price
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      JOIN "user" u ON u.id = o.user_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      GROUP BY o.id, u.name, u.email
      ORDER BY o.created_at DESC
    `);

    return Response.json(
      { orders: result.rows },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Admin orders fetch error:", error);

    return Response.json(
      { error: "Unable to load customer orders." },
      { status: 500 }
    );
  }
}

// PATCH: Admin can update all allowed statuses.
// Waiter can only mark orders as completed.
export async function PATCH(request: Request) {
  try {
    const isEnvironmentAdmin = await isAdminAuthenticated();
    const role = isEnvironmentAdmin ? "admin" : await getUserRole();

    if (role !== "admin" && role !== "waiter") {
      return Response.json(
        { error: "Admin or waiter access required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const orderId = Number(body.orderId);
    const status = String(body.status ?? "");

    const allowedStatuses = [
      "pending",
      "preparing",
      "completed",
      "cancelled",
    ];

    if (
      !Number.isSafeInteger(orderId) ||
      orderId <= 0 ||
      !allowedStatuses.includes(status)
    ) {
      return Response.json(
        { error: "Invalid order ID or status." },
        { status: 400 }
      );
    }

    if (role === "waiter" && status !== "completed") {
      return Response.json(
        { error: "Waiters can only mark orders as completed." },
        { status: 403 }
      );
    }

    const result = await pool.query(
      `UPDATE orders
       SET status = $1
       WHERE id = $2
       RETURNING id, status`,
      [status, orderId]
    );

    if (result.rowCount === 0) {
      return Response.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    return Response.json({
      message: "Order status updated successfully.",
      order: result.rows[0],
    });
  } catch (error) {
    console.error("Order update error:", error);

    return Response.json(
      { error: "Unable to update order status." },
      { status: 500 }
    );
  }
}
