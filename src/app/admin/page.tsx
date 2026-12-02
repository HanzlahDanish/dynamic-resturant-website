
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

type MenuItem = {
  id: number;
  name: string;
  price: number | string;
  description: string;
};

type FoodImage = {
  image: string;
  photographer: string;
  photographerUrl: string;
  photoUrl: string;
};
type OrderItem = {
  item_name: string;
  quantity: number;
  price: number | string;
};

type CustomerOrder = {
  id: number;
  user_id: string;
  customer_name: string;
  customer_email: string;
  total_amount: number | string;
  status: string;
  created_at: string;
  items: OrderItem[];
};
type Waiter = {
  id: string;
  name: string;
  email: string;
};
async function searchFoodImage(name: string): Promise<FoodImage | null> {
  const response = await fetch(
    `/api/food-image?query=${encodeURIComponent(name)}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Food image search failed.");
  }

  const data = await response.json();
  return data.image ? data : null;
}

export default function AdminPage() {
  const router = useRouter();

  const [items, setItems] = useState<MenuItem[]>([]);
  const [images, setImages] = useState<Record<number, FoodImage | null>>({});
  const [imageLoading, setImageLoading] = useState<Record<number, boolean>>({});

  const [isAdmin, setIsAdmin] = useState(false);
const [isWaiter, setIsWaiter] = useState(false);

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
const [ordersLoading, setOrdersLoading] = useState(false);
const [updatingOrder, setUpdatingOrder] = useState<number | null>(null);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
    // Waiter Management
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [waiterName, setWaiterName] = useState("");
  const [waiterEmail, setWaiterEmail] = useState("");
  const [waiterPassword, setWaiterPassword] = useState("");
  const [showWaiterPassword, setShowWaiterPassword] = useState(false);
  const [waiterLoading, setWaiterLoading] = useState(false);
  const [waiterMessage, setWaiterMessage] = useState("");
  const [waiterError, setWaiterError] = useState("");
  const [editingWaiter, setEditingWaiter] = useState<Waiter | null>(null);
const [editWaiterName, setEditWaiterName] = useState("");
const [editWaiterEmail, setEditWaiterEmail] = useState("");

  // Search images for existing menu items
  useEffect(() => {
    async function initialize() {
      try {
        const [sessionResponse, menuResponse] = await Promise.all([
          fetch("/api/session", { cache: "no-store" }),
          fetch("/api/menu", { cache: "no-store" }),
        ]);
  
        if (!menuResponse.ok) {
          throw new Error("Unable to load menu items.");
        }

        const sessionData = await sessionResponse.json();
        const menuData: MenuItem[] = await menuResponse.json();

        const adminAccess =
  sessionResponse.ok &&
  sessionData.authenticated === true;

setIsAdmin(adminAccess);
setIsWaiter(
  !adminAccess && sessionData.role === "waiter"
);

        setItems(menuData);
        setLoading(false);

        // Fetch images separately. Nothing is saved in NeonDB.
        for (const item of menuData) {
          setImageLoading((current) => ({
            ...current,
            [item.id]: true,
          }));
        }

        const results = await Promise.all(
          menuData.map(async (item) => {
            try {
              const image = await searchFoodImage(item.name);
              return { id: item.id, image };
            } catch {
              return { id: item.id, image: null };
            }
          })
        );

        const imageMap: Record<number, FoodImage | null> = {};

        results.forEach((result) => {
          imageMap[result.id] = result.image;
        });

        setImages(imageMap);
        setImageLoading({});
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
        setLoading(false);
      }
    }

    initialize();
  }, []);
// Load all customer orders for admin and waiter
useEffect(() => {
  if (!isAdmin && !isWaiter) return;

    async function loadOrders() {
      setOrdersLoading(true);

      try {
        const response = await fetch("/api/admin-orders", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load orders.");
        }

        setOrders(data.orders || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load orders."
        );
      } finally {
        setOrdersLoading(false);
      }
    }

    loadOrders();
  }, [isAdmin, isWaiter]);
  // Load waiters when Admin is logged in
useEffect(() => {
  if (isAdmin) {
    loadWaiters();
  }
}, [isAdmin]);
  // Add menu item using only name, price and description
  async function handleAddItem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setMessage("");
    setSaving(true);

    try {
      const response = await fetch("/api/menu", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          price,
          description,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        setIsAdmin(false);
        throw new Error("Your admin session has expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error(data.error || "Failed to add menu item.");
      }

      setItems((current) => [data, ...current]);

      setName("");
      setPrice("");
      setDescription("");

      setMessage("Menu item added! Finding its food image...");

      // Search for the new item's image separately
      setImageLoading((current) => ({
        ...current,
        [data.id]: true,
      }));

      try {
        const image = await searchFoodImage(data.name);

        setImages((current) => ({
          ...current,
          [data.id]: image,
        }));
      } catch {
        setImages((current) => ({
          ...current,
          [data.id]: null,
        }));
      } finally {
        setImageLoading((current) => ({
          ...current,
          [data.id]: false,
        }));
      }

      setMessage("Menu item added successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add menu item."
      );
    } finally {
      setSaving(false);
    }
  }

  // Delete menu item
  async function handleDelete(id: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this menu item?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/menu", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();

      if (response.status === 401) {
        setIsAdmin(false);
        throw new Error("Your admin session has expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete menu item.");
      }

      setItems((current) => current.filter((item) => item.id !== id));

      setImages((current) => {
        const updated = { ...current };
        delete updated[id];
        return updated;
      });

      setMessage("Menu item deleted successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete menu item."
      );
    }
  }

  // Logout admin
  async function handleLogout() {
    try {
      const response = await fetch("/api/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Unable to log out.");
      }

      setIsAdmin(false);
      setMessage("You have logged out successfully.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Logout failed."
      );
    }
  }
  // Update customer order status
  async function handleUpdateOrderStatus(
    orderId: number,
    status: string
  ) {
    setUpdatingOrder(orderId);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin-orders", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
          status,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update order.");
      }

      setOrders((current) =>
        current.map((order) =>
          order.id === orderId
            ? { ...order, status: data.order.status }
            : order
        )
      );

      setMessage(`Order #${orderId} status updated successfully!`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update order."
      );
    } finally {
      setUpdatingOrder(null);
    }
  }
    
  // Create a new waiter account
