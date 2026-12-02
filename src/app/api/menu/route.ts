
import { neon } from "@neondatabase/serverless";
import { isAdminAuthenticated } from "@/lib/auth";

const sql = neon(process.env.DATABASE_URL!);

// Check whether the current user is an admin
async function isAdmin() {
  return await isAdminAuthenticated();
}

// GET: Public access — everyone can view the menu
export async function GET() {
  try {
    const items = await sql`
      SELECT id, name, price, description
      FROM menu_items
      ORDER BY id DESC
    `;

    return Response.json(items);
  } catch (error) {
    console.error("GET menu error:", error);

    return Response.json(
      { error: "Failed to fetch menu items" },
      { status: 500 }
    );
  }
}

// POST: Only admins can add menu items
export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return Response.json(
        { error: "Unauthorized. Admin access required." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const name = String(body.name ?? "").trim();
    const price = Number(body.price);
    const description = String(body.description ?? "").trim();

    if (!name || !Number.isFinite(price) || price <= 0) {
      return Response.json(
        { error: "Valid name and positive price are required" },
        { status: 400 }
      );
    }

    const [newItem] = await sql`
      INSERT INTO menu_items (name, price, description)
      VALUES (${name}, ${price}, ${description})
      RETURNING id, name, price, description
    `;

    return Response.json(newItem, { status: 201 });
  } catch (error) {
    console.error("POST menu error:", error);

    return Response.json(
      { error: "Failed to add menu item" },
      { status: 500 }
    );
  }
}

// DELETE: Only admins can delete menu items
export async function DELETE(request: Request) {
  try {
    if (!(await isAdmin())) {
      return Response.json(
        { error: "Unauthorized. Admin access required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const id = Number(body.id);

    if (!Number.isInteger(id) || id <= 0) {
      return Response.json(
        { error: "Valid menu item ID is required" },
        { status: 400 }
      );
    }

    const deleted = await sql`
      DELETE FROM menu_items
      WHERE id = ${id}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return Response.json(
        { error: "Menu item not found" },
        { status: 404 }
      );
    }

    return Response.json({
      message: "Menu item deleted successfully",
    });
  } catch (error) {
    console.error("DELETE menu error:", error);

    return Response.json(
      { error: "Failed to delete menu item" },
      { status: 500 }
    );
  }
}
