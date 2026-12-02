import { Pool } from "pg";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function GET() {
  try {
    // Verify customer session
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      return Response.json(
        { error: "Please login to view your orders." },
        { status: 401 }
      );
    }

    // Prevent admin accounts from using customer order history
    if (session.user.role !== "user") {
      return Response.json(
        { error: "Customer account required." },
        { status: 403 }
      );
    }

    // Fetch only this customer's orders
    const result = await pool.query(
      `SELECT
          o.id,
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
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [session.user.id]
    );

    return Response.json(
      { orders: result.rows },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Customer orders error:", error);

    return Response.json(
      { error: "Unable to load your orders." },
      { status: 500 }
    );
  }
}