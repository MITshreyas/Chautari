import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  Heart,
  MapPin,
  ArrowRight,
  LayoutGrid,
  Headphones,
  Armchair,
  Bike,
  BookOpen,
  Guitar,
  Shirt,
  Plus,
  Gavel,
  Store,
} from "lucide-react";
import "./app.css";

const state = document.querySelector("#state");
const data = state && JSON.parse(state.content.textContent);
const money = (n) => "NPR " + n.toLocaleString("en-IN");
const icons = {
  c0: Headphones,
  c1: Armchair,
  c2: Bike,
  c3: BookOpen,
  c6: Guitar,
  c7: Shirt,
};
function Post({ action, children, confirm }) {
  return (
    <form
      action={"/" + action}
      method="post"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="csrf" value={data.csrf} />
      <input type="hidden" name="panel" value={data.page} />
      {children}
    </form>
  );
}
function Save({ item }) {
  if (data.admin || item.own) return null;
  const label = item.saved ? "Remove from saved" : "Save listing";
  const heart = <Heart size={19} fill={item.saved ? "currentColor" : "none"} />;
  return (
    <div className="favorite">
      {data.name ? (
        <Post action={"save/" + item.id}>
          <button aria-label={label}>{heart}</button>
        </Post>
      ) : (
        <a href="/login" aria-label="Sign in to save">
          {heart}
        </a>
      )}
    </div>
  );
}
function Shop() {
  const [category, choose] = useState("all"),
    [query, search] = useState(""),
    [type, filter] = useState("all");
  const products = data.products.filter(
    (p) =>
      (category === "all" || category === p.category) &&
      (type === "all" || type === p.type) &&
      [p.title, p.location, p.condition]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <section className="welcome">
        <small>
          <MapPin size={16} /> COMMUNITY MARKETPLACE · NEPAL
        </small>
        <h1>
          See what <em>Nepal</em>
          <br />
          is selling.
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            document.querySelector("#results").scrollIntoView();
          }}
        >
          <Search size={20} />
          <input
            aria-label="Search listings"
            placeholder="Search items or cities"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button>Search</button>
        </form>
      </section>
      <div className="rail">
        {[{ id: "all", name: "All items" }, ...data.categories].map((c) => {
          const Icon = icons[c.id] || LayoutGrid;
          return (
            <button
              key={c.id}
              aria-pressed={category === c.id}
              onClick={() => choose(c.id)}
            >
              <Icon size={17} />
              {c.name}
            </button>
          );
        })}
      </div>
      <div className="rtitle" id="results">
        <h2>
          {category === "all" && !query
            ? "Fresh finds"
            : products.length === 1
              ? "1 result"
              : products.length + " results"}
        </h2>
        <select
          aria-label="Sale type"
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="all">All sale types</option>
          <option value="fixed">Fixed price</option>
          <option value="auction">Auctions</option>
        </select>
        <a href="/browse">
          All filters <ArrowRight size={16} />
        </a>
      </div>
      <div className="goods">
        {products.map((p) => (
          <article key={p.id}>
            <a href={"/listing/" + p.id}>
              <div className="picture">
                {p.photo ? <img src={p.photo} alt="" /> : <Store />}
                {p.auction && (
                  <span>
                    <Gavel size={14} />
                    {p.auction} auction
                  </span>
                )}
              </div>
              <h3>{p.title}</h3>
              <strong>{money(p.price)}</strong>
              <div className="place">
                <MapPin size={14} />
                {p.location} · {p.condition}
              </div>
            </a>
            <Save item={p} />
          </article>
        ))}
      </div>
      {!products.length && (
        <button
          onClick={() => {
            choose("all");
            search("");
            filter("all");
          }}
        >
          No matches. Clear filters
        </button>
      )}
    </>
  );
}
function Actions({ tab, item: p }) {
  const seller = data.page === "seller",
    pending = p.status === "Pending",
    url = "/listing/" + (p.listing || p.id);
  const decision = (v, label) => (
    <button name="decision" value={v}>
      {label}
    </button>
  );
  switch (tab) {
    case "Orders":
      return (
        <>
          <Post action={"order-status/" + p.id}>
            {pending && seller && decision("confirm", "Confirm order")}
            {seller &&
              p.status === "Confirmed" &&
              decision("complete", "Mark completed")}
            {(pending || (seller && p.status === "Confirmed")) &&
              decision("cancel", "Cancel order")}
          </Post>
          <Post action={"order-thread/" + p.id}>
            <button>Message {seller ? "buyer" : "seller"}</button>
          </Post>
        </>
      );
    case "Offers":
      return (
        <>
          {((seller && pending) || (!seller && p.status === "Countered")) && (
            <Post action={"respond/" + p.id}>
              {decision("accept", "Accept")}
              {decision("reject", "Reject")}
            </Post>
          )}
          {seller && pending && (
            <Post action={"respond/" + p.id}>
              <input
                aria-label="Counter amount"
                name="amount"
                type="number"
                min="1"
                required
                placeholder="NPR"
              />
              {decision("counter", "Counter")}
            </Post>
          )}
          {!seller && p.status === "Accepted" && (
            <a href={"/purchase/" + p.listing + "?offer=" + p.id}>
              Review purchase
            </a>
          )}
          <a href={url}>View item</a>
        </>
      );
    case "Users":
      return (
        p.role !== "admin" && (
          <Post
            action={"suspend/" + p.id}
            confirm={p.suspended ? null : "Suspend this account?"}
          >
            <button>{p.suspended ? "Restore" : "Suspend"}</button>
          </Post>
        )
      );
    case "Categories":
      return (
        <Post action={"category/" + p.id}>
          <input
            name="name"
            aria-label="Category"
            defaultValue={p.name}
            required
            maxLength={45}
          />
          <select
            aria-label="Status"
            name="status"
            defaultValue={p.active ? "active" : "inactive"}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button>Save</button>
        </Post>
      );
    case "Reports":
      return (
        <>
          <a href={url}>View listing</a>
          {pending && (
            <Post action={"review/" + p.id}>
              <input
                name="note"
                placeholder="Decision note"
                required
                maxLength={500}
              />
              {decision("dismiss", "Dismiss")}
              {decision("remove", "Remove listing")}
            </Post>
          )}
        </>
      );
    case "Audit":
      return null;
    default:
      return (
        <>
          <a href={url}>View</a>
          {tab === "Listings" && p.status === "Active" && (
            <>
              <a href={"/edit/" + p.id}>Edit</a>
              <Post action={"remove/" + p.id} confirm="Remove this listing?">
                <button>Remove</button>
              </Post>
            </>
          )}
          {tab === "Saved" && (
            <Post action={"save/" + p.id}>
              <button>Unsave</button>
            </Post>
          )}
        </>
      );
  }
}
function Panel() {
  const role = data.admin
    ? "Admin"
    : data.page === "seller"
      ? "Seller"
      : "Buyer";
  const tabs = {
    Admin: ["Reports", "Users", "Categories", "Audit"],
    Seller: ["Listings", "Orders", "Offers"],
    Buyer: ["Orders", "Saved", "Offers", "Bids"],
  }[role];
  const [tab, select] = useState(
    tabs.find(
      (t) =>
        t ===
        (location.hash.slice(1) ||
          new URLSearchParams(location.search).get("tab")),
    ) || tabs[0],
  );
  const [q, setQ] = useState("");
  const items = data[tab].filter((p) =>
    [p.title, p.name, p.email, p.reference, p.status, p.reason, p.actor]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <section className="panel">
      <div className="rtitle">
        <div>
          <small>{data.name}</small>
          <h1>{role} panel</h1>
        </div>
        {role === "Seller" ? (
          <a className="primary" href="/new">
            <Plus size={18} />
            Create listing
          </a>
        ) : role === "Buyer" ? (
          <a className="primary" href="/">
            Shop marketplace
          </a>
        ) : null}
      </div>
      <div className="rail">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              select(t);
              setQ("");
              history.replaceState(null, "", "#" + t);
            }}
          >
            {t} · {data[t].length}
          </button>
        ))}
      </div>
      <div className="rtitle">
        <h2>{tab}</h2>
        <input
          type="search"
          placeholder={"Search " + tab.toLowerCase()}
          aria-label={"Search " + tab}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {tab === "Categories" && (
        <Post action="category">
          <input
            name="name"
            required
            placeholder="New category"
            maxLength={45}
          />
          <button>Add category</button>
        </Post>
      )}
      {items.map((p, i) => (
        <article className="lineitem" key={p.id || i}>
          {p.photo && <img alt="" src={p.photo} />}
          <div>
            <h3>{p.title || p.name}</h3>
            {[
              p.reference,
              p.email,
              p.role && (p.suspended ? "Suspended" : "Active"),
              p.status,
              p.auction,
              p.actor,
              p.time && new Date(p.time).toLocaleString(),
              (p.price || p.amount) && money(p.price || p.amount),
            ]
              .filter(Boolean)
              .join(" · ")}
            {(p.message || p.reason) && (
              <p>
                {p.message || p.reason} {p.note}
              </p>
            )}
          </div>
          <Actions item={p} tab={tab} />
        </article>
      ))}
      {!items.length && (
        <p className="empty">
          {q ? "No matches found." : "No " + tab.toLowerCase() + " yet."}
        </p>
      )}
    </section>
  );
}
if (data)
  createRoot(document.getElementById("root")).render(
    data.page === "" ? <Shop /> : <Panel />,
  );