// Load all waiter accounts
async function loadWaiters() {
  try {
    const response = await fetch("/api/admin-waiters", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to load waiters.");
    }

    setWaiters(data.waiters || []);
  } catch (err) {
    setWaiterError(
      err instanceof Error ? err.message : "Unable to load waiters."
    );
  }
}
  async function handleCreateWaiter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setWaiterLoading(true);
    setWaiterError("");
    setWaiterMessage("");

    try {
      const response = await fetch("/api/admin-waiters", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: waiterName,
          email: waiterEmail,
          password: waiterPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create waiter.");
      }

      setWaiterMessage("Waiter account created successfully!");
setWaiterName("");
setWaiterEmail("");
setWaiterPassword("");
setShowWaiterPassword(false);

await loadWaiters();
    } catch (err) {
      setWaiterError(
        err instanceof Error ? err.message : "Unable to create waiter."
      );
    } finally {
      setWaiterLoading(false);
    }
  }
  async function handleUpdateWaiter(
  e: React.FormEvent<HTMLFormElement>
) {
  e.preventDefault();

  if (!editingWaiter) return;

  setWaiterLoading(true);
  setWaiterError("");
  setWaiterMessage("");

  try {
    const response = await fetch("/api/admin-waiters", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: editingWaiter.id,
        name: editWaiterName,
        email: editWaiterEmail,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to update waiter.");
    }

    setWaiterMessage("Waiter details updated successfully.");
    setEditingWaiter(null);

    await loadWaiters();
  } catch (err) {
    setWaiterError(
      err instanceof Error ? err.message : "Unable to update waiter."
    );
  } finally {
    setWaiterLoading(false);
  }
}
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101010] text-white">
        Loading restaurant dashboard...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#101010] px-4 py-10 text-white">
      <div className="mx-auto max-w-6xl">

        {/* Dashboard Header */}
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-orange-500">
              The Food House
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Restaurant Dashboard
            </h1>

            <p className="mt-1 text-sm text-gray-400">
              Restaurant menu and management overview
            </p>
          </div>

          {isAdmin ? (
            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700"
            >
              Logout
            </button>
          ) : (
            <button
              onClick={() => router.push("/admin-login")}
              className="rounded-lg bg-orange-500 px-5 py-3 font-semibold hover:bg-orange-600"
            >
              Owner Login
            </button>
          )}
        </header>

        {/* Alerts */}
        {error && (
          <p role="alert" className="mb-6 rounded-lg bg-red-500/10 p-4 text-red-400">
            {error}
          </p>
        )}

        {message && (
          <p role="status" className="mb-6 rounded-lg bg-green-500/10 p-4 text-green-400">
            {message}
          </p>
        )}

        {/* Dashboard Statistics */}
        <section className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6">
            <p className="text-sm text-gray-400">Total Menu Items</p>
            <p className="mt-2 text-3xl font-bold">{items.length}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6">
            <p className="text-sm text-gray-400">Dashboard Access</p>
            <p className="mt-2 text-xl font-bold">
              {isAdmin
  ? "Owner / Admin"
  : isWaiter
    ? "Waiter"
    : "Public Read-Only"}
            </p>
          </div>
        </section>
       {/* Admin and Waiter Order Management */}
{(isAdmin || isWaiter) && (
          <section className="mb-10 rounded-2xl border border-white/10 bg-[#1b1b1b] p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">Customer Orders</h2>
                <p className="mt-1 text-sm text-gray-400">
                  View orders and manage their status.
                </p>
              </div>

              <span className="rounded-full bg-orange-500/10 px-4 py-2 text-sm font-semibold text-orange-400">
                {orders.length} Orders
              </span>
            </div>

            {ordersLoading ? (
              <p className="py-8 text-center text-gray-400">
                Loading customer orders...
              </p>
            ) : orders.length === 0 ? (
              <p className="rounded-lg bg-[#111] p-6 text-center text-gray-400">
                No customer orders found.
              </p>
            ) : (
              <div className="space-y-6">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-xl border border-white/10 bg-[#111] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                      <div>
                        <h3 className="text-lg font-bold">
                          Order #{order.id}
                        </h3>
                        <p className="mt-1 text-sm text-gray-400">
                          {order.customer_name}
                        </p>
                        <p className="text-sm text-gray-500">
                          {order.customer_email}
                        </p>
                        <p className="mt-2 text-xs text-gray-500">
                          {new Date(order.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor={`order-status-${order.id}`}
                          className="mb-2 block text-sm text-gray-400"
                        >
                          Update Status
                        </label>

                        {isAdmin ? (
  <select
    id={`order-status-${order.id}`}
    value={order.status}
    disabled={updatingOrder === order.id}
    onChange={(e) =>
      handleUpdateOrderStatus(order.id, e.target.value)
    }
    className="rounded-lg border border-white/10 bg-[#222] px-3 py-2 text-sm text-white outline-none focus:border-orange-500 disabled:opacity-50"
  >
    <option value="pending">Pending</option>
    <option value="preparing">Preparing</option>
    <option value="completed">Completed</option>
    <option value="cancelled">Cancelled</option>
  </select>
) : (
  <button
    type="button"
    disabled={
      order.status === "completed" ||
      updatingOrder === order.id
    }
    onClick={() =>
      handleUpdateOrderStatus(order.id, "completed")
    }
    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {order.status === "completed"
      ? "Completed"
      : updatingOrder === order.id
        ? "Updating..."
        : "Mark Completed"}
  </button>
)}

                        {updatingOrder === order.id && (
                          <p className="mt-2 text-xs text-orange-400">
                            Updating...
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 py-4">
                      <p className="font-semibold text-gray-300">
                        Ordered Items
                      </p>

                      {order.items.map((item, index) => (
                        <div
                          key={`${order.id}-${index}`}
                          className="flex flex-wrap justify-between gap-2 text-sm"
                        >
                          <span className="text-gray-300">
                            {item.item_name} × {item.quantity}
                          </span>

                          <span className="text-gray-400">
                            Rs.{" "}
                            {(
                              Number(item.price) * item.quantity
                            ).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between border-t border-white/10 pt-4">
                      <span className="font-semibold">Order Total</span>
                      <span className="font-bold text-orange-400">
                        Rs. {Number(order.total_amount).toFixed(2)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {/* Waiter Management - Admin Only */}
{isAdmin && (
  <section className="mb-10 rounded-2xl border border-white/10 bg-[#1b1b1b] p-6">
    <h2 className="mb-2 text-2xl font-bold">
      Waiter Management
    </h2>

    <p className="mb-6 text-sm text-gray-400">
      Create accounts for restaurant waiters.
    </p>

    <form onSubmit={handleCreateWaiter} className="grid gap-4 sm:grid-cols-2">
      <input
        type="text"
        placeholder="Waiter Name"
        value={waiterName}
        onChange={(e) => setWaiterName(e.target.value)}
        required
        className="rounded-xl border border-white/10 bg-[#252525] px-4 py-3 text-white outline-none focus:border-orange-500"
      />

      <input
        type="email"
        placeholder="Waiter Email"
        value={waiterEmail}
        onChange={(e) => setWaiterEmail(e.target.value)}
        required
        className="rounded-xl border border-white/10 bg-[#252525] px-4 py-3 text-white outline-none focus:border-orange-500"
      />

      <div className="relative sm:col-span-2">
  <input
    type={showWaiterPassword ? "text" : "password"}
    placeholder="Temporary Password (minimum 8 characters)"
    value={waiterPassword}
    onChange={(e) => setWaiterPassword(e.target.value)}
    minLength={8}
    required
    className="w-full rounded-xl border border-white/10 bg-[#252525] px-4 py-3 pr-14 text-white outline-none focus:border-orange-500"
  />

  <button
  type="button"
  onClick={() => setShowWaiterPassword((current) => !current)}
  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-white"
  aria-label={showWaiterPassword ? "Hide password" : "Show password"}
>
  {showWaiterPassword ? (
    <EyeOff size={20} />
  ) : (
    <Eye size={20} />
  )}
</button>
</div>

      <button
        type="submit"
        disabled={waiterLoading}
        className="rounded-xl bg-orange-500 px-6 py-3 font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50 sm:col-span-2"
      >
        {waiterLoading ? "Creating Waiter..." : "Create Waiter Account"}
      </button>
    </form>

    <div className="mt-8 border-t border-white/10 pt-6">
    {editingWaiter && (
  <form onSubmit={handleUpdateWaiter} className="mb-6 rounded-xl border border-blue-500/30 bg-white/5 p-5">
    <h3 className="mb-4 text-lg font-semibold">
      Edit Waiter Details
    </h3>

    <div className="space-y-3">
      <input
        type="text"
        value={editWaiterName}
        onChange={(e) => setEditWaiterName(e.target.value)}
        placeholder="Waiter name"
        required
        className="w-full rounded-lg border border-white/10 bg-black/20 p-3 text-white"
      />

      <input
        type="email"
        value={editWaiterEmail}
        onChange={(e) => setEditWaiterEmail(e.target.value)}
        placeholder="Waiter email"
        required
        className="w-full rounded-lg border border-white/10 bg-black/20 p-3 text-white"
      />
    </div>

    <div className="mt-4 flex gap-3">
      <button
        type="submit"
        disabled={waiterLoading}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {waiterLoading ? "Saving..." : "Save Changes"}
      </button>

      <button
        type="button"
        onClick={() => setEditingWaiter(null)}
        className="rounded-lg border border-white/20 px-4 py-2 text-white"
      >
        Cancel
      </button>
    </div>
  </form>
)}
  <h3 className="mb-4 text-lg font-semibold">
    Registered Waiters ({waiters.length})
  </h3>

  {waiters.length === 0 ? (
    <p className="text-sm text-gray-400">
      No waiter accounts registered yet.
    </p>
  ) : (
    <div className="space-y-3">
      {waiters.map((waiter) => (
        <div
          key={waiter.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#252525] p-4"
        >
          <div>
            <p className="font-semibold">{waiter.name}</p>
            <p className="text-sm text-gray-400">{waiter.email}</p>
          </div>

         <div className="flex items-center gap-3">
  <span>Waiter</span>

  <button
    type="button"
    onClick={() => {
      setEditingWaiter(waiter);
      setEditWaiterName(waiter.name);
      setEditWaiterEmail(waiter.email);
    }}
    className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700"
  >
    Edit
  </button>
  <button
  type="button"
  onClick={async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${waiter.name}'s account?`
    );

    if (!confirmed) return;

    setWaiterError("");
    setWaiterMessage("");

    try {
      const response = await fetch("/api/admin-waiters", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: waiter.id }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete waiter.");
      }

      setWaiterMessage("Waiter account deleted successfully.");
      await loadWaiters();
    } catch (err) {
      setWaiterError(
        err instanceof Error ? err.message : "Unable to delete waiter."
      );
    }
  }}
  className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
>
  Delete
</button>
</div>
        </div>
      ))}
    </div>
  )}
</div>

    {waiterMessage && (
      <p className="mt-4 text-sm text-green-400">
        {waiterMessage}
      </p>
    )}

    {waiterError && (
      <p className="mt-4 text-sm text-red-400">
        {waiterError}
      </p>
    )}
  </section>
)}
        {/* Add Menu Item - Admin Only */}
        {isAdmin && (
          <section className="mb-10 rounded-2xl border border-white/10 bg-[#1b1b1b] p-6">
            <h2 className="mb-2 text-2xl font-bold">
              Add New Menu Item
            </h2>

            <p className="mb-6 text-sm text-gray-400">
              Enter the dish details. Its food image will be found automatically.
            </p>

            <form onSubmit={handleAddItem} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Food Name
                </label>

                <input
                  type="text"
                  placeholder="e.g. Chicken Burger"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={150}
                  className="w-full rounded-lg border border-white/10 bg-[#111] px-4 py-3 outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Price (Rs.)
                </label>

                <input
                  type="number"
                  placeholder="e.g. 650"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  min="0.01"
                  step="0.01"
                  className="w-full rounded-lg border border-white/10 bg-[#111] px-4 py-3 outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Description
                </label>

                <textarea
                  placeholder="Describe your delicious dish..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-white/10 bg-[#111] px-4 py-3 outline-none focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-orange-500 px-6 py-3 font-bold transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {saving ? "Adding Menu Item..." : "Add Menu Item"}
              </button>
            </form>
          </section>
        )}

        {/* Complete Menu */}
        <section>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Complete Menu</h2>
              <p className="mt-1 text-sm text-gray-400">
                All restaurant dishes
              </p>
            </div>

            <span className="text-sm text-gray-400">
              {items.length} items
            </span>
          </div>

          {items.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6 text-gray-400">
              No menu items found.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const foodImage = images[item.id];

                return (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b1b] transition hover:border-orange-500/50"
                  >
                  

{foodImage?.image ? (
  <img
    src={foodImage.image}
    alt={item.name}
    className="h-52 w-full object-cover"
  />
) : (
  <div className="flex h-52 items-center justify-center bg-[#252525] text-gray-500">
    {imageLoading[item.id]
      ? "Finding food image..."
      : "No matching image found"}
  </div>
)}


                    <div className="p-5">
                      <h3 className="text-xl font-bold">{item.name}</h3>

                      <p className="mt-2 min-h-12 text-sm leading-6 text-gray-400">
                        {item.description || "No description available."}
                      </p>

                      <div className="mt-4 flex items-center justify-between gap-3">
                        <p className="font-bold text-orange-400">
                          Rs. {Number(item.price).toFixed(2)}
                        </p>

                        {isAdmin && (
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500 hover:text-white"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Back to Website */}
        <div className="mt-12 text-center">
          <button
            onClick={() => router.push("/")}
            className="text-sm text-gray-400 transition hover:text-orange-400"
          >
            ← View Public Restaurant Website
          </button>
        </div>
      </div>
    </main>
  );
}
