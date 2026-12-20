import http from "node:http";
import { fileURLToPath } from "node:url";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { openStorage } from "./storage.mjs";
const PORT = Number(process.env.PORT || 3000),
  HOST = process.env.HOST || "127.0.0.1";
const production = process.env.NODE_ENV === "production";
const origin = process.env.CHAUTARI_ORIGIN;
if (
  production &&
  (!origin ||
    new URL(origin).protocol !== "https:" ||
    new URL(origin).origin !== origin ||
    !process.env.CHAUTARI_DB)
) {
  throw new Error(
    "Production requires an HTTPS CHAUTARI_ORIGIN and persistent CHAUTARI_DB path.",
  );
}
const legacyPath =
  process.env.CHAUTARI_DATA ||
  fileURLToPath(new URL("./data.json", import.meta.url));
const dbPath =
  process.env.CHAUTARI_DB ||
  (process.env.CHAUTARI_DATA
    ? legacyPath + ".sqlite"
    : fileURLToPath(new URL("./marketplace.sqlite", import.meta.url)));
const css = readFileSync(new URL("./style.css", import.meta.url));
const heroFonts = new Map(
  ["playfair-hero", "playfair-hero-italic"].map((name) => [
    "/fonts/" + name + ".woff",
    readFileSync(new URL("./fonts/" + name + ".woff", import.meta.url)),
  ]),
);
const now = () => Date.now();
const uid = () => randomBytes(12).toString("hex");
const token = () => randomBytes(32).toString("hex");
const hash = (password, salt = randomBytes(16).toString("hex")) =>
  salt + ":" + scryptSync(password, salt, 64).toString("hex");
function validPassword(p, stored) {
  const [salt] = stored.split(":");
  return timingSafeEqual(Buffer.from(hash(p, salt)), Buffer.from(stored));
}
const demoPassword = process.env.CHAUTARI_DEMO_PASSWORD || "ChautariDemo42!";
const standardCategories = [
  ["c0", "Electronics"],
  ["c1", "Home & Living"],
  ["c2", "Sports & Outdoors"],
  ["c3", "Books & Stationery"],
  ["c6", "Musical Instruments"],
  ["c7", "Clothing & Accessories"],
];
const mergedDemoCategories = { c4: "c1", c5: "c3" };
const conditions = [
  "New",
  "Open box",
  "Refurbished",
  "Like new",
  "Used",
  "For parts",
];
const conditionOptions = conditions.map((condition) => [condition, condition]);
const extraProducts = [
  [
    "commuter-pack",
    "Everyday commuter backpack",
    "Barely used backpack with a padded laptop sleeve. Pickup in Kathmandu.",
    "c7",
    "Kathmandu",
    1800,
    "fixed",
    "Like new",
  ],
  [
    "espresso",
    "Compact espresso machine",
    "Includes the portafilter and drip tray. Pickup in Lalitpur.",
    "c1",
    "Lalitpur",
    7500,
    "auction",
  ],
  [
    "wireless-earbuds",
    "Wireless earbuds with case",
    "Box opened to check contents. Charging case included. Pickup in Bhaktapur.",
    "c0",
    "Bhaktapur",
    2300,
    "fixed",
    "Open box",
  ],
  [
    "smartphone",
    "Unlocked smartphone",
    "Refurbished and tested. Charging cable included. Pickup in Kathmandu.",
    "c0",
    "Kathmandu",
    16000,
    "auction",
    "Refurbished",
  ],
  [
    "canvas-sneakers",
    "Canvas sneakers, size 42",
    "Lightly worn. Try them on at pickup in Lalitpur.",
    "c7",
    "Lalitpur",
    2100,
    "fixed",
  ],
  [
    "notebook-set",
    "Notebook and pen set",
    "Two unused notebooks and a pen. Pickup in Kathmandu.",
    "c3",
    "Kathmandu",
    650,
    "fixed",
    "New",
  ],
  [
    "demo-keyboard",
    "Mechanical keyboard",
    "Black mechanical keyboard with visible signs of use. Pickup in Kathmandu.",
    "c0",
    "Kathmandu",
    3200,
    "fixed",
  ],
  [
    "demo-singing-bowl",
    "Brass singing bowl with striker",
    "Brass bowl with a natural patina and wooden striker. Pickup in Lalitpur.",
    "c1",
    "Lalitpur",
    2400,
    "fixed",
  ],
  [
    "demo-guitar",
    "Acoustic guitar",
    "Natural-finish acoustic guitar with light wear. Pickup in Bhaktapur.",
    "c6",
    "Bhaktapur",
    6500,
    "fixed",
  ],
  [
    "demo-mugs",
    "Green ceramic mug pair",
    "Two green ceramic mugs. Pickup in Lalitpur.",
    "c1",
    "Lalitpur",
    850,
    "fixed",
  ],
  [
    "demo-lamp",
    "Cream desk lamp",
    "Compact cream desk lamp with a rounded shade. Pickup in Kathmandu.",
    "c1",
    "Kathmandu",
    1900,
    "fixed",
  ],
  [
    "demo-headphones",
    "Over-ear headphones",
    "Black over-ear headphones. Pickup in Bhaktapur.",
    "c0",
    "Bhaktapur",
    2800,
    "fixed",
  ],
  [
    "demo-duffel",
    "Canvas weekender bag",
    "Navy canvas duffel bag. Pickup in Kathmandu.",
    "c7",
    "Kathmandu",
    1800,
    "fixed",
  ],
];
const retiredDemoPhotos = Object.fromEntries(
  Object.entries({
    "laptop.webp": ["campus-laptop", "office-laptop", "travel-laptop"],
    "smartphone.webp": ["backup-phone", "dual-sim-phone", "student-phone"],
    "earphone.webp": ["commute-earbuds", "spare-earbuds"],
    "desk.webp": ["reading-desk", "homework-desk", "workspace-desk"],
    "bicycle.webp": ["commuter-bike", "weekend-bike"],
    "backpack.webp": ["college-pack", "day-trip-pack"],
    "sneaker.webp": ["court-sneakers", "walking-sneakers"],
    "coffee_machine.webp": ["coffee-station", "weekend-espresso"],
    "stationery.webp": ["journal-bundle"],
  }).flatMap(([photo, ids]) => ids.map((id) => [id, photo])),
);
function addDemoProducts(state) {
  if (state.catalogueVersion >= 7) return false;
  for (const [id, name] of standardCategories) {
    const category = state.categories.find((c) => c.id === id);
    if (category) category.name = name;
    else state.categories.push({ id, name, active: true });
  }
  const demoCategories = new Map(
    extraProducts.map(([id, , , category]) => [id, category]),
  );
  for (const id of [
    "college-pack",
    "day-trip-pack",
    "court-sneakers",
    "walking-sneakers",
  ])
    demoCategories.set(id, "c7");
  for (const item of state.listings) {
    item.category =
      (item.seller === "seller" && demoCategories.get(item.id)) ||
      mergedDemoCategories[item.category] ||
      item.category;
  }
  state.categories = state.categories.filter(
    (c) => !Object.hasOwn(mergedDemoCategories, c.id),
  );
  const time = Math.floor(now() / 60000) * 60000;
  if (state.users.some((u) => u.id === "seller")) {
    for (const [
      id,
      title,
      description,
      category,
      location,
      price,
      type,
      condition = "Used",
    ] of extraProducts) {
      if (state.listings.some((p) => p.id === id)) continue;
      state.listings.push({
        id,
        title,
        description,
        category,
        location,
        condition,
        price,
        type,
        seller: "seller",
        status: "Active",
        acceptsOffers: type === "fixed",
        start: time - 3600000,
        end: time + 7 * 86400000,
        increment: 500,
        created: id.startsWith("demo-") ? now() : time,
        images: [],
        bids: [],
      });
    }
  }
  state.catalogueVersion = 7;
  return true;
}
function seed() {
  const time = now();
  const users = ["buyer", "seller", "admin"].map((role, i) => ({
    id: role,
    name: ["Demo Buyer", "Demo Seller", "Marketplace Admin"][i],
    email: role + "@chautari.test",
    role: role === "admin" ? "admin" : "member",
    phone: "",
    password: hash(demoPassword),
    suspended: false,
  }));
  const categories = standardCategories.map(([id, name]) => ({
    id,
    name,
    active: true,
  }));
  const listings = [
    [
      "laptop",
      "Used Dell laptop",
      "Charger included. Pick up in Kathmandu.",
      "c0",
      "Kathmandu",
      45000,
      "fixed",
    ],
    [
      "desk",
      "Wooden study desk",
      "Solid wood with one drawer.",
      "c1",
      "Lalitpur",
      4200,
      "fixed",
    ],
    [
      "bicycle",
      "City bicycle",
      "Seven speeds. Helmet included.",
      "c2",
      "Bhaktapur",
      5000,
      "auction",
    ],
  ].map(([id, title, description, category, location, price, type]) => ({
    id,
    title,
    description,
    category,
    location,
    condition: "Used",
    price,
    type,
    seller: "seller",
    status: "Active",
    acceptsOffers: type === "fixed",
    start: Math.floor(time / 60000) * 60000 - 3600000,
    end: Math.floor(time / 60000) * 60000 + 7 * 86400000,
    increment: 500,
    created: time,
    images: [],
    bids: [],
  }));
  return {
    users,
    categories,
    listings,
    orders: [],
    offers: [],
    threads: [],
    reports: [],
    audit: [],
    sessions: {},
  };
}
const storage = openStorage(dbPath);
let db = storage.load();
function persist() {
  try {
    storage.save(db);
  } catch (error) {
    db = storage.load();
    throw error;
  }
}
if (!db) {
  if (production) {
    const email = (process.env.CHAUTARI_ADMIN_EMAIL || "").trim().toLowerCase();
    const password = process.env.CHAUTARI_ADMIN_PASSWORD || "";
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.endsWith("@chautari.test") ||
      password.length < 16 ||
      password.length > 128 ||
      password === demoPassword
    ) {
      throw new Error(
        "Set a real CHAUTARI_ADMIN_EMAIL and a unique 16–128 character CHAUTARI_ADMIN_PASSWORD for first startup.",
      );
    }
    const categories = standardCategories.map(([id, name]) => ({
      id,
      name,
      active: true,
    }));
    db = {
      users: [
        {
          id: uid(),
          name: "Marketplace Admin",
          email,
          role: "admin",
          password: hash(password),
          phone: "",
          suspended: false,
        },
      ],
      categories,
      listings: [],
      orders: [],
      offers: [],
      threads: [],
      reports: [],
      audit: [],
      sessions: {},
      catalogueVersion: 4,
      production: true,
    };
  } else {
    try {
      db = JSON.parse(readFileSync(legacyPath, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      db = seed();
    }
  }
  persist();
}
if (Boolean(db.production) !== production)
  throw new Error("Use separate databases for demo and production modes.");
if (!production && addDemoProducts(db)) persist();
const E = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) => "NPR " + n.toLocaleString("en-NP");
const date = (n) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kathmandu",
  }).format(n) + " NPT";
