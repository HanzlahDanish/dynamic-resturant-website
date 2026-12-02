
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type OrderItem = {
  item_name: string;
  quantity: number;
  price: string;
};

type Order = {
  id: number;
  total_amount: string;
  status: string;
  created_at: string;
  items: OrderItem[];
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOrders() {
      try {
        const response = await fetch("/api/my-orders", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 401) {
            window.location.href = "/login";
            return;
          }

          throw new Error(data.error || "Unable to load orders.");
        }

        setOrders(data.orders || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    loadOrders();
  }, []);

  function formatDate(date: string) {
    return new Date(date).toLocaleString();
  }

  function formatPrice(price: string | number) {
    return `Rs. ${Number(price).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  return (
    <main className="min-h-screen bg-[#101010] px-4 py-12 text-white">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-red-500">
              The Food House
            </p>
            <h1 className="text-3xl font-bold md:text-4xl">
              My Orders
            </h1>
            <p className="mt-2 text-gray-400">
              View your previous orders and their status.
            </p>
          </div>

          <Link
            href="/"
            className="rounded-lg bg-red-600 px-5 py-3 font-semibold transition hover:bg-red-700"
          >
            Order More Food
          </Link>
        </div>

        {loading && (
          <p className="py-16 text-center text-gray-400">
            Loading your orders...
          </p>
        )}

        {error && (
          <p className="rounded-lg bg-red-500/10 p-4 text-red-400">
            {error}
          </p>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-10 text-center">
            <h2 className="text-xl font-semibold">
              No Orders Yet
            </h2>
            <p className="mt-3 text-gray-400">
              Your placed orders will appear here.
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-lg bg-red-600 px-6 py-3 font-semibold hover:bg-red-700"
            >
              Explore Menu
            </Link>
          </div>
        )}

        <div className="space-y-6">
          {orders.map((order) => (
            <section
              key={order.id}
              className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-6 shadow-lg"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <h2 className="text-xl font-bold">
                    Order #{order.id}
                  </h2>
                  <p className="mt-2 text-sm text-gray-400">
                    {formatDate(order.created_at)}
                  </p>
                </div>

                <span className="rounded-full bg-yellow-500/10 px-4 py-2 text-sm font-semibold capitalize text-yellow-400">
                  {order.status}
                </span>
              </div>

              <div className="space-y-4 py-5">
                {order.items.map((item, index) => (
                  <div
                    key={`${order.id}-${index}`}
                    className="flex flex-wrap justify-between gap-3"
                  >
                    <div>
                      <p className="font-medium">
                        {item.item_name}
                      </p>
                      <p className="text-sm text-gray-400">
                        Quantity: {item.quantity}
                      </p>
                    </div>

                    <p className="font-medium">
                      {formatPrice(
                        Number(item.price) * item.quantity
                      )}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex justify-between border-t border-white/10 pt-5">
                <span className="font-semibold">Total Amount</span>
                <span className="text-lg font-bold text-red-500">
                  {formatPrice(order.total_amount)}
                </span>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
