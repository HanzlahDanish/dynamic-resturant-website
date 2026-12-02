
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface MenuItem {
  id: number;
  name: string;
  price: number | string;
  description: string;
}

interface FoodImage {
  image: string;
  photographer: string;
  photographerUrl: string;
  photoUrl: string;
}

interface CartItem extends MenuItem {
  quantity: number;
}

export default function Home() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [loggedInUser, setLoggedInUser] = useState<{
  name: string;
  role: string;
} | null>(null);

const [checkingSession, setCheckingSession] = useState(true);
const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
const [orderMessage, setOrderMessage] = useState("");
  const [images, setImages] = useState<Record<number, FoodImage | null>>({});
  const [imageLoading, setImageLoading] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  );

  function addToCart(item: MenuItem) {
    setCart((previous) => {
      const existing = previous.find((cartItem) => cartItem.id === item.id);

      if (existing) {
        return previous.map((cartItem) =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem
        );
      }

      return [...previous, { ...item, quantity: 1 }];
    });
  }

  function updateQuantity(id: number, change: number) {
    setCart((previous) =>
      previous
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeFromCart(id: number) {
    setCart((previous) => previous.filter((item) => item.id !== id));
  }

useEffect(() => {
  async function checkSession() {
    try {
      const response = await fetch("/api/session", {
        cache: "no-store",
      });

      const data = await response.json();

      if (response.ok && data.user) {
        setLoggedInUser({
          name: data.user.name,
          role: data.role,
        });
      } else {
        setLoggedInUser(null);
      }
    } catch {
      setLoggedInUser(null);
    } finally {
      setCheckingSession(false);
    }
  }

  checkSession();
}, []);
useEffect(() => {
  const savedTheme = localStorage.getItem("food-house-theme");

  if (savedTheme === "light" || savedTheme === "dark") {
    setTheme(savedTheme);
  }
}, []);

useEffect(() => {
  document.documentElement.classList.toggle("light", theme === "light");
  localStorage.setItem("food-house-theme", theme);
}, [theme]);
async function placeOrder() {
  if (cart.length === 0) {
    setOrderMessage("Your cart is empty.");
    return;
  }

  setPlacingOrder(true);
  setOrderMessage("");

  try {
    // Check customer authentication first
    const sessionResponse = await fetch("/api/session", {
      cache: "no-store",
    });

    const sessionData = await sessionResponse.json();

    // Only registered customer accounts can place orders
    if (
      !sessionResponse.ok ||
      !sessionData.user ||
      sessionData.role !== "user"
    ) {
      window.location.href = "/login";
      return;
    }

    // Submit the order
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items: cart.map((item) => ({
          id: item.id,
          quantity: item.quantity,
        })),
      }),
    });
   
    const data = await response.json();

    if (response.status === 401) {
      window.location.href = "/login";
      return;
    }

    if (!response.ok) {
      throw new Error(data.error || "Unable to place order.");
    }

    setOrderMessage(`Order #${data.order.id} placed successfully!`);
    setCart([]);
  } catch (error) {
    setOrderMessage(
      error instanceof Error ? error.message : "Something went wrong."
    );
  } finally {
    setPlacingOrder(false);
  }
}



  async function searchFoodImage(id: number, name: string) {
    setImageLoading((previous) => ({ ...previous, [id]: true }));

    try {
      const response = await fetch(
        `/api/food-image?query=${encodeURIComponent(name)}`,
        { cache: "no-store" }
      );

      if (!response.ok) throw new Error("Image search failed");

      const data = await response.json();

      if (data.image) {
        setImages((previous) => ({
          ...previous,
          [id]: {
            image: data.image,
            photographer: data.photographer,
            photographerUrl: data.photographerUrl,
            photoUrl: data.photoUrl,
          },
        }));
      } else {
        setImages((previous) => ({ ...previous, [id]: null }));
      }
    } catch (error) {
      console.error(`Image error for ${name}:`, error);
      setImages((previous) => ({ ...previous, [id]: null }));
    } finally {
      setImageLoading((previous) => ({ ...previous, [id]: false }));
    }
  }

  async function fetchMenu() {
    try {
      const response = await fetch("/api/menu", { cache: "no-store" });

      if (!response.ok) throw new Error("Failed to load menu");

      const data: MenuItem[] = await response.json();
      setItems(data);

      data.forEach((item) => searchFoodImage(item.id, item.name));
    } catch {
      setMessage("Unable to load menu. Check your database connection.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMenu();
  }, []);

  return (
    <main className="min-h-screen bg-[#111111] text-white">
      
<header className="sticky top-0 z-50 border-b border-white/10 bg-[#171717]/95 backdrop-blur-xl">
  <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">

    {/* Logo */}
    <Link
      href="/"
      onClick={() => setMobileMenuOpen(false)}
      className="text-xl font-black tracking-wide text-orange-400 sm:text-2xl"
    >
      THE FOOD HOUSE
    </Link>

    {/* Desktop Navigation */}
    <nav className="hidden items-center gap-6 text-sm font-semibold md:flex">
      <Link href="/" className="text-gray-300 hover:text-orange-400">Home</Link>
      <a href="#menu" className="text-gray-300 hover:text-orange-400">Menu</a>
<a href="#cart" className="text-gray-300 hover:text-orange-400">
  Cart ({cartCount})
</a>

      {!checkingSession && (
        <>
          {!loggedInUser ? (
            <>
              <Link href="/login" className="text-gray-300 hover:text-orange-400">Customer Login</Link>
              <Link
  href="/register"
  className="text-gray-300 hover:text-orange-400"
>
  Register
</Link>
              <Link href="/admin-login" className="text-gray-300 hover:text-orange-400">Admin Login</Link>
            </>
          ) : (
            <>
              {loggedInUser.role === "user" && (
                <Link href="/orders" className="text-gray-300 hover:text-orange-400">My Orders</Link>
              )}
              {loggedInUser.role === "admin" && (
                <Link href="/admin" className="text-gray-300 hover:text-orange-400">Admin Dashboard</Link>
              )}
              <button
                onClick={async () => {
                  try {
                    const response = await fetch("/api/logout", { method: "POST" });
                    if (!response.ok) throw new Error("Logout failed.");
                    setLoggedInUser(null);
                    window.location.href = "/";
                  } catch {
                    alert("Unable to logout. Please try again.");
                  }
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700"
              >
                Logout
              </button>
            </>
          )}
        </>
      )}
    </nav>
    

<button
  type="button"
  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
  aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
  className="rounded-lg border border-white/15 p-2 text-xl text-orange-400 hover:bg-white/10"
>
  {theme === "dark" ? "☀️" : "🌙"}
</button>
    {/* Mobile Actions */}
    <div className="flex items-center gap-3 md:hidden">
     <a
  href="#cart"
  className="text-gray-300 hover:text-orange-400"
>
  Cart ({cartCount})
</a>

      <button
        type="button"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
        aria-expanded={mobileMenuOpen}
        className="rounded-lg border border-white/15 p-2 text-2xl text-white"
      >
        {mobileMenuOpen ? "×" : "☰"}
      </button>
    </div>
  </div>

  {/* Mobile Navigation Menu */}
  {mobileMenuOpen && (
    <nav className="border-t border-white/10 bg-[#171717] px-5 py-4 md:hidden">
      <div className="flex flex-col gap-4 text-sm font-semibold">
        <Link href="/" onClick={() => setMobileMenuOpen(false)} className="text-gray-300 hover:text-orange-400">Home</Link>
        <a href="#menu" onClick={() => setMobileMenuOpen(false)} className="text-gray-300 hover:text-orange-400">Menu</a>

        {!checkingSession && (
          <>
            {!loggedInUser ? (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="text-gray-300 hover:text-orange-400">Customer Login</Link>
                <Link href="/register" onClick={() => setMobileMenuOpen(false)} className="text-orange-400 hover:text-orange-300">Register</Link>
                <Link href="/admin-login" onClick={() => setMobileMenuOpen(false)} className="text-gray-300 hover:text-orange-400">Admin Login</Link>
              </>
            ) : (
              <>
                {loggedInUser.role === "user" && (
                  <Link href="/orders" onClick={() => setMobileMenuOpen(false)} className="text-gray-300 hover:text-orange-400">My Orders</Link>
                )}
                {loggedInUser.role === "admin" && (
                  <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="text-gray-300 hover:text-orange-400">Admin Dashboard</Link>
                )}
                <button
                  onClick={async () => {
                    try {
                      const response = await fetch("/api/logout", { method: "POST" });
                      if (!response.ok) throw new Error("Logout failed.");
                      setLoggedInUser(null);
                      setMobileMenuOpen(false);
                      window.location.href = "/";
                    } catch {
                      alert("Unable to logout. Please try again.");
                    }
                  }}
                  className="text-left text-red-400 hover:text-red-300"
                >
                  Logout
                </button>
              </>
            )}
          </>
        )}
      </div>
    </nav>
  )}
</header>


      
<section className="bg-gradient-to-br from-[#3b160d] via-[#28150f] to-[#171717] px-5 py-14 sm:px-6 sm:py-20">
  <div className="mx-auto max-w-7xl">
    <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-orange-400 sm:text-sm sm:tracking-[0.3em]">
      Welcome to The Food House
    </p>

    <h1 className="max-w-3xl text-4xl font-black leading-tight sm:text-5xl md:text-6xl">
      Delicious Food, Made With Passion.
    </h1>

    <p className="mt-5 max-w-xl text-base leading-relaxed text-gray-300 sm:text-lg">
      Explore our menu and enjoy delicious meals prepared with fresh ingredients.
    </p>

    <a
      href="#menu"
      className="mt-7 inline-flex items-center justify-center rounded-xl bg-orange-500 px-7 py-3.5 text-sm font-bold text-white transition duration-300 hover:bg-orange-600 sm:text-base"
    >
      Explore Menu
    </a>
  </div>
</section>

     <section id="menu" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-8 sm:mb-10">
          <p className="font-semibold uppercase tracking-widest text-orange-400">
            Our Collection
          </p>
          <h2 className="mt-2 text-3xl font-bold md:text-4xl">
            Our Restaurant Menu
          </h2>
          <p className="mt-3 text-gray-400">
            Freshly listed dishes from our restaurant database.
          </p>
        </div>

        {message && (
          <p className="mb-6 rounded-lg bg-orange-500/10 p-4 text-orange-300">
            {message}
          </p>
        )}

        {loading ? (
          <p className="py-10 text-center text-gray-400">Loading menu...</p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-10 text-center text-gray-400">
            No menu items available yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {items.map((item) => (
              <article
  key={item.id}
  className="group overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b1b] shadow-lg transition duration-300 hover:-translate-y-1 hover:border-orange-500/50 hover:shadow-orange-500/10"
>
                <div className="relative h-52 w-full overflow-hidden bg-[#292929] sm:h-56">
                  {images[item.id]?.image ? (
                   <img
  src={images[item.id]?.image}
  alt={item.name}
  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
/>
                  ) : imageLoading[item.id] ? (
                    <div className="flex h-full items-center justify-center text-sm text-gray-400">
                      Finding food image...
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-gray-500">
                      Image unavailable
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-xl font-bold">{item.name}</h3>
                    <span className="whitespace-nowrap font-bold text-orange-400">
                      Rs. {Number(item.price).toLocaleString("en-PK")}
                    </span>
                  </div>

                  <p className="mt-4 min-h-12 text-sm leading-6 text-gray-400">
                    {item.description}
                  </p>

                  <button
                    onClick={() => addToCart(item)}
                    className="mt-5 w-full rounded-lg bg-orange-500 px-4 py-3 font-bold text-white transition hover:bg-orange-600"
                  >
                    Add to Cart
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="cart" className="mx-auto max-w-7xl px-6 py-16">
        <h2 className="mb-8 text-3xl font-bold">Your Shopping Cart</h2>

        {cart.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-gray-400">
            Your cart is empty. Add some delicious food!
          </p>
        ) : (
          <div className="space-y-4">
            {cart.map((item) => (
              <div
  key={item.id}
  className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#1b1b1b] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-5"
>
                <div>
                  <h3 className="font-bold">{item.name}</h3>
                  <p className="mt-1 text-sm text-gray-400">
                    Rs. {Number(item.price).toLocaleString("en-PK")} each
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button onClick={() => updateQuantity(item.id, -1)} className="rounded bg-white/10 px-3 py-2 hover:bg-white/20">
                    −
                  </button>
                  <span className="min-w-6 text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, 1)} className="rounded bg-white/10 px-3 py-2 hover:bg-white/20">
                    +
                  </button>
                  <button onClick={() => removeFromCart(item.id)} className="ml-2 text-sm text-red-400 hover:text-red-300">
                    Remove
                  </button>
                </div>

                <p className="font-bold text-orange-400">
                  Rs. {(Number(item.price) * item.quantity).toLocaleString("en-PK")}
                </p>
              </div>
            ))}

            <div className="rounded-xl bg-[#242424] p-4 text-left sm:p-6 sm:text-right">
              <p className="text-gray-400">Total Items: {cartCount}</p>
              <h3 className="mt-2 text-2xl font-black text-orange-400">
                Total: Rs. {cartTotal.toLocaleString("en-PK")}
              </h3>
             <button
  onClick={placeOrder}
  disabled={placingOrder || cart.length === 0}
 className="mt-6 w-full rounded-lg bg-orange-500 px-8 py-3 font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
>
  {placingOrder ? "Placing Order..." : "Place Order"}
</button>

{orderMessage && (
  <p className="mt-4 rounded-lg bg-white/10 p-4 text-sm">
    {orderMessage}
  </p>
)}
            </div>
          </div>
        )}
      </section>

     <section className="border-t border-white/10 bg-[#171717] px-4 py-10 text-center sm:px-6 sm:py-12">
        <h2 className="text-2xl font-bold">Restaurant Management</h2>
        <p className="mt-3 text-gray-400">
          View the restaurant dashboard and menu management system.
        </p>
        <Link href="/admin" className="mt-6 inline-block rounded-lg bg-orange-500 px-7 py-3 font-bold hover:bg-orange-600">
          Visit Admin Dashboard
        </Link>
      </section>

      <footer className="border-t border-white/10 px-4 py-7 text-center text-xs leading-6 text-gray-500 sm:px-6 sm:py-8 sm:text-sm">
        © 2026 The Food House. Dynamic Restaurant Website.
        <br />
        Powered by Next.js and NeonDB.
      </footer>
    </main>
  );
}