const user = (id) => db.users.find((x) => x.id === id);
const listing = (id) => db.listings.find((x) => x.id === id);
const cat = (id) => db.categories.find((x) => x.id === id);
const admin = (u) => u?.role === "admin";
const active = (p) =>
  p?.status === "Active" && cat(p.category)?.active === true;
const top = (p) => p.bids.at(-1)?.amount ?? p.price;
const minimum = (p) =>
  p.bids.length ? top(p) + p.increment : p.price + p.increment;
const auctionState = (p) =>
  now() < p.start ? "Scheduled" : now() >= p.end ? "Closed" : "Open";
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
const need = (condition, message, status = 400) => {
  if (!condition) fail(message, status);
};
const value = (f, k) => String(f.get(k) ?? "").trim();
function required(f, k, max) {
  const s = value(f, k);
  need(
    s.length > 0 && s.length <= max,
    k + " is required and must be at most " + max + " characters.",
  );
  return s;
}
function amount(f, k) {
  const n = Number(value(f, k));
  need(
    Number.isSafeInteger(n) && n > 0 && n <= 100000000,
    "Enter a valid " + k + " in whole rupees.",
  );
  return n;
}
const emailOK = (s) => s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const label = (name, field) => "<label>" + E(name) + field + "</label>";
const input = (name, val = "", type = "text", attrs = "") =>
  '<input name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  E(val) +
  '" ' +
  attrs +
  ">";
const area = (name, val = "", attrs = "") =>
  '<textarea name="' + name + '" ' + attrs + ">" + E(val) + "</textarea>";
const select = (name, options, current) =>
  '<select name="' +
  name +
  '">' +
  options
    .map(
      ([val, label]) =>
        '<option value="' +
        E(val) +
        '"' +
        (val === current ? " selected" : "") +
        ">" +
        E(label) +
        "</option>",
    )
    .join("") +
  "</select>";
const btn = (s, cls = "") =>
  '<button class="' + cls + '">' + E(s) + "</button>";
const link = (url, s, cls = "") =>
  '<a class="' + cls + '" href="' + E(url) + '">' + E(s) + "</a>";
const hidden = (name, val) =>
  '<input type="hidden" name="' + name + '" value="' + E(val) + '">';
function form(ctx, action, body, cls = "", upload = false) {
  return (
    '<form method="post" action="' +
    E(action) +
    '" class="' +
    cls +
    '"' +
    (upload ? ' enctype="multipart/form-data"' : "") +
    ">" +
    hidden("csrf", ctx.session.csrf) +
    body +
    "</form>"
  );
}
const row = (title, body) =>
  '<article class="record"><h3>' + E(title) + "</h3>" + body + "</article>";
const rows = (a, fn, empty = "Nothing here yet.") =>
  a.length ? a.map(fn).join("") : '<p class="empty">' + E(empty) + "</p>";
const newDemoPhotos = {
  "demo-mugs": "demo-mugs.webp",
  "demo-lamp": "demo-lamp.webp",
  "demo-headphones": "demo-headphones.webp",
  "demo-duffel": "demo-duffel.webp",
};
const bundledPhotos = {
  ...newDemoPhotos,
  "demo-keyboard": "demo-keyboard.webp",
  "demo-singing-bowl": "demo-singing-bowl.webp",
  "demo-guitar": "demo-guitar.webp",
  laptop: "laptop.webp",
  desk: "desk.webp",
  bicycle: "bicycle.webp",
  "commuter-pack": "backpack.webp",
  espresso: "coffee_machine.webp",
  "wireless-earbuds": "earphone.webp",
  smartphone: "smartphone.webp",
  "canvas-sneakers": "sneaker.webp",
  "notebook-set": "stationery.webp",
  ...retiredDemoPhotos,
};
const assets = new Set([
  ...Object.values(bundledPhotos),
  "chautari-logo.webp",
  "chautari-icon.png",
  "community-handoff.webp",
  "sell-backpack.webp",
  "storefront-workspace.webp",
]);
function listingPhoto(p) {
  const bundled = bundledPhotos[p.id];
  return p.images[0] || (bundled ? "/images/" + bundled : "");
}

function art(p) {
  const custom = p.images[0];
  const photo = listingPhoto(p);
  const alt = custom ? p.title : "Illustrative photo for " + p.title;
  return (
    '<div class="art' +
    (custom
      ? " uploaded"
      : Object.hasOwn(newDemoPhotos, p.id)
        ? " demo-photo"
        : "") +
    '">' +
    (photo
      ? '<img src="' +
        E(photo) +
        '" alt="' +
        E(alt) +
        '" loading="lazy" decoding="async">'
      : "<span>No photo available</span>") +
    "</div>"
  );
}
const logo =
  '<a href="/" class="brand" aria-label="Chautari home"><img src="/images/chautari-logo.webp" alt="Chautari" width="164" height="44"></a>';
function pageLink(url, label, current, cls = "") {
  return (
    '<a href="' +
    E(url) +
    '" class="' +
    E(cls) +
    '"' +
    (current ? ' aria-current="page"' : "") +
    ">" +
    E(label) +
    "</a>"
  );
}
function sectionLinks(items, label) {
  return (
    '<nav class="section-nav" aria-label="' +
    E(label) +
    '">' +
    items.map(([id, title]) => link("#" + id, title)).join("") +
    "</nav>"
  );
}
function workspacePanel(id, title, content) {
  return (
    '<section class="workspace-panel" id="' +
    id +
    '"><h2>' +
    E(title) +
    "</h2>" +
    content +
    "</section>"
  );
}
function reactData(ctx, page) {
  const u = ctx.user;
  const data = {
    page,
    name: u?.name,
    admin: admin(u),
    csrf: ctx.session?.csrf,
  };
  if (page === "admin") {
    return {
      ...data,
      Reports: db.reports.map((r) => ({
        ...r,
        title: listing(r.listing)?.title,
      })),
      Users: db.users.map(({ id, name, email, suspended, role }) => ({
        id,
        name,
        email,
        suspended,
        role,
      })),
      Categories: db.categories,
      Audit: db.audit
        .slice(-50)
        .reverse()
        .map((a) => ({
          title: a.action,
          actor: user(a.actor)?.name,
          time: a.time,
        })),
    };
  }
  const product = (p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    location: p.location,
    price: top(p),
    condition: p.condition,
    type: p.type,
    status: p.status,
    auction: p.type === "auction" ? auctionState(p) : null,
    saved: u?.saved?.includes(p.id),
    own: u?.id === p.seller,
    photo: listingPhoto(p),
  });
  if (page === "")
    return {
      ...data,
      products: db.listings.filter(visibleListing).reverse().map(product),
      categories: db.categories.filter((c) => c.active),
    };
  const side = page === "seller" ? "seller" : "buyer";
  const records = (items) =>
    items
      .filter((o) => o[side] === u.id)
      .map((o) => ({
        id: o.id,
        title: o.title || listing(o.listing)?.title,
        amount: o.amount,
        status: o.status,
        listing: o.listing,
        message: o.message,
        reference: o.reference,
      }))
      .reverse();
  const items = (fn) => db.listings.filter(fn).reverse().map(product);
  return {
    ...data,
    Orders: records(db.orders),
    Offers: records(db.offers),
    ...(side === "seller"
      ? { Listings: items((p) => p.seller === u.id) }
      : {
          Saved: items((p) => active(p) && u.saved?.includes(p.id)),
          Bids: items((p) => p.bids.some((b) => b.user === u.id)),
        }),
  };
}
function shell(ctx, title, content, notice = "", page = "error") {
  const u = ctx.user;
  const react = ["", "buyer", "seller", "dashboard", "admin"].includes(page)
    ? '<template id="state">' +
      E(JSON.stringify(reactData(ctx, page))) +
      '</template><script defer src="/app.js"></script>'
    : "";
  const nav =
    '<nav class="main-nav" aria-label="Main navigation">' +
    pageLink("/browse", "Explore", page === "browse") +
    (u
      ? (admin(u)
          ? pageLink("/admin", "Administration", page === "admin")
          : pageLink(
              "/buyer",
              "Buyer",
              page === "buyer" || page === "dashboard",
            ) +
            pageLink("/seller", "Seller", page === "seller") +
            pageLink("/messages", "Messages", page === "messages")) +
        pageLink("/profile", "Profile", page === "profile") +
        form(ctx, "/logout", btn("Sign out"), "inline")
      : pageLink("/login", "Sign in", page === "login") +
        pageLink("/register", "Join", page === "register", "primary")) +
    "</nav>";
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="description" content="Buy and sell new and used products, or bid in local auctions across Nepal.">' +
    "<title>" +
    E(title) +
    ' · Chautari</title><link rel="icon" type="image/png" sizes="64x64" href="/images/chautari-icon.png"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/app.css"></head>' +
    '<body><a href="#main-content" class="skip">Skip to content</a><header><div class="wrap masthead">' +
    logo +
    nav +
    "</div></header>" +
    '<main id="main-content" class="wrap">' +
    (notice ? '<p class="notice" role="status">' + E(notice) + "</p>" : "") +
    react +
    '<div id="root">' +
    content +
    "</div></main>" +
    '<footer><div class="wrap footer-inner">' +
    logo +
    '<nav aria-label="Footer">' +
    link("/browse", "Marketplace") +
    link("/browse?type=auction", "Auctions") +
    (u && !admin(u)
      ? link("/new", "Sell an item")
      : !u
        ? link("/register", "Sell an item")
        : "") +
    "</nav></div></footer></body></html>"
  );
}
function visibleListing(p) {
  return (
    active(p) &&
    !(
      p.seller === "seller" &&
      !p.images.length &&
      Object.hasOwn(retiredDemoPhotos, p.id)
    )
  );
}
function listingCard(p) {
  return (
    '<article class="card">' +
    link("/listing/" + p.id, "View " + p.title, "card-link") +
    art(p) +
    '<div class="card-body"><p class="card-category">' +
    E(cat(p.category)?.name) +
    "</p><h3>" +
    E(p.title) +
    "</h3><b>" +
    money(top(p)) +
    "</b>" +
    '<p class="muted">' +
    E(p.location) +
    " · " +
    E(p.condition) +
    "</p></div>" +
    (p.type === "auction"
      ? '<span class="pill auction-tag">' + auctionState(p) + " auction</span>"
      : "") +
    "</article>"
  );
}

