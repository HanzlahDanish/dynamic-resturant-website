
import { Pool } from "pg";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function POST(request: Request) {
  let client;

  try {
    // 1. Verify customer authentication
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return Response.json(
        { error: "Please log in before placing an order." },
        { status: 401 }
      );
    }

    if (session.user.role !== "user") {
      return Response.json(
        { error: "Only customer accounts can place orders." },
        { status: 403 }
      );
    }

    // 2. Validate cart data
    const body = await request.json();
    const items = body.items;

    if (!Array.isArray(items) || items.length === 0) {
      return Response.json(
        { error: "Your cart is empty." },
        { status: 400 }
      );
    }

    if (items.length > 100) {
      return Response.json(
        { error: "Too many different items in one order." },
        { status: 400 }
      );
    }

    const seenIds = new Set<number>();

    for (const item of items) {
      const id = Number(item.id);
      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(id) ||
        id <= 0 ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 50 ||
        seenIds.has(id)
      ) {
        return Response.json(
          { error: "Invalid cart items or quantities." },
          { status: 400 }
        );
      }

      seenIds.add(id);
    }

    // 3. Get real menu prices from the database
    client = await pool.connect();

    const menuResult = await client.query(
      `SELECT id, name, price
       FROM menu_items
       WHERE id = ANY($1::int[])`,
      [[...seenIds]]
    );

    if (menuResult.rows.length !== seenIds.size) {
      return Response.json(
        { error: "One or more menu items are unavailable." },
        { status: 400 }
      );
    }

    const menuMap = new Map(
      menuResult.rows.map((item) => [Number(item.id), item])
    );

    // 4. Calculate total using database prices
    const orderItems = items.map((item: { id: number; quantity: number }) => {
      const menuItem = menuMap.get(Number(item.id));

      return {
        menuItemId: Number(menuItem.id),
        name: menuItem.name,
        price: Number(menuItem.price),
        quantity: Number(item.quantity),
      };
    });

    const total = orderItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    if (!Number.isFinite(total) || total <= 0) {
      return Response.json(
        { error: "Invalid order total." },
        { status: 400 }
      );
    }

    // 5. Save order and order items in one transaction
    await client.query("BEGIN");

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total_amount, status)
       VALUES ($1, $2, $3)
       RETURNING id, total_amount, status, created_at`,
      [session.user.id, total.toFixed(2), "pending"]
    );

    const order = orderResult.rows[0];

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items
         (order_id, menu_item_id, item_name, quantity, price)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          order.id,
          item.menuItemId,
          item.name,
          item.quantity,
          item.price,
        ]
      );
    }

    await client.query("COMMIT");

    return Response.json(
      {
        message: "Order placed successfully.",
        order,
      },
      { status: 201 }
    );
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Order placement error:", error);

    return Response.json(
      { error: "Unable to place your order. Please try again." },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}
