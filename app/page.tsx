"use client";
import { Shell, Action } from "./Shell";
import { Book, Coffee, LampDesk } from "lucide-react";
import { useState } from "react";
type Product = {
  id: string;
  name: string;
  cents: number;
  kind: "Book" | "Cup" | "Light";
};
type Data = {
  user: { name: string; demo: boolean; admin: boolean };
  products: Product[];
  items: { productId: string; quantity: number }[];
  orders: {
    id: string;
    lines: { name: string; quantity: number; cents: number }[];
    total: number;
    createdAt: string;
  }[];
};
const money = (n: number) => "$" + (n / 100).toFixed(2);
export default function Page() {
  return (
    <Shell<Data>
      brand="Stillroom"
      info="A simulated store. No real payments."
      headline="Your shelf."
      open
    >
      {(data, act) => <Store key={data.user?.name} data={data} act={act} />}
    </Shell>
  );
}
function Store({ data, act }: { data: Data; act: Action }) {
  const { user, products, items, orders } = data;
  const [view, tab] = useState("Shop"),
    [draft, edit] = useState<Partial<Product>>();
  const quantity = (id: string) =>
    items.find((i) => i.productId === id)?.quantity || 0;
  const cart = (id: string, n: number) =>
    act({ action: "cart", id, quantity: n });
  const manage = user?.admin || user?.demo;
  return (
    <div className="stack">
      <div className="spread">
        <div>
          <small>Demo store / USD</small>
          <h1>{view === "Shop" ? "Everyday objects" : view}</h1>
        </div>
        {user && (
          <div className="row">
            {["Shop", "Cart", "Orders"].map((v) => (
              <button
                key={v}
                className={view === v ? "solid" : ""}
                onClick={() => {
                  tab(v);
                  edit(undefined);
                }}
              >
                {v}
                {v === "Cart"
                  ? " · " + items.reduce((n, i) => n + i.quantity, 0)
                  : ""}
              </button>
            ))}
          </div>
        )}
      </div>
      {view === "Shop" && (
        <div className="spread">
          <p>
            {user?.demo
              ? "Private catalog · Try managing products here."
              : user
                ? "Browse the collection."
                : "Sign in or try the demo to add items."}
          </p>
          {manage && <button onClick={() => edit({})}>+ Add product</button>}
        </div>
      )}
      {draft && (
        <form
          className="panel row"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (
              await act({
                action: "save",
                id: draft.id,
                name: f.get("name"),
                cents: Math.round(Number(f.get("price")) * 100),
                kind: f.get("kind"),
              })
            )
              edit(undefined);
          }}
          key={draft.id || "new"}
        >
          <label>
            Name
            <input
              required
              maxLength={65}
              name="name"
              defaultValue={draft.name}
            />
          </label>
          <label>
            Price in USD
            <input
              type="number"
              min=".01"
              step=".01"
              required
              name="price"
              defaultValue={draft.cents ? draft.cents / 100 : ""}
            />
          </label>
          <select
            name="kind"
            aria-label="Illustration"
            defaultValue={draft.kind}
          >
            <option>Book</option>
            <option>Cup</option>
            <option>Light</option>
          </select>
          <button className="solid">Save</button>
          <button type="button" onClick={() => edit(undefined)}>
            Cancel
          </button>
        </form>
      )}
      {view === "Orders" ? (
        orders.length ? (
          orders.map((o) => (
            <article className="panel" key={o.id}>
              <small>
                Simulated order · {new Date(o.createdAt).toLocaleString()}
              </small>
              {o.lines.map((l, i) => (
                <p key={i}>
                  {l.name} × {l.quantity} · {money(l.cents * l.quantity)}
                </p>
              ))}
              <b>Total {money(o.total)}</b>
            </article>
          ))
        ) : (
          <p>No orders yet.</p>
        )
      ) : (
        <>
          {!products.length && view === "Shop" && <p>The catalog is empty.</p>}
          <div className="cards">
            {products
              .filter((p) => view === "Shop" || quantity(p.id))
              .map((p) => {
                const n = quantity(p.id),
                  Icon = { Book, Cup: Coffee, Light: LampDesk }[p.kind];
                return (
                  <article key={p.id} className="panel">
                    <div className={"art " + p.kind}>
                      <Icon size={100} strokeWidth={1} />
                    </div>
                    <h2>{p.name}</h2>
                    <p>{money(p.cents)}</p>
                    <div className="row">
                      {user &&
                        (n ? (
                          <>
                            <button
                              aria-label="Decrease quantity"
                              onClick={() => cart(p.id, n - 1)}
                            >
                              −
                            </button>
                            {n}
                            <button
                              aria-label="Increase quantity"
                              disabled={n >= 20}
                              onClick={() => cart(p.id, n + 1)}
                            >
                              +
                            </button>
                          </>
                        ) : (
                          <button
                            className="solid"
                            onClick={() => cart(p.id, 1)}
                          >
                            Add to cart
                          </button>
                        ))}
                      {manage && view === "Shop" && (
                        <>
                          <button onClick={() => edit(p)}>Edit</button>
                          <button
                            onClick={() =>
                              confirm(
                                "Remove this product from the catalog and carts?",
                              ) && act({ action: "delete", id: p.id })
                            }
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
          {view === "Cart" &&
            (items.length ? (
              <div className="spread">
                <p>
                  No payment or shipping. Total{" "}
                  {money(
                    products.reduce((n, p) => n + quantity(p.id) * p.cents, 0),
                  )}
                </p>
                <button
                  className="solid"
                  onClick={async () => {
                    if (await act({ action: "checkout" })) tab("Orders");
                  }}
                >
                  Simulate checkout
                </button>
              </div>
            ) : (
              <p>Your cart is empty.</p>
            ))}
        </>
      )}
    </div>
  );
}