function homePage(ctx) {
  const member = ctx.user && !admin(ctx.user);
  const sellLink = member ? "/new" : !ctx.user ? "/register" : "";
  const listings = db.listings
    .filter(visibleListing)
    .sort((a, b) => b.created - a.created);
  const categoryCounts = new Map();
  for (const item of listings)
    categoryCounts.set(
      item.category,
      (categoryCounts.get(item.category) || 0) + 1,
    );
  const tiles = db.categories
    .filter((c) => c.active)
    .map((c) => {
      const count = categoryCounts.get(c.id) || 0;
      return (
        '<a class="home-category" href="/browse?category=' +
        encodeURIComponent(c.id) +
        '#market">' +
        "<span>" +
        E(c.name) +
        "</span><small>" +
        count +
        (count === 1 ? " listing" : " listings") +
        "</small></a>"
      );
    })
    .join("");
  const openAuctions = listings.filter(
    (p) => p.type === "auction" && auctionState(p) === "Open",
  ).length;
  const latest = listings.slice(0, 4);
  return (
    '<form action="/browse" class="home-search" role="search"><label><span class="visually-hidden">Search listings</span>' +
    input("q", "", "search", 'placeholder="What are you looking for?"') +
    "</label>" +
    btn("Search", "primary") +
    "</form>" +
    '<section class="hero" aria-labelledby="hero-title">' +
    '<img class="hero-image" src="/images/community-handoff.webp" alt="Two people exchanging a secondhand camera" width="1400" height="1050" fetchpriority="high">' +
    '<div class="hero-copy"><h1 id="hero-title">See what <em>Nepal</em><br>is selling.</h1>' +
    link("/browse", "Explore listings", "primary") +
    "</div></section>" +
    '<section class="home-discovery" id="market" aria-labelledby="category-heading"><div class="heading">' +
    '<h2 id="category-heading">Shop by category</h2>' +
    link("/browse", "View all listings") +
    "</div>" +
    (tiles
      ? '<nav class="home-categories" aria-label="Shop by category">' +
        tiles +
        "</nav>"
      : "") +
    "</section>" +
    '<section class="home-latest" aria-labelledby="latest-heading"><div class="heading"><h2 id="latest-heading">New on Chautari</h2>' +
    link("/browse", "Browse all listings") +
    '</div><div class="grid">' +
    rows(latest, listingCard, "No listings yet.") +
    "</div></section>" +
    '<div class="home-paths"><section class="home-auctions"><h2>Auctions</h2><p>' +
    (openAuctions
      ? openAuctions +
        (openAuctions === 1 ? " auction is" : " auctions are") +
        " open for bids."
      : "No auctions open for bids.") +
    "</p>" +
    link("/browse?type=auction", "Browse auctions", "primary") +
    "</section>" +
    (sellLink
      ? '<section class="home-selling"><img class="sell-photo" src="/images/sell-backpack.webp" alt="" loading="lazy"><div><h2>Have something to sell?</h2><p>Set a price or start an auction.</p>' +
        link(sellLink, "Sell an item", "primary") +
        "</div></section>"
      : "") +
    "</div>"
  );
}
function browse(ctx, q) {
  const keyword = q.get("q")?.trim().toLowerCase() || "",
    category =
      (!production && mergedDemoCategories[q.get("category")]) ||
      q.get("category") ||
      "",
    type = q.get("type") || "",
    location = q.get("location")?.trim().toLowerCase() || "",
    condition = q.get("condition") || "";
  const min = q.get("min") || "",
    max = q.get("max") || "",
    sort = q.get("sort") || "";
  let result = db.listings.filter(
    (p) =>
      visibleListing(p) &&
      (!keyword ||
        (p.title + " " + p.description).toLowerCase().includes(keyword)) &&
      (!category || p.category === category) &&
      (!type || p.type === type) &&
      (!location || p.location.toLowerCase().includes(location)) &&
      (!condition || p.condition === condition) &&
      (!min || top(p) >= Number(min)) &&
      (!max || top(p) <= Number(max)),
  );
  if (sort === "low") result.sort((a, b) => top(a) - top(b));
  else if (sort === "high") result.sort((a, b) => top(b) - top(a));
  else result.sort((a, b) => b.created - a.created);
  const cats = db.categories.filter((x) => x.active);
  const categoryUrl = (id) => {
    const params = new URLSearchParams(q);
    params.delete("p");
    if (id) params.set("category", id);
    else params.delete("category");
    return "/browse" + (params.size ? "?" + params.toString() : "") + "#market";
  };
  const count = result.length,
    pageSize = 12,
    last = Math.max(1, Math.ceil(count / pageSize));
  const page = Math.min(
    last,
    Math.max(1, Number.parseInt(q.get("p"), 10) || 1),
  );
  const pageUrl = (n) => {
    const params = new URLSearchParams(q);
    params.set("p", n);
    return "/browse?" + params.toString() + "#market";
  };
  const pages =
    last > 1
      ? '<nav class="pagination" aria-label="Listing pages">' +
        (page > 1 ? link(pageUrl(page - 1), "Previous", "chip") : "") +
        "<span>Page " +
        page +
        " of " +
        last +
        "</span>" +
        (page < last ? link(pageUrl(page + 1), "Next", "chip") : "") +
        "</nav>"
      : "";
  result = result.slice((page - 1) * pageSize, page * pageSize);
  const categoryNav =
    '<nav class="chips" aria-label="Product categories">' +
    pageLink(
      categoryUrl(""),
      "All categories",
      !category,
      "chip" + (!category ? " chosen" : ""),
    ) +
    cats
      .map((c) =>
        pageLink(
          categoryUrl(c.id),
          c.name,
          category === c.id,
          "chip" + (category === c.id ? " chosen" : ""),
        ),
      )
      .join("") +
    "</nav>";
  const hasFilters = location || condition || type || min || max || sort;
  const activeFilters = [
    ["q", keyword ? q.get("q").trim() : ""],
    ["category", cat(category)?.name],
    [
      "type",
      type === "fixed" ? "Buy now" : type === "auction" ? "Auction" : "",
    ],
    ["location", location ? q.get("location").trim() : ""],
    ["condition", condition],
    ["min", min ? "From NPR " + min : ""],
    ["max", max ? "Up to NPR " + max : ""],
    [
      "sort",
      sort === "low" ? "Lowest price" : sort === "high" ? "Highest price" : "",
    ],
  ].filter(([, name]) => name);
  const filterSummary = activeFilters.length
    ? '<nav class="active-filters" aria-label="Active filters">' +
      activeFilters
        .map(([key, name]) => {
          const params = new URLSearchParams(q);
          params.delete(key);
          params.delete("p");
          const url =
            "/browse" +
            (params.size ? "?" + params.toString() : "") +
            "#market";
          return (
            '<a class="chip" href="' +
            E(url) +
            '" aria-label="' +
            E("Remove filter: " + name) +
            '">' +
            E(name) +
            ' <span aria-hidden="true">×</span></a>'
          );
        })
        .join("") +
      link("/browse#market", "Clear all") +
      "</nav>"
    : "";
  const marketFilters =
    '<form action="/browse#market" class="market-search" role="search"><div class="search-bar">' +
    '<label class="search-field"><span class="visually-hidden">Search products</span>' +
    input("q", q.get("q") || "", "search", 'placeholder="Search products"') +
    "</label>" +
    btn("Search", "primary") +
    '</div><details class="filter-options"' +
    (hasFilters ? " open" : "") +
    '><summary>Filters &amp; sort</summary><div class="filters">' +
    label(
      "Category",
      select(
        "category",
        [["", "All categories"], ...cats.map((c) => [c.id, c.name])],
        category,
      ),
    ) +
    label(
      "Location",
      input(
        "location",
        q.get("location") || "",
        "text",
        'placeholder="Any location"',
      ),
    ) +
    label(
      "Condition",
      select("condition", [["", "Any"], ...conditionOptions], condition),
    ) +
    label(
      "Listing type",
      select(
        "type",
        [
          ["", "All types"],
          ["fixed", "Fixed price"],
          ["auction", "Auction"],
        ],
        type,
      ),
    ) +
    label("Min price (NPR)", input("min", min, "number", 'min="0"')) +
    label("Max price (NPR)", input("max", max, "number", 'min="0"')) +
    label(
      "Sort by",
      select(
        "sort",
        [
          ["", "Newest"],
          ["low", "Price: low to high"],
          ["high", "Price: high to low"],
        ],
        sort,
      ),
    ) +
    '<div class="actions">' +
    btn("Apply filters") +
    link("/browse", "Clear") +
    "</div></div></details></form>";
  const saleType = (kind) => {
    const params = new URLSearchParams(q);
    params.delete("p");
    if (kind) params.set("type", kind);
    else params.delete("type");
    return "/browse" + (params.size ? "?" + params.toString() : "") + "#market";
  };
  const saleNav =
    '<nav class="sale-nav" aria-label="Listing types">' +
    [
      ["", "All listings"],
      ["fixed", "Buy now"],
      ["auction", "Auctions"],
    ]
      .map(([kind, name]) => pageLink(saleType(kind), name, type === kind))
      .join("") +
    "</nav>";
  const cards = rows(
    result,
    listingCard,
    "No listings match these filters. Try a different search or clear the filters.",
  );
  return (
    '<section id="market"><div class="heading market-heading"><h1>Marketplace</h1>' +
    (ctx.user && !admin(ctx.user)
      ? link("/new", "Sell an item", "primary")
      : !ctx.user
        ? link("/register", "Sell an item", "sell-link")
        : "") +
    '</div><div class="market-tools">' +
    marketFilters +
    categoryNav +
    "</div>" +
    filterSummary +
    '<div class="market-results">' +
    saleNav +
    '<p class="muted result-count">' +
    count +
    " result" +
    (count === 1 ? "" : "s") +
    '</p></div><div class="grid">' +
    cards +
    "</div>" +
    pages +
    "</section>"
  );
}
function listingPage(ctx, p) {
  const u = ctx.user,
    owner = u?.id === p.seller,
    available = active(p);
  need(available || owner || admin(u), "Listing not available.", 404);
  let action = "";
  const saveButton =
    available && u && !admin(u) && !owner
      ? form(
          ctx,
          "/save/" + p.id,
          btn(
            (u.saved || []).includes(p.id)
              ? "Remove from saved"
              : "Save listing",
          ),
          "inline",
        )
      : "";

  if (owner && p.status === "Active") {
    action = link("/edit/" + p.id, "Edit listing", "primary");
  } else if (available && u && !admin(u)) {
    if (p.type === "fixed")
      action =
        link("/purchase/" + p.id, "Buy Now", "primary") +
        (p.acceptsOffers
          ? "<details><summary>Make an offer</summary>" +
            form(
              ctx,
              "/offer/" + p.id,
              label(
                "Offer amount (NPR)",
                input("amount", "", "number", 'min="1" required'),
              ) +
                label(
                  "Message (optional)",
                  area("message", "", 'maxlength="500"'),
                ) +
                btn("Send offer", "primary"),
              "stack",
            ) +
            "</details>"
          : "");
    if (p.type === "auction" && auctionState(p) !== "Closed")
      action = form(
        ctx,
        "/bid/" + p.id,
        label(
          "Your bid (NPR)",
          input(
            "amount",
            minimum(p),
            "number",
            'min="' + minimum(p) + '" required',
          ),
        ) +
          '<button class="primary"' +
          (auctionState(p) === "Open" ? "" : " disabled") +
          ">Place bid</button>",
        "stack",
      );
    if (
      p.type === "auction" &&
      auctionState(p) === "Closed" &&
      p.bids.at(-1)?.user === u.id
    ) {
      action += form(
        ctx,
        "/claim-auction/" + p.id,
        btn("Claim winning bid", "primary"),
        "inline",
      );
    }
    action +=
      form(ctx, "/thread/" + p.id, btn("Message seller"), "inline") +
      "<details><summary>Report listing</summary>" +
      form(
        ctx,
        "/report/" + p.id,
        label(
          "Why are you reporting this listing?",
          area("reason", "", 'required maxlength="500"'),
        ) + btn("Submit report"),
        "stack",
      ) +
      "</details>";
  } else if (!u)
    action = link("/login", "Sign in to contact the seller", "primary");
  const auction =
    p.type === "auction"
      ? '<div class="auction-panel" id="auction" data-listing="' +
        E(p.id) +
        '"><strong>' +
        auctionState(p) +
        " auction</strong><div>Starts " +
        date(p.start) +
        " · Ends " +
        date(p.end) +
        '</div><div>Highest bid or starting price <b id="bid-price">' +
        money(top(p)) +
        "</b></div><div>Increment " +
        money(p.increment) +
        ' · <span id="bid-status">' +
        (p.bids.length === 1 ? "1 bid" : p.bids.length + " bids") +
        '</span></div><p id="auction-refresh" hidden>Auction closed. Reload this page to see the final result.</p></div>'
      : "";
  return (
    '<nav class="breadcrumb" aria-label="Breadcrumb">' +
    link("/browse", "Marketplace") +
    '<span aria-hidden="true">/</span>' +
    link(
      "/browse?category=" + encodeURIComponent(p.category) + "#market",
      cat(p.category)?.name || "Listings",
    ) +
    "</nav>" +
    '<div class="detail"><div class="listing-media">' +
    art(p) +
    (p.images.length > 1
      ? '<div class="gallery">' +
        p.images
          .slice(1)
          .map(
            (img, i) =>
              '<img src="' +
              E(img) +
              '" alt="Additional listing photo ' +
              (i + 1) +
              '">',
          )
          .join("") +
        "</div>"
      : "") +
    "</div>" +
    '<section class="listing-info"><div class="listing-meta"><span class="pill">' +
    E(p.condition) +
    "</span><span>" +
    E(p.location) +
    "</span></div>" +
    "<h1>" +
    E(p.title) +
    "</h1>" +
    (auction ? "" : '<p class="price">' + money(p.price) + "</p>") +
    '<p class="listing-seller">Seller <strong>' +
    E(user(p.seller)?.name) +
    '</strong> <span class="muted">· ' +
    E(p.status) +
    "</span></p>" +
    auction +
    '<div class="listing-actions">' +
    action +
    saveButton +
    '</div><div class="listing-description"><h2>Description</h2><p>' +
    E(p.description) +
    "</p></div></section></div>" +
    (auction ? '<script src="/live.js" defer></script>' : "")
  );
}
function editPage(ctx, p = {}) {
  const cats = db.categories.filter((c) => c.active || c.id === p.category);
  const local = (n) =>
    n ? new Date(n + 345 * 60000).toISOString().slice(0, 16) : "";
  return (
    '<div class="editor-page">' +
    link("/dashboard", "← Dashboard", "back-link") +
    "<h1>" +
    (p.id ? "Edit listing" : "Create a listing") +
    "</h1>" +
    form(
      ctx,
      p.id ? "/edit/" + p.id : "/new",
      "<fieldset><legend>Product details</legend>" +
        label(
          "Title",
          input("title", p.title, "text", 'required maxlength="100"'),
        ) +
        label(
          "Description",
          area("description", p.description, 'required maxlength="2000"'),
        ) +
        '<div class="form-grid">' +
        label(
          "Category",
          select(
            "category",
            cats.map((c) => [c.id, c.name]),
            p.category,
          ),
        ) +
        label(
          "Location",
          input("location", p.location, "text", 'required maxlength="80"'),
        ) +
        label(
          "Condition",
          select("condition", conditionOptions, p.condition || "Used"),
        ) +
        "</div></fieldset>" +
        '<fieldset><legend>Pricing</legend><div class="form-grid">' +
        label(
          "Listing type",
          select(
            "type",
            [
              ["fixed", "Fixed price"],
              ["auction", "Auction"],
            ],
            p.type,
          ),
        ) +
        label(
          "Price / starting price (NPR)",
          input("price", p.price, "number", 'min="1" required'),
        ) +
        "</div>" +
        '<label class="checkbox"><input type="checkbox" name="accepts" ' +
        (!p.id || p.acceptsOffers ? "checked" : "") +
        "> Accept offers on fixed price listings</label></fieldset>" +
        '<fieldset data-auction-fields><legend>Auction schedule (Nepal time)</legend><div class="form-grid">' +
        label("Starts", input("start", local(p.start), "datetime-local")) +
        label("Ends", input("end", local(p.end), "datetime-local")) +
        label(
          "Minimum bid increment (NPR)",
          input("increment", p.increment || 500, "number", 'min="1"'),
        ) +
        "</div></fieldset>" +
        "<fieldset><legend>Photos</legend>" +
        label(
          p.id ? "Replace photos (optional)" : "Upload photos",
          input(
            "photos",
            "",
            "file",
            'multiple accept="image/png,image/jpeg,image/webp" ' +
              (p.id ? "" : "required"),
          ),
        ) +
        '<small class="muted">Up to 3 PNG, JPEG or WebP images, 1 MB each.</small></fieldset>' +
        '<div class="actions">' +
        btn(p.id ? "Save changes" : "Publish listing", "primary") +
        link("/dashboard", "Cancel") +
        "</div>",
      "stack editor-form",
      true,
    ) +
    '</div><script src="/live.js" defer></script>'
  );
}
function authPage(ctx, register, submitted) {
  return (
    '<section class="auth-layout"><div class="auth-content"><h1>' +
    (register ? "Create an account" : "Sign in") +
    "</h1>" +
    form(
      ctx,
      register ? "/register" : "/login",
      (register
        ? label(
            "Name",
            input(
              "name",
              submitted ? value(submitted, "name").slice(0, 80) : "",
              "text",
              'required maxlength="80" autocomplete="name"',
            ),
          )
        : "") +
        label(
          "Email",
          input(
            "email",
            submitted ? value(submitted, "email").slice(0, 254) : "",
            "email",
            'required autocomplete="email"',
          ),
        ) +
        label(
          "Password",
          input(
            "password",
            "",
            "password",
            'required autocomplete="' +
              (register ? "new-password" : "current-password") +
              '" ' +
              (register ? 'minlength="8"' : ""),
          ),
        ) +
        (register
          ? label(
              "Confirm password",
              input(
                "confirm",
                "",
                "password",
                'required minlength="8" autocomplete="new-password"',
              ),
            )
          : "") +
        btn(register ? "Create account" : "Sign in", "primary"),
      "stack",
    ) +
    (register
      ? link("/login", "Already have an account? Sign in")
      : link("/register", "Create an account")) +
    '</div><div class="auth-photo" aria-hidden="true"></div></section>'
  );
}
function profile(ctx) {
  const u = ctx.user;
  return (
    '<div class="editor-page profile-page"><h1>My profile</h1>' +
    form(
      ctx,
      "/profile",
      label("Name", input("name", u.name, "text", 'required maxlength="80"')) +
        label("Email", input("email", u.email, "email", "required")) +
        label(
          "Phone (optional)",
          input("phone", u.phone, "tel", 'maxlength="25"'),
        ) +
        btn("Save profile", "primary"),
      "stack panel",
    ) +
    "</div>"
  );
}
function orderControls(ctx, o) {
  const seller = o.seller === ctx.user.id;
  const action = (id, label) =>
    form(
      ctx,
      "/order-status/" + o.id,
      hidden("decision", id) +
        btn(label, id === "cancel" ? "danger" : "primary"),
      "inline",
    );
  if (o.status === "Pending")
    return (
      (seller ? action("confirm", "Confirm order") : "") +
      action("cancel", "Cancel order")
    );
  if (o.status === "Confirmed")
    return seller
      ? action("complete", "Mark completed") + action("cancel", "Cancel order")
      : "";
  return "";
}
function dashboard(ctx) {
  const id = ctx.user.id;
  const yours = db.listings.filter((p) => p.seller === id),
    offers = db.offers.filter((o) => o.buyer === id || o.seller === id),
    orders = db.orders.filter((o) => o.buyer === id || o.seller === id),
    bids = db.listings.filter((p) => p.bids.some((b) => b.user === id));
  const listings = rows(yours, (p) =>
    row(
      p.title,
      "<p>" +
        E(p.status) +
        (p.type === "auction"
          ? " · " + auctionState(p) + " · " + date(p.end)
          : "") +
        " · " +
        money(top(p)) +
        "</p>" +
        link("/listing/" + p.id, "View") +
        (p.status === "Active"
          ? link("/edit/" + p.id, "Edit") +
            form(ctx, "/remove/" + p.id, btn("Remove", "danger"), "inline")
          : ""),
    ),
  );
  const offerRows = rows(offers, (o) => {
    const seller = o.seller === id,
      pending = o.status === "Pending",
      counter = o.status === "Countered";
    let controls = "";
    if ((seller && pending) || (!seller && counter))
      controls =
        form(
          ctx,
          "/respond/" + o.id,
          btn("Accept", "primary") + hidden("decision", "accept"),
          "inline",
        ) +
        form(
          ctx,
          "/respond/" + o.id,
          btn("Reject") + hidden("decision", "reject"),
          "inline",
        );
    if (seller && pending)
      controls += form(
        ctx,
        "/respond/" + o.id,
        hidden("decision", "counter") +
          label(
            "Counter amount (NPR)",
            input("amount", "", "number", 'min="1" required'),
          ) +
          btn("Counter"),
        "stack",
      );
    if (!seller && o.status === "Accepted" && active(listing(o.listing)))
      controls += link(
        "/purchase/" + o.listing + "?offer=" + o.id,
        "Review purchase",
        "primary",
      );
    return row(
      listing(o.listing)?.title || "Listing",
      "<p>" +
        E(seller ? "Received" : "Sent") +
        " · " +
        money(o.amount) +
        " · " +
        E(o.status) +
        " · " +
        date(o.updated) +
        "</p>" +
        (o.message ? "<p>" + E(o.message) + "</p>" : "") +
        controls,
    );
  });
  const orderRows = rows(orders, (o) =>
    row(
      o.title,
      "<p>" +
        E(o.reference) +
        " · " +
        money(o.amount) +
        " · " +
        E(o.status) +
        " · " +
        date(o.created) +
        "</p>" +
        orderControls(ctx, o) +
        form(
          ctx,
          "/order-thread/" + o.id,
          btn("Message " + (o.buyer === id ? "seller" : "buyer")),
          "inline",
        ),
    ),
  );
  const bidRows = rows(bids, (p) =>
    row(
      p.title,
      "<p>" +
        auctionState(p) +
        " · " +
        money(top(p)) +
        " · Ends " +
        date(p.end) +
        "</p>" +
        link("/listing/" + p.id, "View auction"),
    ),
  );
  const saved = rows((ctx.user.saved || []).map(listing).filter(active), (p) =>
    row(
      p.title,
      link("/listing/" + p.id, "View listing") +
        form(ctx, "/save/" + p.id, btn("Remove from saved"), "inline"),
    ),
  );
  return (
    '<div class="heading page-heading"><h1>My dashboard</h1>' +
    link("/new", "Create listing", "primary") +
    "</div>" +
    sectionLinks(
      [
        ["my-listings", "Listings"],
        ["my-orders", "Orders"],
        ["my-offers", "Offers"],
        ["my-bids", "Bids"],
        ["saved", "Saved listings"],
      ],
      "Dashboard sections",
    ) +
    '<div class="dashboard">' +
    workspacePanel("my-listings", "My listings & auctions", listings) +
    workspacePanel("my-orders", "Orders", orderRows) +
    workspacePanel("my-offers", "Offers", offerRows) +
    workspacePanel("my-bids", "My bids", bidRows) +
    workspacePanel("saved", "Saved listings", saved) +
    "</div>"
  );
}
function messages(ctx, selected) {
  const threads = db.threads.filter(
    (t) => t.buyer === ctx.user.id || t.seller === ctx.user.id,
  );
  let body = '<p class="empty">Choose a conversation.</p>';
  if (selected) {
    const t = threads.find((x) => x.id === selected);
    need(t, "Conversation not found.", 404);
    body =
      '<div class="conversation-header"><h2>' +
      E(listing(t.listing)?.title || "Listing") +
      "</h2></div>" +
      (t.order
        ? "<p>Order " +
          E(db.orders.find((o) => o.id === t.order)?.reference) +
          "</p>"
        : "") +
      '<div class="message-history">' +
      rows(
        t.messages,
        (m) =>
          '<div class="bubble' +
          (m.from === ctx.user.id ? " mine" : "") +
          '"><b>' +
          E(user(m.from)?.name) +
          "</b><small>" +
          date(m.sent) +
          "</small><p>" +
          E(m.text) +
          "</p></div>",
        "No messages yet.",
      ) +
      "</div>" +
      form(
        ctx,
        "/message/" + t.id,
        label("Message", area("text", "", 'required maxlength="2000"')) +
          btn("Send message", "primary"),
        "stack composer",
      );
  }
  const inbox = rows(
    threads,
    (t) => {
      const name =
        user(t.buyer === ctx.user.id ? t.seller : t.buyer)?.name || "Member";
      return (
        '<a class="thread-link" href="/messages/' +
        E(t.id) +
        '"' +
        (selected === t.id ? ' aria-current="page"' : "") +
        "><strong>" +
        E(name) +
        "</strong><span>" +
        E(listing(t.listing)?.title || "Listing") +
        "</span></a>"
      );
    },
    "Start a conversation from a listing or order.",
  );
  return (
    '<h1 class="page-heading">Messages</h1><div class="inbox"><aside class="inbox-list" aria-label="Conversations"><h2>Conversations</h2>' +
    inbox +
    '</aside><section class="conversation" aria-label="Selected conversation">' +
    body +
    "</section></div>"
  );
}
function administration(ctx) {
  const reports = rows(db.reports, (r) =>
    row(
      listing(r.listing)?.title || "Listing",
      "<p>" +
        E(r.reason) +
        '</p><p class="muted">' +
        E(r.status) +
        " · " +
        date(r.created) +
        "</p>" +
        link("/listing/" + r.listing, "Open reported listing") +
        (r.status === "Pending"
          ? form(
              ctx,
              "/review/" + r.id,
              label(
                "Decision note",
                input("note", "", "text", 'maxlength="500" required'),
              ) +
                '<div class="actions"><button name="decision" value="remove" class="danger">Remove listing</button><button name="decision" value="dismiss">Dismiss report</button></div>',
              "stack",
            )
          : "<p>" + E(r.note) + "</p>"),
    ),
  );
  const auditLog = rows(db.audit.slice(-20).reverse(), (a) =>
    row(
      a.action,
      "<p>" + E(user(a.actor)?.name) + " · " + date(a.time) + "</p>",
    ),
  );
  const users = rows(db.users, (u) =>
    row(
      u.name,
      "<p>" +
        E(u.email) +
        " · " +
        (u.suspended ? "Suspended" : "Active") +
        "</p>" +
        (!admin(u)
          ? form(
              ctx,
              "/suspend/" + u.id,
              btn(u.suspended ? "Restore" : "Suspend"),
              "inline",
            )
          : ""),
    ),
  );
  const categories =
    form(
      ctx,
      "/category",
      label(
        "New category",
        input("name", "", "text", 'required maxlength="45"'),
      ) + btn("Add category", "primary"),
      "stack",
    ) +
    rows(db.categories, (c) =>
      row(
        c.name,
        form(
          ctx,
          "/category/" + c.id,
          label(
            "Name",
            input("name", c.name, "text", 'required maxlength="45"'),
          ) +
            label(
              "Status",
              select(
                "status",
                [
                  ["active", "Active"],
                  ["inactive", "Deactivated"],
                ],
                c.active ? "active" : "inactive",
              ),
            ) +
            btn("Save"),
          "stack",
        ),
      ),
    );
  return (
    '<h1 class="page-heading">Administration</h1>' +
    sectionLinks(
      [
        ["reports", "Reports"],
        ["users", "Users"],
        ["categories", "Categories"],
        ["audit", "Audit log"],
      ],
      "Administration sections",
    ) +
    '<div class="dashboard">' +
    workspacePanel("reports", "Listing reports", reports) +
    workspacePanel("users", "Users", users) +
    workspacePanel("categories", "Categories", categories) +
    workspacePanel("audit", "Audit log", auditLog) +
    "</div>"
  );
}
function purchasePage(ctx, p, offerId) {
  need(
    active(p) && p.type === "fixed" && p.seller !== ctx.user.id,
    "This listing is not available for purchase.",
    409,
  );
  const offer = offerId
    ? db.offers.find(
        (o) =>
          o.id === offerId &&
          o.listing === p.id &&
          o.buyer === ctx.user.id &&
          o.status === "Accepted",
      )
    : null;
  need(!offerId || offer, "Offer is not available.", 409);
  return (
    '<div class="checkout">' +
    link("/listing/" + p.id, "← Back to listing", "back-link") +
    '<h1>Confirm purchase request</h1><div class="panel">' +
    '<div class="checkout-item">' +
    art(p) +
    "<div><h2>" +
    E(p.title) +
    '</h2><p class="muted">' +
    E(p.location) +
    " · " +
    E(p.condition) +
    "</p></div></div>" +
    '<dl class="checkout-total"><dt>Purchase price</dt><dd>' +
    money(offer?.amount ?? p.price) +
    "</dd></dl>" +
    '<p class="muted">The seller can follow up through Messages. No payment is collected.</p><div class="actions">' +
    form(
      ctx,
      "/purchase/" + p.id,
      hidden("offer", offer?.id || "") +
        hidden("quotedAmount", offer?.amount ?? p.price) +
        btn("Request purchase", "primary"),
      "inline",
    ) +
    link("/listing/" + p.id, "Cancel") +
    "</div></div></div>"
  );
}
const sessionAge = 7 * 86400000;
const guests = new Map();
const attempts = new Map();
const windowMs = 15 * 60000;
function checkRate(key, limit) {
  const time = now();
  for (const [id, entry] of attempts)
    if (entry.expires <= time) attempts.delete(id);
  const entry = attempts.get(key) || { count: 0, expires: time + windowMs };
  need(
    entry.count < limit && (attempts.has(key) || attempts.size < 10000),
    "Too many requests. Try again in 15 minutes.",
    429,
  );
  entry.count++;
  attempts.set(key, entry);
}
function sessionFor(req, res, allowGuest) {
  const cookies = req.headers.cookie || "";
  let sid = /(?:^|;\s*)chautari_sid=([a-f0-9]{64})(?:;|$)/.exec(cookies)?.[1];
  if (sid && db.sessions[sid]?.expires > now())
    return {
      sid,
      session: db.sessions[sid],
      user: user(db.sessions[sid].user),
    };
  const guest = guests.get(sid);
  if (guest?.expires > now()) return { sid, session: guest };
  return allowGuest ? renew(res) : {};
}
function renew(res, id, old) {
  if (old) {
    delete db.sessions[old];
    guests.delete(old);
  }
  for (const [k, v] of Object.entries(db.sessions))
    if (v.expires <= now()) delete db.sessions[k];
  const sid = token(),
    session = {
      user: id,
      csrf: token(),
      expires: now() + (id ? sessionAge : 3600000),
    };
  if (id) db.sessions[sid] = session;
  else {
    for (const [key, guest] of guests)
      if (guest.expires <= now()) guests.delete(key);
    if (guests.size >= 4096) guests.delete(guests.keys().next().value);
    guests.set(sid, session);
  }
  res.setHeader(
    "Set-Cookie",
    "chautari_sid=" +
      sid +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      (id ? 604800 : 3600) +
      (production || process.env.CHAUTARI_SECURE_COOKIE === "1"
        ? "; Secure"
        : ""),
  );
  return { sid, session, user: user(id) };
}
function redirect(res, url, message = "") {
  res.writeHead(303, {
    Location:
      url +
      (message
        ? (url.includes("?") ? "&" : "?") +
          "notice=" +
          encodeURIComponent(message)
        : ""),
  });
  res.end();
}
function send(res, status, body, type = "text/html; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}
function member(ctx) {
  need(
    ctx.user && !ctx.user.suspended,
    "Sign in with an active account to continue.",
    401,
  );
  return ctx.user;
}
function normal(ctx) {
  const u = member(ctx);
  need(!admin(u), "Use a buyer or seller account.", 403);
  return u;
}
function privileged(ctx) {
  const u = member(ctx);
  need(admin(u), "Administrator access required.", 403);
  return u;
}
function parseTime(value) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return NaN;
  const wallTime = Date.parse(value + "Z");
  if (
    !Number.isFinite(wallTime) ||
    new Date(wallTime).toISOString().slice(0, 16) !== value
  )
    return NaN;
  return wallTime - 345 * 60000;
}
const audit = (actor, action) =>
  db.audit.push({ actor: actor.id, action, time: now() });
const see = (u, p) => {
  need(p && p.seller === u.id, "Listing not found.", 404);
  return p;
};
const thread = (p, buyer, seller, order = null) => {
  let t = db.threads.find(
    (t) =>
      t.listing === p.id &&
      t.buyer === buyer &&
      t.seller === seller &&
      t.order === order,
  );
  if (!t) {
    t = { id: uid(), listing: p.id, buyer, seller, order, messages: [] };
    db.threads.push(t);
  }
  return t;
};
async function readForm(req) {
  const chunks = [];
  let count = 0;
  for await (const chunk of req) {
    count += chunk.length;
    need(count <= 3400000, "Upload exceeds the request size limit.", 413);
    chunks.push(chunk);
  }
  try {
    return await new Request("http://localhost/form", {
      method: "POST",
      headers: { "content-type": req.headers["content-type"] || "" },
      body: Buffer.concat(chunks),
    }).formData();
  } catch {
    fail("Could not read the submitted form.");
  }
}
async function photosFrom(f) {
  const files = f
    .getAll("photos")
    .filter((x) => typeof x !== "string" && x.size);
  need(files.length <= 3, "Upload up to three photos.");
  const images = [];
  for (const image of files) {
    need(image.size <= 1048576, "Each photo must be under 1 MB.");
    const b = Buffer.from(await image.arrayBuffer());
    const valid =
      (image.type === "image/png" &&
        b
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
      (image.type === "image/jpeg" &&
        b[0] === 255 &&
        b[1] === 216 &&
        b[2] === 255) ||
      (image.type === "image/webp" &&
        b.toString("ascii", 0, 4) === "RIFF" &&
        b.toString("ascii", 8, 12) === "WEBP");
    need(valid, "Choose a valid PNG, JPEG, or WebP image.");
    images.push("data:" + image.type + ";base64," + b.toString("base64"));
  }
  return images;
}
function post(ctx, res, page, id, f, images) {
  need(
    ctx.session?.csrf === value(f, "csrf"),
    "This form expired. Reload the page and try again.",
    403,
  );
  let p = listing(id),
    u = ctx.user;
  const complete = (url, msg) => {
    if (url === "/dashboard" && ["new", "edit", "remove"].includes(page))
      url = "/seller";
    if (
      url === "/dashboard" &&
      ["respond", "order-status"].includes(page) &&
      value(f, "panel") === "seller"
    )
      url = "/seller";
    const tab = {
      category: "Categories",
      suspend: "Users",
      respond: "Offers",
      offer: "Offers",
      save: "Saved",
      "order-status": "Orders",
    }[page];
    if (tab && ["/admin", "/dashboard", "/seller"].includes(url))
      url += "?tab=" + tab;
    persist();
    redirect(res, url, msg);
  };
  if (page === "register") {
    const name = required(f, "name", 80),
      email = value(f, "email").toLowerCase(),
      password = String(f.get("password") || "");
    need(emailOK(email), "Enter a valid email address.");
    need(
      password.length >= 8 && password.length <= 128,
      "Password must be 8–128 characters.",
    );
    need(password === f.get("confirm"), "Passwords do not match.");
    need(
      !db.users.some((x) => x.email === email),
      "This email is already registered.",
      409,
    );
    db.users.push({
      id: uid(),
      name,
      email,
      password: hash(password),
      phone: "",
      role: "member",
      suspended: false,
    });
    return complete("/login", "Account created. Sign in to continue.");
  }
  if (page === "login") {
    checkRate("login:" + value(f, "email").toLowerCase().slice(0, 254), 12);
    u = db.users.find((x) => x.email === value(f, "email").toLowerCase());
    const password = String(f.get("password") || "");
    need(
      u &&
        !u.suspended &&
        password.length <= 128 &&
        validPassword(password, u.password),
      "Invalid sign-in details.",
      401,
    );
    renew(res, u.id, ctx.sid);
    return complete("/", "Signed in.");
  }
  if (page === "logout") {
    renew(res, undefined, ctx.sid);
    return complete("/", "Signed out.");
  }
  u = member(ctx);
  if (page === "profile") {
    const name = required(f, "name", 80),
      email = value(f, "email").toLowerCase(),
      phone = value(f, "phone");
    need(emailOK(email), "Enter a valid email address.");
    need(
      !db.users.some((x) => x.email === email && x.id !== u.id),
      "This email is already in use.",
      409,
    );
    need(
      !phone || /^[+\d ()-]{4,25}$/.test(phone),
      "Enter a valid phone number.",
    );
    Object.assign(u, { name, email, phone });
    return complete("/profile", "Profile saved.");
  }
  if (page === "new" || page === "edit") {
    normal(ctx);
    const old = page === "edit" ? see(u, p) : null;
    need(
      !old || old.status === "Active",
      "Only active listings can be edited.",
      409,
    );
    const type = value(f, "type"),
      category = value(f, "category"),
      condition = value(f, "condition");
    need(
      ["fixed", "auction"].includes(type) && conditions.includes(condition),
      "Invalid listing type or condition.",
    );
    need(cat(category)?.active, "Pick an active category.");
    const update = {
      title: required(f, "title", 100),
      description: required(f, "description", 2000),
      category,
      condition,
      location: required(f, "location", 80),
      price: amount(f, "price"),
      type,
      acceptsOffers: type === "fixed" && f.has("accepts"),
      start: null,
      end: null,
      increment: 0,
    };
    if (type === "auction") {
      update.start = parseTime(value(f, "start"));
      update.end = parseTime(value(f, "end"));
      update.increment = amount(f, "increment");
      need(
        Number.isFinite(update.start) && update.end > update.start,
        "Enter an end time later than the auction start.",
      );
      need(update.end > now(), "The auction end must be in the future.");
    }
    need(
      !u.suspended && (!old || old.status === "Active"),
      "Account or listing is no longer active.",
      409,
    );
    if (old?.bids.length)
      need(
        ["price", "type", "start", "end", "increment"].every(
          (k) => old[k] === update[k],
        ),
        "Auction terms cannot change after a bid.",
      );
    if (images.length) update.images = images;
    need(
      update.images?.length ||
        old?.images?.length ||
        (old && Object.hasOwn(bundledPhotos, old.id)),
      "Add at least one photo.",
    );
    if (old) Object.assign(old, update);
    else
      db.listings.push({
        id: uid(),
        seller: u.id,
        status: "Active",
        created: now(),
        bids: [],
        ...update,
      });
    return complete("/dashboard", "Listing saved.");
  }
  if (page === "remove") {
    normal(ctx);
    see(u, p);
    need(p.status === "Active", "Listing is not active.", 409);
    p.status = "Removed";
    return complete("/dashboard", "Listing removed.");
  }
  if (page === "save") {
    normal(ctx);
    need(
      active(p) && p.seller !== u.id,
      "Listing is not available to save.",
      409,
    );
    const saved = new Set(u.saved || []);
    const removed = saved.delete(id);
    if (!removed) saved.add(id);
    u.saved = [...saved];
    return complete(
      "/dashboard",
      removed ? "Listing removed from saved." : "Listing saved.",
    );
  }
  if (page === "claim-auction") {
    normal(ctx);
    need(
      active(p) && p.type === "auction" && auctionState(p) === "Closed",
      "This auction is not available to claim.",
      409,
    );
    const winner = p.bids.at(-1);
    need(
      winner?.user === u.id,
      "Only the winning bidder can claim this auction.",
      403,
    );
    need(!p.auctionClaimed, "This auction has already been claimed.", 409);
    p.status = "Reserved";
    p.auctionClaimed = true;
    const order = {
      id: uid(),
      reference: "ORD-" + uid().slice(0, 8).toUpperCase(),
      listing: id,
      buyer: u.id,
      seller: p.seller,
      title: p.title,
      amount: winner.amount,
      status: "Pending",
      created: now(),
      source: "Auction",
    };
    db.orders.push(order);
    return complete(
      "/dashboard",
      "Winning bid claimed. Order " + order.reference,
    );
  }
  if (page === "order-status") {
    normal(ctx);
    const o = db.orders.find(
      (o) => o.id === id && [o.seller, o.buyer].includes(u.id),
    );
    need(o, "Order not found.", 404);
    const action = value(f, "decision"),
      seller = o.seller === u.id;
    const linked = listing(o.listing);
    if (action === "confirm" && seller && o.status === "Pending")
      o.status = "Confirmed";
    else if (action === "complete" && seller && o.status === "Confirmed") {
      o.status = "Completed";
      if (linked?.status === "Reserved") linked.status = "Sold";
    } else if (
      action === "cancel" &&
      (o.status === "Pending" || (seller && o.status === "Confirmed"))
    ) {
      o.status = "Cancelled";
      if (linked?.status === "Reserved")
        linked.status = linked.type === "fixed" ? "Active" : "Closed";
    } else fail("That order status change is not available.", 409);
    o.updated = now();
    return complete("/dashboard", "Order " + o.status.toLowerCase() + ".");
  }
  if (
    page === "purchase" ||
    page === "bid" ||
    page === "offer" ||
    page === "report" ||
    page === "thread"
  ) {
    normal(ctx);
    need(active(p), "Listing is unavailable.", 409);
    need(
      p.seller !== u.id,
      "You cannot perform this action on your own listing.",
      403,
    );
    if (page === "purchase") {
      need(p.type === "fixed", "Use bidding for an auction.");
      const offerId = value(f, "offer"),
        o = offerId
          ? db.offers.find(
              (o) =>
                o.id === offerId &&
                o.listing === id &&
                o.buyer === u.id &&
                o.status === "Accepted",
            )
          : null;
      need(!offerId || o, "This offer is no longer available.", 409);
      need(
        Number(value(f, "quotedAmount")) === (o?.amount ?? p.price),
        "The price changed. Review the purchase again.",
        409,
      );
      const order = {
        id: uid(),
        reference: "ORD-" + uid().slice(0, 8).toUpperCase(),
        listing: id,
        buyer: u.id,
        seller: p.seller,
        title: p.title,
        amount: o?.amount ?? p.price,
        status: "Pending",
        created: now(),
      };
      db.orders.push(order);
      p.status = "Reserved";
      if (o) {
        o.status = "Ordered";
        o.updated = now();
      }
      return complete(
        "/dashboard",
        "Purchase requested. Order " + order.reference,
      );
    }
    if (page === "bid") {
      need(
        p.type === "auction" && auctionState(p) === "Open",
        "This auction is not open.",
        409,
      );
      const bid = amount(f, "amount");
      need(bid >= minimum(p), "The minimum bid is " + money(minimum(p)) + ".");
      p.bids.push({ user: u.id, amount: bid, time: now() });
      return complete("/listing/" + id, "Bid placed.");
    }
    if (page === "offer") {
      need(
        p.type === "fixed" && p.acceptsOffers,
        "This listing does not accept offers.",
        409,
      );
      need(
        !db.offers.some(
          (o) =>
            o.listing === id &&
            o.buyer === u.id &&
            ["Pending", "Countered", "Accepted"].includes(o.status),
        ),
        "You already have an open or accepted offer on this listing.",
        409,
      );
      const message = value(f, "message");
      need(message.length <= 500, "Offer message is too long.");
      db.offers.push({
        id: uid(),
        listing: id,
        buyer: u.id,
        seller: p.seller,
        amount: amount(f, "amount"),
        message,
        status: "Pending",
        created: now(),
        updated: now(),
      });
      return complete("/dashboard", "Offer sent.");
    }
    if (page === "report") {
      const reason = required(f, "reason", 500);
      need(
        !db.reports.some(
          (r) =>
            r.listing === id && r.reporter === u.id && r.status === "Pending",
        ),
        "You already submitted a pending report.",
      );
      db.reports.push({
        id: uid(),
        listing: id,
        reporter: u.id,
        reason,
        status: "Pending",
        created: now(),
      });
      return complete("/listing/" + id, "Report submitted for review.");
    }
    return complete("/messages/" + thread(p, u.id, p.seller).id, "");
  }
  if (page === "respond") {
    normal(ctx);
    const o = db.offers.find((x) => x.id === id);
    need(
      o &&
        ((o.seller === u.id && o.status === "Pending") ||
          (o.buyer === u.id && o.status === "Countered")),
      "Offer cannot be changed.",
      403,
    );
    need(active(listing(o.listing)), "Listing is unavailable.", 409);
    const action = value(f, "decision");
    need(
      ["accept", "reject", "counter"].includes(action) &&
        !(action === "counter" && o.seller !== u.id),
      "Invalid decision.",
    );
    if (action === "counter") o.amount = amount(f, "amount");
    o.status = { accept: "Accepted", reject: "Rejected", counter: "Countered" }[
      action
    ];
    o.updated = now();
    return complete(
      "/dashboard",
      o.status === "Accepted"
        ? "Offer accepted. The buyer can review and place the order."
        : "Offer " + o.status.toLowerCase() + ".",
    );
  }
  if (page === "order-thread") {
    normal(ctx);
    const o = db.orders.find(
      (o) => o.id === id && [o.buyer, o.seller].includes(u.id),
    );
    need(o, "Order not found.", 404);
    return complete(
      "/messages/" + thread(listing(o.listing), o.buyer, o.seller, o.id).id,
      "",
    );
  }
  if (page === "message") {
    normal(ctx);
    const t = db.threads.find(
      (t) => t.id === id && [t.buyer, t.seller].includes(u.id),
    );
    need(t, "Conversation not found.", 404);
    t.messages.push({
      from: u.id,
      text: required(f, "text", 2000),
      sent: now(),
    });
    return complete("/messages/" + id, "Message sent.");
  }
  privileged(ctx);
  if (page === "category") {
    const name = required(f, "name", 45);
    need(
      !db.categories.some(
        (c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase(),
      ),
      "Category already exists.",
      409,
    );
    if (id) {
      const c = cat(id);
      need(c, "Category not found.", 404);
      c.name = name;
      c.active = value(f, "status") === "active";
      audit(u, "Updated category " + name);
    } else {
      db.categories.push({ id: uid(), name, active: true });
      audit(u, "Created category " + name);
    }
    return complete("/admin", "Category saved.");
  }
  if (page === "suspend") {
    const target = user(id);
    need(target && !admin(target), "Member account not found.", 404);
    target.suspended = !target.suspended;
    if (target.suspended)
      for (const [k, s] of Object.entries(db.sessions))
        if (s.user === target.id) delete db.sessions[k];
    audit(u, (target.suspended ? "Suspended " : "Restored ") + target.email);
    return complete("/admin", "Account updated.");
  }
  if (page === "review") {
    const r = db.reports.find((r) => r.id === id);
    need(r?.status === "Pending", "Report is no longer pending.", 409);
    const decision = value(f, "decision");
    need(["remove", "dismiss"].includes(decision), "Choose a report decision.");
    r.note = required(f, "note", 500);
    r.status = decision === "remove" ? "Listing removed" : "Dismissed";
    r.reviewer = u.id;
    r.reviewed = now();
    if (decision === "remove") listing(r.listing).status = "Removed";
    audit(u, r.status + " on report " + r.id);
    return complete("/admin", "Report reviewed.");
  }
  fail("Page not found.", 404);
}
const live = readFileSync(new URL("./live.js", import.meta.url));
const server = http.createServer(
  { requestTimeout: 30000, headersTimeout: 10000 },
  async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "same-origin");
    if (production)
      res.setHeader("Strict-Transport-Security", "max-age=31536000");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    );
    let ctx, page, submitted;
    try {
      const url = new URL(req.url, "http://localhost");
      const [, route, id] = url.pathname.split("/");
      page = route;
      if (req.method === "GET" && url.pathname === "/healthz")
        return send(res, 200, '{"status":"ok"}', "application/json");
      if (req.method === "GET" && page === "images" && assets.has(id)) {
        try {
          return send(
            res,
            200,
            readFileSync(new URL("./images/" + id, import.meta.url)),
            id.endsWith(".png") ? "image/png" : "image/webp",
          );
        } catch (err) {
          if (err.code === "ENOENT")
            return send(
              res,
              404,
              "Photo not available.",
              "text/plain; charset=utf-8",
            );
          throw err;
        }
      }
      if (req.method === "GET" && heroFonts.has(url.pathname))
        return send(res, 200, heroFonts.get(url.pathname), "font/woff");
      if (req.method === "GET" && ["app.js", "app.css"].includes(page))
        return send(
          res,
          200,
          readFileSync(new URL("./" + page, import.meta.url)),
          page === "app.js" ? "text/javascript" : "text/css",
        );
      if (req.method === "GET" && page === "style.css")
        return send(res, 200, css, "text/css; charset=utf-8");
      if (req.method === "GET" && page === "live.js")
        return send(res, 200, live, "text/javascript; charset=utf-8");
      if (req.method === "GET" && page === "auction-data") {
        const p = listing(id);
        need(active(p) && p.type === "auction", "Auction not found.", 404);
        return send(
          res,
          200,
          JSON.stringify({
            price: money(top(p)),
            count: p.bids.length,
            state: auctionState(p),
            minimum: minimum(p),
          }),
          "application/json",
        );
      }
      if (req.method === "POST") {
        if (origin && req.headers.origin)
          need(
            req.headers.origin === origin,
            "Request origin is invalid.",
            403,
          );
        const peer = req.socket.remoteAddress;
        const forwarded =
          process.env.CHAUTARI_TRUST_PROXY === "1" &&
          ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer)
            ? String(req.headers["x-forwarded-for"] || "").trim()
            : null;
        const address = forwarded && forwarded.length <= 45 ? forwarded : peer;
        checkRate("post:" + address, 180);
        if (page === "login" || page === "register")
          checkRate("auth:" + address, 40);
        submitted = await readForm(req);
        ctx = sessionFor(req, res, false);
        need(
          ctx.session?.csrf === value(submitted, "csrf"),
          "This form expired. Reload the page and try again.",
          403,
        );
        const photos = ["new", "edit"].includes(page)
          ? await photosFrom(submitted)
          : [];
        ctx = sessionFor(req, res, false);
        return post(ctx, res, page, id, submitted, photos);
      }
      ctx = sessionFor(
        req,
        res,
        req.method === "GET" && (page === "login" || page === "register"),
      );
      need(req.method === "GET", "Method not allowed.", 405);
      let body;
      const p = id ? listing(id) : null;
      if (
        (page === "" && !url.searchParams.size) ||
        (page === "" &&
          [...url.searchParams.keys()].every((key) => key === "notice"))
      )
        body = homePage(ctx);
      else if (page === "" || page === "browse") {
        page = "browse";
        body = browse(ctx, url.searchParams);
      } else if (page === "login" || page === "register")
        body = authPage(ctx, page === "register");
      else if (page === "listing") {
        need(p, "Listing not found.", 404);
        body = listingPage(ctx, p);
      } else {
        if (!ctx.user || ctx.user.suspended)
          return redirect(res, "/login", "Sign in to continue.");
        if (page === "profile") body = profile(ctx);
        else if (["dashboard", "buyer", "seller"].includes(page)) {
          if (admin(ctx.user)) return redirect(res, "/admin");
          body = dashboard(ctx);
        } else if (page === "messages") body = messages(ctx, id);
        else if (page === "new") {
          normal(ctx);
          body = editPage(ctx);
        } else if (page === "edit") {
          normal(ctx);
          body = editPage(ctx, see(ctx.user, p));
        } else if (page === "purchase") {
          normal(ctx);
          body = purchasePage(ctx, p, url.searchParams.get("offer"));
        } else if (page === "admin") {
          privileged(ctx);
          body = administration(ctx);
        } else fail("Page not found.", 404);
      }
      return send(
        res,
        200,
        shell(
          ctx,
          {
            "": "Home",
            browse: "Marketplace",
            login: "Sign in",
            register: "Join Chautari",
            new: "Create listing",
            edit: "Edit listing",
            purchase: "Purchase request",
            messages: "Messages",
            buyer: "Buyer panel",
            seller: "Seller panel",
            dashboard: "Dashboard",
            profile: "Profile",
            admin: "Administration",
          }[page] ||
            p?.title ||
            "Marketplace",
          body,
          url.searchParams.get("notice"),
          page,
        ),
      );
    } catch (e) {
      if (!e.status) console.error(e);
      const message = e.status
        ? e.message
        : "Something went wrong. Please try again.";
      if (res.headersSent) return res.end();
      if (!ctx)
        return send(res, e.status || 500, message, "text/plain; charset=utf-8");
      if (
        submitted &&
        ctx.session &&
        (page === "login" || page === "register") &&
        [400, 401, 409].includes(e.status)
      ) {
        const register = page === "register";
        return send(
          res,
          e.status,
          shell(
            ctx,
            register ? "Join Chautari" : "Sign in",
            '<p class="notice error-notice" role="alert">' +
              E(message) +
              "</p>" +
              authPage(ctx, register, submitted),
            "",
            page,
          ),
        );
      }
      return send(
        res,
        e.status || 500,
        shell(
          ctx,
          "Request could not be completed",
          '<h1>Request could not be completed</h1><p class="notice" role="alert">' +
            E(message) +
            "</p><p>" +
            link("/", "Return to marketplace") +
            "</p>",
        ),
      );
    }
  },
);
server.listen(PORT, HOST, () =>
  console.log(
    "Chautari running at http://" + HOST + ":" + server.address().port,
  ),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => storage.close()));
