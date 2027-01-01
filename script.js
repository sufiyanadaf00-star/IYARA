
"use strict";

/* ========================================
   IYARA LUXE — STOREFRONT & AUTHENTICATION
======================================== */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const main = $("#main-content");
const params = new URLSearchParams(location.search);
const config = window.IYARA_CONFIG || {};

const backendConfigured = Boolean(
    config.supabaseUrl && config.supabasePublishableKey
);

let db = null;
let authUser = null;
let owner = false;
let authReady = false;
let catalogueError = "";
let newsletterEnabled = false;
let myAlerts = [];
let accountMode = "signin";
let recovering = false;

const categories = [
    "Earrings",
    "Pendant Necklaces",
    "Pendant Sets",
    "Bracelets",
    "Watches"
];

const slug = name => name.toLowerCase().replace(/\s+/g, "-");

const oldRoutes = {
    necklaces: "pendant-necklaces",
    rings: "pendant-sets",
    anklets: "watches"
};

const requestedPage = params.get("page") || "home";
const page = oldRoutes[requestedPage] || requestedPage;

const DEFAULT_ANNOUNCEMENT = "✦ Discover Timeless Elegance ✦";
const DEFAULT_OFFER = "Discover your everyday favourites.";

const sitePath = new URL(location.href);
sitePath.search = "";
sitePath.hash = "";

function redirectUrl(to = "account") {
    const url = new URL(sitePath);
    url.searchParams.set("page", to);
    return url.href;
}

const signInLink = () =>
    "?page=account&return=" +
    encodeURIComponent(location.search || "?page=home");

/* GENERAL UTILITIES */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

const e = escapeHTML;

function money(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });
}

function safeImage(value) {
    if (!value) return "";

    if (/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(value)) {
        return value;
    }

    try {
        const url = new URL(value, location.href);

        if (["http:", "https:"].includes(url.protocol)) {
            return url.href;
        }

        if (url.protocol === "file:" && location.protocol === "file:") {
            return url.href;
        }
    } catch {}

    return "";
}

let toastTimer;

function toast(message) {
    const node = $("#toast");

    if (!node) return;

    node.textContent = message;
    node.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        node.classList.remove("show");
    }, 3500);
}

function read(key, fallback) {
    try {
        return JSON.parse(
            localStorage.getItem("iyara-v3-" + key)
        ) ?? fallback;
    } catch {
        return fallback;
    }
}

function save(key, value) {
    try {
        localStorage.setItem(
            "iyara-v3-" + key,
            JSON.stringify(value)
        );
        return true;
    } catch {
        toast("Browser storage is unavailable.");
        return false;
    }
}

function getSession(key) {
    try {
        return sessionStorage.getItem(key);
    } catch {
        return null;
    }
}

function setSession(key, value) {
    try {
        if (value === null) {
            sessionStorage.removeItem(key);
        } else {
            sessionStorage.setItem(key, value);
        }

        return true;
    } catch {
        return false;
    }
}

/* SUPABASE CONNECTION */

async function connectClient() {
    if (!backendConfigured) return;

    if (!window.supabase) {
        await new Promise((resolve, reject) => {
            const tag = document.createElement("script");

            tag.src =
                "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

            tag.async = true;

            const timer = setTimeout(() => {
                tag.remove();
                reject(new Error("Backend connection timed out."));
            }, 12000);

            tag.onload = () => {
                clearTimeout(timer);
                resolve();
            };

            tag.onerror = () => {
                clearTimeout(timer);
                reject(new Error("Unable to load connection library."));
            };

            document.head.append(tag);
        });
    }

    db = window.supabase.createClient(
        config.supabaseUrl,
        config.supabasePublishableKey
    );
}

async function loadAccount() {
    owner = false;
    authUser = null;
    myAlerts = [];
    newsletterEnabled = false;

    if (!db) return;

    const { data, error } = await db.auth.getUser();

    if (error || !data.user) return;

    authUser = data.user;

    const [role, preference, alerts] = await Promise.all([
        db.rpc("is_admin"),

        db.from("mail_preferences")
            .select("enabled")
            .eq("user_id", authUser.id)
            .maybeSingle(),

        db.from("restock_requests")
            .select("id,product_id,status")
            .eq("user_id", authUser.id)
            .in("status", ["waiting", "queued"])
    ]);

    owner = !role.error && role.data === true;

    newsletterEnabled =
        !preference.error && preference.data?.enabled === true;

    myAlerts = alerts.error ? [] : alerts.data || [];
}

function isOwner() {
    return authReady && Boolean(authUser) && owner;
}

function isEditing() {
    return isOwner() && getSession("iyara-live-edit") === "on";
}

function requireAccount() {
    if (!db || !authReady) {
        toast("Customer accounts are not connected yet.");
        return false;
    }

    if (!authUser) {
        location.href = signInLink();
        return false;
    }

    if (!authUser.email_confirmed_at) {
        toast("Please verify your email first.");
        return false;
    }

    return true;
}

function returnAfterLogin() {
    const next = params.get("return");

    if (
        next &&
        /^\?page=(product|shop|cart|wishlist|checkout|orders|track-order|earrings|pendant-necklaces|pendant-sets|bracelets|watches)(?:&|$)/.test(next)
    ) {
        location.href = location.pathname + next;
    } else {
        location.href = owner ? "?page=admin" : "?page=account";
    }
}

async function signOut() {
    if (!db) return;

    const { error } = await db.auth.signOut();

    if (error) {
        toast(error.message);
        return;
    }

    owner = false;
    authUser = null;

    setSession("iyara-live-edit", null);

    location.href = "index.html";
}

/* STORE PHOTOGRAPHS AND LOCAL PREVIEW */

const defaultPhotos = {
    hero: "images/hero.webp",
    earrings: "",
    "pendant-necklaces": "",
    "pendant-sets": "",
    bracelets: "",
    watches: "",
    collection: "",
    gift: "",
    offer: ""
};

let sitePhotos = backendConfigured ? {} : read("site-photos", {});
let banners = backendConfigured ? {} : read("banners", {});

if (!sitePhotos || typeof sitePhotos !== "object") sitePhotos = {};
if (!banners || typeof banners !== "object") banners = {};

if (!sitePhotos["pendant-necklaces"] && sitePhotos.necklaces) {
    sitePhotos["pendant-necklaces"] = sitePhotos.necklaces;
}

const defaultProducts = categories.flatMap((category, index) =>
    [1, 2, 3, 4].map(number => ({
        id: slug(category) + "-" + number,
        name: category + " " + String(number).padStart(2, "0"),
        category,
        price: [999, 1299, 1499, 1799][number - 1] + index * 100,
        stock: 10,
        image: "",
        description: "Product details to be added.",
        active: true
    }))
);

let products = backendConfigured
    ? []
    : read("catalogue", defaultProducts);

let cart = read("cart", []);
let wishlist = read("wishlist", []);

if (!Array.isArray(products)) products = [];
if (!Array.isArray(cart)) cart = [];
if (!Array.isArray(wishlist)) wishlist = [];

products = products.filter(p => p && p.id);

const activeProducts = () => products.filter(p =>
    p.active !== false && categories.includes(p.category)
);

const findProduct = id =>
    activeProducts().find(p => p.id === id);

function stockLimit(product) {
    return Math.max(
        0,
        Math.min(99, Number(product?.stock) || 0)
    );
}

cart = cart.filter(item =>
    item &&
    Number.isInteger(item.qty) &&
    item.qty > 0 &&
    item.qty <= 99
);

async function loadCatalogue() {
    if (!db) return;

    const [catalogue, settings] = await Promise.all([
        db.from("products")
            .select("id,name,category,price,stock,image,description,active,created_at,published_at")
            .order("created_at"),

        db.from("store_settings")
            .select("id,value")
    ]);

    if (catalogue.error || settings.error) {
        throw new Error("Unable to load the store. Please refresh.");
    }

    products = catalogue.data || [];

    sitePhotos =
        settings.data.find(row => row.id === "photos")?.value || {};

    banners =
        settings.data.find(row => row.id === "banners")?.value || {};

    cart = cart
        .filter(item => findProduct(item.id))
        .map(item => ({
            ...item,
            qty: Math.min(item.qty, stockLimit(findProduct(item.id)))
        }))
        .filter(item => item.qty > 0);

    wishlist = wishlist.filter(id => findProduct(id));

    save("cart", cart);
    save("wishlist", wishlist);
}

async function saveStoreSetting(id, value) {
    if (!isOwner() || !db) return false;

    const { error } = await db.from("store_settings")
        .upsert({ id, value });

    if (error) {
        toast(error.message);
        return false;
    }

    return true;
}

/* SVG ICONS */

const icons = {
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',

    chevron: '<path d="m6 9 6 6 6-6"/>',

    search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',

    heart: '<path d="M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6Z"/>',

    user: '<circle cx="12" cy="7" r="4"/><path d="M3 21v-2c0-7 18-7 18 0v2Z"/>',

    bag: '<path d="M5 7h14l2 15H3Z"/><path d="M9 9V5a3 3 0 0 1 6 0v4"/>',

    truck: '<path d="M2 5h13v12H2zM15 9h4l3 4v4h-7"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',

    shield: '<path d="m12 2 9 4v6c0 5-6 9-9 10-3-1-9-5-9-10V6Z"/><path d="m8 12 3 3 5-6"/>',

    gift: '<rect x="3" y="8" width="18" height="14" rx="1"/><path d="M2 8h20M12 8v14M12 8C0 8 4-3 12 8c8-11 12 0 0 0"/>',

    return: '<path d="M4 9a9 9 0 1 1 1 11M4 2v7h7"/>',

    diamond: '<path d="m2 9 5-6h10l5 6-10 13Z M2 9h20M7 3l5 19 5-19"/>',

    sparkle: '<path d="M12 1c0 7 4 11 11 11-7 0-11 4-11 11 0-7-4-11-11-11C8 12 12 8 12 1Z"/>',

    mail: '<rect x="2" y="4" width="20" height="16" rx="1"/><path d="m2 4 10 9L22 4"/>'
};

function icon(name) {
    return `<svg class="icon" width="25" height="25"
        viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="1.5"
        stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true">${icons[name] || ""}</svg>`;
}

function renderIcons() {
    $$("[data-icon]").forEach(element => {
        element.innerHTML = icon(element.dataset.icon);
    });
}

/* WEBSITE PHOTOGRAPHS */

function fillPhoto(element, source, label) {
    const url = safeImage(source);

    const placeholder = () => {
        const span = document.createElement("span");
        span.textContent = label;
        element.replaceChildren(span);
    };

    if (!url) {
        placeholder();
        return;
    }

    const img = document.createElement("img");

    img.alt = label;
    img.loading = element.dataset.photo === "hero" ? "eager" : "lazy";
    img.onerror = placeholder;
    img.src = url;

    element.replaceChildren(img);
}

function renderPhotos() {
    $$("[data-photo]").forEach(element => {
        const key = element.dataset.photo;

        fillPhoto(
            element,
            sitePhotos[key] || defaultPhotos[key],
            key.replace(/-/g, " ") + " photograph"
        );
    });

    $$("[data-product-photo]").forEach(element => {
        const product = products.find(
            p => p.id === element.dataset.productPhoto
        );

        if (product) {
            fillPhoto(element, product.image, product.name);
        }
    });
}

function renderBanners() {
    if ($("#announcement-text")) {
        $("#announcement-text").textContent =
            banners.announcement || DEFAULT_ANNOUNCEMENT;
    }

    if ($("#offer-text")) {
        $("#offer-text").textContent =
            banners.offer || DEFAULT_OFFER;
    }
}

function productPhoto(product) {
    return `<div class="photo-slot"
        data-product-photo="${e(product.id)}">
        <span>Product photograph</span>
        </div>`;
}

/* PRODUCT CARDS */

function purchaseButton(product) {
    const soldOut = stockLimit(product) === 0;

    const requested = myAlerts.some(
        a => a.product_id === product.id
    );

    return `<button class="button"
        data-action="${soldOut ? "notify-restock" : "add-cart"}"
        data-id="${e(product.id)}"
        ${!db || catalogueError || (soldOut && requested) ? "disabled" : ""}>
        ${soldOut
            ? requested ? "Alert requested" : "Notify Me"
            : "Add to Bag"}
        </button>`;
}

function productCard(product) {
    const selected = wishlist.includes(product.id);
    const url = "?page=product&id=" + encodeURIComponent(product.id);

    return `
        <article class="product-card">

            <a href="${url}">
                ${productPhoto(product)}
            </a>

            <button class="wish-button ${selected ? "selected" : ""}"
                data-action="wishlist"
                data-id="${e(product.id)}"
                aria-label="Toggle wishlist"
                aria-pressed="${selected}">
                ${icon("heart")}
            </button>

            <div class="product-info">

                <p class="product-category">${e(product.category)}</p>

                <h3 data-edit="name" data-id="${e(product.id)}">
                    <a href="${url}">${e(product.name)}</a>
                </h3>

                <p class="price"
                    data-edit="price"
                    data-id="${e(product.id)}">
                    ${(product.price == null ? "Price pending" : money(product.price))}
                </p>

                ${purchaseButton(product)}

            </div>

        </article>`;
}

function renderGrid(selector, items) {
    const grid = $(selector);

    if (!grid) return;

    grid.innerHTML = items.length
        ? items.map(productCard).join("")
        : `<div class="empty-state">
            <h2>No products found</h2>
            <a href="?page=shop" class="button">Browse Collection</a>
           </div>`;

    renderPhotos();
}

function pageHeader(title, subtitle = "") {
    return `
        <section class="page-banner">
            <h1>${e(title)}</h1>
            <p>${e(subtitle)}</p>
        </section>

        <div class="breadcrumb">
            <a href="index.html">Home</a>
            &nbsp; › &nbsp; ${e(title)}
        </div>`;
}

function renderEmpty(message) {
    main.innerHTML = pageHeader(message) +
        `<div class="empty-state">
            <a href="index.html" class="button">Return Home</a>
        </div>`;
}

/* HOMEPAGE */

function renderHome() {
    main.replaceChildren(
        $("#home-template").content.cloneNode(true)
    );

    $("#categories").innerHTML = categories.map(category => `
        <a class="category" href="?page=${slug(category)}">
            <div class="photo-slot" data-photo="${slug(category)}">
                <span>${e(category)} photograph</span>
            </div>
            <span>${e(category)} →</span>
        </a>`).join("");

    const items = activeProducts();

    renderGrid(
        "#new-arrivals",
        items.filter(p => !backendConfigured || p.published_at)
            .slice(-4).reverse()
    );

    renderGrid("#featured", items.slice(0, 4));
}

/* SHOP PAGE */

function renderShop(category = "") {
    const items = activeProducts().filter(p =>
        !category || p.category === category
    );

    main.innerHTML = `
        ${pageHeader(category || "All Jewellery", "Discover your everyday luxury.")}

        <section class="page-section catalogue-layout">

            <aside class="sidebar">
                <h3>Categories</h3>

                <a href="?page=shop" class="${!category ? "active" : ""}">
                    All Jewellery
                </a>

                ${categories.map(item => `
                    <a href="?page=${slug(item)}"
                       class="${item === category ? "active" : ""}">
                       ${e(item)}
                    </a>
                `).join("")}
            </aside>

            <div>

                <div class="catalogue-toolbar">
                    <span>${items.length} Products</span>

                    <select id="sort-products">
                        <option value="default">Featured</option>
                        <option value="low">Price: Low to High</option>
                        <option value="high">Price: High to Low</option>
                        <option value="new">Newest</option>
                    </select>
                </div>

                <div class="product-grid" id="catalogue-grid"></div>

            </div>

        </section>`;

    renderGrid("#catalogue-grid", items);

    $("#sort-products").onchange = event => {
        const sorted = [...items];

        if (event.target.value === "low") {
            sorted.sort((a, b) => a.price - b.price);
        }

        if (event.target.value === "high") {
            sorted.sort((a, b) => b.price - a.price);
        }

        if (event.target.value === "new") sorted.reverse();

        renderGrid("#catalogue-grid", sorted);
    };
}

/* INDIVIDUAL PRODUCT PAGE */

function renderProduct() {
    const p = findProduct(params.get("id"));

    if (!p) {
        renderEmpty("Product unavailable");
        return;
    }

    main.innerHTML = `
        ${pageHeader(p.category)}

        <section class="page-section product-detail">

            ${productPhoto(p)}

            <div>
                <p class="eyebrow">IYARA LUXE COLLECTION</p>

                <h2 data-edit="name" data-id="${e(p.id)}">
                    ${e(p.name)}
                </h2>

                <p class="price" data-edit="price" data-id="${e(p.id)}">
                    ${money(p.price)}
                </p>

                <p>${e(p.description)}</p>

                <p class="muted">
                    ${stockLimit(p) ? "Available in the collection" : "Out of stock"}
                </p>

                <div class="detail-actions">

                    ${purchaseButton(p)}

                    <button class="button outline"
                            data-action="wishlist"
                            data-id="${e(p.id)}">
                        ${wishlist.includes(p.id)
                            ? "Remove from Wishlist"
                            : "Add to Wishlist"}
                    </button>

                </div>
            </div>

        </section>

        <section class="products-section">
            <h2 class="section-title">You May Also Like</h2>
            <div id="related-products" class="product-grid"></div>
        </section>`;

    renderGrid(
        "#related-products",
        activeProducts().filter(item =>
            item.category === p.category && item.id !== p.id
        ).slice(0, 4)
    );
}

/* CART */

function updateCartCount() {
    $("#cart-count").textContent =
        cart.reduce((total, item) => total + item.qty, 0);
}

function addCart(id) {
    const p = findProduct(id);

    if (!p || !db || catalogueError) {
        toast("Online shopping is not connected yet.");
        return;
    }

    const existing = cart.find(item => item.id === id);

    if ((existing?.qty || 0) >= stockLimit(p)) {
        toast("No more stock available.");
        return;
    }

    const next = existing
        ? cart.map(item => item.id === id
            ? { ...item, qty: item.qty + 1 }
            : item)
        : [...cart, { id, qty: 1 }];

    if (save("cart", next)) {
        cart = next;
        updateCartCount();
        recordCommerceEvent("cart_add", id);
        toast("Added to your bag ♡");
    }
}

function changeQuantity(id, amount) {
    const product = findProduct(id);

    if (!product) return;

    const next = cart.map(item =>
        item.id === id
            ? { ...item, qty: Math.min(stockLimit(product), item.qty + amount) }
            : item
    ).filter(item => item.qty > 0);

    if (save("cart", next)) {
        cart = next;
        renderCurrentPage();
    }
}

function subtotal() {
    return cart.reduce((total, item) => {
        const product = findProduct(item.id);

        return total + (product ? Number(product.price) * item.qty : 0);
    }, 0);
}

function renderCart() {
    const items = cart.filter(item => findProduct(item.id));

    main.innerHTML = pageHeader("Shopping Bag") +
        `<section class="page-section">
        ${items.length ? `
            <div class="cart-layout">

                <div class="panel">
                    <h2>Your Items</h2>

                    ${items.map(item => {
                        const p = findProduct(item.id);

                        return `
                            <div class="cart-row">
                                ${productPhoto(p)}

                                <div>
                                    <a href="?page=product&id=${encodeURIComponent(p.id)}">
                                        <h3>${e(p.name)}</h3>
                                    </a>

                                    <p>${money(p.price)}</p>

                                    <div class="quantity">
                                        <button data-action="minus" data-id="${e(p.id)}">−</button>
                                        <span>${item.qty}</span>
                                        <button data-action="plus" data-id="${e(p.id)}">+</button>
                                    </div>
                                </div>

                                <div>
                                    <p>${money(p.price * item.qty)}</p>
                                    <button class="text-button"
                                        data-action="remove-cart"
                                        data-id="${e(p.id)}">Remove</button>
                                </div>
                            </div>`;
                    }).join("")}
                </div>

                <div class="panel cart-summary">
                    <h2>Order Summary</h2>

                    <div class="summary-row">
                        <span>Subtotal</span>
                        <strong>${money(subtotal())}</strong>
                    </div>

                    <p>Shipping calculated at checkout.</p>

                    <a href="?page=checkout" class="button full">
                        Proceed to Checkout
                    </a>
                </div>

            </div>
        ` : `
            <div class="empty-state">
                <h2>Your bag is empty</h2>
                <a href="?page=shop" class="button">Explore Collection</a>
            </div>
        `}
        </section>`;
}

/* WISHLIST AND SEARCH */

function toggleWishlist(id) {
    if (!findProduct(id)) return;

    const exists = wishlist.includes(id);

    const next = exists
        ? wishlist.filter(item => item !== id)
        : [...wishlist, id];

    if (save("wishlist", next)) {
        wishlist = next;

        if (page === "wishlist" || page === "product") {
            renderCurrentPage();
        } else {
            $$('[data-action="wishlist"]').forEach(button => {
                if (button.dataset.id !== id) return;
                button.classList.toggle("selected", !exists);
                button.setAttribute("aria-pressed", !exists);
            });
        }

        toast(exists ? "Removed from wishlist" : "Added to wishlist ♡");
    }
}

function renderWishlist() {
    main.innerHTML = pageHeader("My Wishlist") +
        `<section class="page-section">
            <div id="wishlist-grid" class="product-grid"></div>
        </section>`;

    renderGrid(
        "#wishlist-grid",
        activeProducts().filter(p => wishlist.includes(p.id))
    );
}

function renderSearch() {
    main.innerHTML = pageHeader("Search") +
        `<section class="page-section">
            <form id="search-form" class="panel form-panel"
                  style="margin-bottom:25px">
                <label>Search jewellery
                    <input type="search" id="search-input"
                           placeholder="Search earrings, pendants, watches...">
                </label>
            </form>

            <div id="search-results" class="product-grid"></div>
        </section>`;

    function search() {
        const query = $("#search-input").value.trim().toLowerCase();

        renderGrid("#search-results", activeProducts().filter(p =>
            `${p.name} ${p.category} ${p.description}`
                .toLowerCase().includes(query)
        ));
    }

    $("#search-input").oninput = search;

    $("#search-form").onsubmit = event => {
        event.preventDefault();
        search();
    };

    search();
}

/* EMAIL NOTIFICATIONS */

async function setNewsletter(enabled) {
    if (!requireAccount()) return false;

    const { error } = await db.rpc("set_newsletter", {
        p_enabled: enabled
    });

    if (error) {
        toast(error.message);
        return false;
    }

    newsletterEnabled = enabled;

    toast(enabled
        ? "Subscribed to new-arrival emails."
        : "Unsubscribed from new-arrival emails.");

    return true;
}

async function notifyRestock(id) {
    if (!requireAccount()) return;

    const { error } = await db.rpc("request_restock", {
        p_product_id: id
    });

    if (error) {
        toast(error.message);
        return;
    }

    await loadAccount();
    renderCurrentPage();

    toast("We'll email you when this product is back in stock.");
}

async function cancelAlert(id) {
    if (!requireAccount()) return;

    const { error } = await db.rpc("cancel_restock", {
        p_request_id: id
    });

    if (error) {
        toast(error.message);
        return;
    }

    await loadAccount();
    renderCurrentPage();
    toast("Stock alert cancelled.");
}

/* CUSTOMER AND ADMIN ACCOUNTS */

function renderAccount() {
    if (!db) {
        main.innerHTML = pageHeader("My Account") +
            `<section class="page-section">
                <div class="panel account-panel">
                    <h2>Accounts are coming soon</h2>
                    <p>The secure account system is not configured yet.</p>
                </div>
            </section>`;
        return;
    }

    if (authUser && !recovering && page !== "reset-password") {
        main.innerHTML = pageHeader(isOwner() ? "Owner Account" : "My Account") +
            `<section class="page-section">

                <div class="panel account-panel form-panel">
                    <h2>Welcome back</h2>
                    <p>${e(authUser.email)}</p>

                    ${isOwner() ? `
                        <a class="button" href="?page=admin">
                            Open Owner Dashboard
                        </a>` : ""}

                    <a class="button outline" href="?page=orders">
                        My orders and invoices
                    </a>

                    <h3>Email preferences</h3>

                    <label class="newsletter-choice">
                        <input type="checkbox" id="account-newsletter"
                            ${newsletterEnabled ? "checked" : ""}>
                        Email me when new jewellery arrives
                    </label>

                    <h3>My stock alerts</h3>

                    ${myAlerts.length
                        ? myAlerts.map(a => `
                            <div class="alert-row">
                                <a href="?page=product&id=${encodeURIComponent(a.product_id)}">
                                    ${e(findProduct(a.product_id)?.name || "Product alert")}
                                </a>
                                <button class="button outline"
                                    data-action="cancel-alert"
                                    data-id="${e(a.id)}">Cancel</button>
                            </div>`).join("")
                        : '<p class="muted">No pending alerts.</p>'}

                    <button class="button outline" id="account-signout">
                        Sign out
                    </button>
                </div>

            </section>`;

        $("#account-signout").onclick = signOut;

        $("#account-newsletter").onchange = async event => {
            const input = event.target;
            input.disabled = true;

            if (!(await setNewsletter(input.checked))) {
                input.checked = newsletterEnabled;
            }

            input.disabled = false;
        };

        return;
    }

    const reset = page === "reset-password" || recovering;
    const signup = accountMode === "signup" && !reset;
    const forgot = accountMode === "forgot" && !reset;

    if (reset && !authUser) {
        renderEmpty("Password reset link is invalid or expired");
        return;
    }

    main.innerHTML = pageHeader("My Account") +
        `<section class="page-section">

            <div class="panel account-panel form-panel">

                <h2>${reset ? "New password"
                    : signup ? "Create account"
                    : forgot ? "Reset your password"
                    : "Sign in"}</h2>

                <form id="login-form" class="form-panel">

                    ${reset ? "" : `
                        <label>Email address
                            <input type="email" id="login-name"
                                autocomplete="email" required>
                        </label>`}

                    ${forgot ? "" : `
                        <label>Password
                            <input type="password" id="login-password"
                                minlength="${signup || reset ? 8 : 1}"
                                autocomplete="${signup || reset
                                    ? "new-password"
                                    : "current-password"}"
                                required>
                        </label>`}

                    <button class="button full" type="submit">
                        ${reset ? "Update password"
                            : signup ? "Create account"
                            : forgot ? "Send reset link"
                            : "Sign in"}
                    </button>
                </form>

                <p id="login-message" class="form-message" role="status"></p>

                ${reset ? "" : signup || forgot
                    ? `<button id="signin-button" class="text-button">
                        Already registered? Sign in
                       </button>`
                    : `<button id="signup-button" class="text-button">
                        New here? Create an account
                       </button>
                       <button id="forgot-button" class="text-button">
                        Forgot password?
                       </button>`}

                <p class="form-note">Email verification is required.</p>

            </div>

        </section>`;

    $("#signin-button")?.addEventListener("click", () => {
        accountMode = "signin";
        renderAccount();
    });

    $("#signup-button")?.addEventListener("click", () => {
        accountMode = "signup";
        renderAccount();
    });

    $("#forgot-button")?.addEventListener("click", () => {
        accountMode = "forgot";
        renderAccount();
    });

    $("#login-form").onsubmit = async event => {
        event.preventDefault();

        const button = event.currentTarget.querySelector("button");
        const output = $("#login-message");

        const email = $("#login-name")?.value.trim();
        const password = $("#login-password")?.value;

        button.disabled = true;

        if ($("#login-password")) $("#login-password").value = "";

        try {
            if (reset) {
                const { error } = await db.auth.updateUser({ password });

                if (error) throw error;

                recovering = false;
                location.href = "?page=account";
                return;
            }

            if (forgot) {
                const { error } = await db.auth.resetPasswordForEmail(
                    email,
                    { redirectTo: redirectUrl("reset-password") }
                );

                if (error) throw error;

                output.textContent =
                    "If an account exists, a reset link will be sent.";

                return;
            }

            if (signup) {
                const { error } = await db.auth.signUp({
                    email,
                    password,
                    options: {
                        emailRedirectTo: redirectUrl()
                    }
                });

                if (error) throw error;

                output.textContent =
                    "Check your inbox and verify your email.";

                return;
            }

            const { error } = await db.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            await loadAccount();
            returnAfterLogin();

        } catch (error) {
            output.textContent = error.message;
        } finally {
            button.disabled = false;
        }
    };
}

/* UNSUBSCRIBE PAGE */

function renderUnsubscribe() {
    const token = params.get("token");

    main.innerHTML = pageHeader("Email Preferences") +
        `<section class="page-section">
            <div class="panel account-panel form-panel">
                <p>Stop receiving new-arrival emails.</p>
                <button id="unsubscribe-button" class="button"
                    ${!token || !db ? "disabled" : ""}>
                    Unsubscribe
                </button>
                <p id="unsubscribe-status" role="status"></p>
            </div>
        </section>`;

    $("#unsubscribe-button").onclick = async event => {
        event.target.disabled = true;

        try {
            const url = new URL(
                config.supabaseUrl.replace(/\/$/, "") +
                "/functions/v1/iyara-mail"
            );

            url.searchParams.set("unsubscribe", token);

            const result = await fetch(url, { method: "POST" });

            if (!result.ok) throw new Error("Unable to unsubscribe.");

            $("#unsubscribe-status").textContent =
                "You have been unsubscribed.";

        } catch (error) {
            $("#unsubscribe-status").textContent = error.message;
            event.target.disabled = false;
        }
    };
}

/* ADMIN PRODUCT AND PHOTO MANAGEMENT */

async function compressImage(file) {
    if (!isOwner()) throw new Error("Admin access required.");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Choose a JPG, PNG or WebP image.");
    }

    const url = URL.createObjectURL(file);

    try {
        const img = new Image();

        img.src = url;

        await img.decode();

        const scale = Math.min(
            1, 1000 / Math.max(img.width, img.height)
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext("2d");

        ctx.fillStyle = "#FFF8F0";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise((resolve, reject) => {
            canvas.toBlob(
                b => b ? resolve(b) : reject(new Error("Image conversion failed.")),
                "image/jpeg",
                0.82
            );
        });

        const path = crypto.randomUUID() + ".jpg";

        const { error } = await db.storage
            .from("iyara-photos")
            .upload(path, blob, {
                contentType: "image/jpeg",
                upsert: false
            });

        if (error) throw error;

        return db.storage.from("iyara-photos")
            .getPublicUrl(path).data.publicUrl;

    } finally {
        URL.revokeObjectURL(url);
    }
}

async function saveProduct(product) {
    if (!isOwner()) throw new Error("Admin access required.");

    const fields = {
        name: product.name,
        category: product.category,
        price: Number(product.price),
        image: product.image || "",
        description: product.description || "",
        active: product.active !== false
    };

    const result = products.some(p => p.id === product.id)
        ? await db.from("products").update(fields).eq("id", product.id)
        : await db.from("products").insert({
            id: product.id,
            ...fields
        });

    if (result.error) throw result.error;

    await loadCatalogue();
}

function renderCatalogueAdmin() {
    if (!isOwner()) {
        renderAccount();
        return;
    }

    main.innerHTML = pageHeader("Owner Dashboard", "Manage your collection.") +
        `<section class="page-section">

            <div class="admin-heading">
                <h2>Product Management</h2>
                <button id="admin-signout" class="button outline">Sign out</button>
            </div>

            <p class="admin-notice">
                Add products as drafts. Record purchase quantities and costs
                under Inventory before publishing.
            </p>

            <div class="admin-layout">

                <form id="product-form" class="panel form-panel">

                    <h2 id="product-form-title">Add Product</h2>

                    <input type="hidden" name="id">

                    <label>Product name
                        <input name="name" required maxlength="150">
                    </label>

                    <label>Category
                        <select name="category">
                            ${categories.map(c => `<option>${e(c)}</option>`).join("")}
                        </select>
                    </label>

                    <label>Selling price (₹)
                        <input type="number" name="price" min="1" step="0.01" required>
                    </label>

                    <label>Product photograph
                        <input type="file" name="photo"
                            accept="image/jpeg,image/png,image/webp">
                    </label>

                    <label>Existing image path or URL
                        <input name="image" placeholder="images/product.webp">
                    </label>

                    <label>Description
                        <textarea name="description"></textarea>
                    </label>

                    <button type="submit" class="button">Save Product</button>
                    <button type="button" id="cancel-edit" class="text-button">
                        Cancel Edit
                    </button>

                    <p class="form-message"></p>

                </form>

                <div class="panel">

                    <h2>Manage Products</h2>

                    ${products.map(p => `
                        <div class="admin-product">

                            ${productPhoto(p)}

                            <div>
                                <h3>${e(p.name)}</h3>
                                <p>${e(p.category)} · ${money(p.price)}</p>
                                <p>Available: ${e(p.stock)} · ${p.active ? "Visible" : "Hidden"}</p>

                                <div class="admin-product-actions">

                                    <button class="button outline"
                                        data-action="admin-edit"
                                        data-id="${e(p.id)}">Edit</button>

                                    <button class="button outline"
                                        data-action="admin-toggle"
                                        data-id="${e(p.id)}">
                                        ${p.active ? "Hide" : "Publish"}
                                    </button>

                                </div>
                            </div>

                        </div>`).join("")}

                </div>

            </div>

            <div class="admin-settings">

                <form id="photo-form" class="panel form-panel">

                    <h2>Website Photographs</h2>

                    <label>Section
                        <select name="key">
                            ${Object.keys(defaultPhotos).map(key =>
                                `<option value="${e(key)}">${e(key)}</option>`
                            ).join("")}
                        </select>
                    </label>

                    <label>Upload image
                        <input name="photo" type="file"
                            accept="image/jpeg,image/png,image/webp">
                    </label>

                    <label>Or image URL
                        <input name="image">
                    </label>

                    <button class="button" type="submit">Save Photograph</button>
                    <button id="reset-photo" type="button" class="text-button">
                        Restore Original Photo
                    </button>
                    <p class="form-message"></p>

                </form>

                <form id="banner-form" class="panel form-panel">

                    <h2>Banners & Offers</h2>

                    <label>Announcement
                        <input name="announcement"
                            value="${e(banners.announcement || DEFAULT_ANNOUNCEMENT)}"
                            maxlength="100" required>
                    </label>

                    <label>Homepage offer
                        <input name="offer"
                            value="${e(banners.offer || DEFAULT_OFFER)}"
                            maxlength="100" required>
                    </label>

                    <button class="button" type="submit">Save Banner</button>

                    <p class="form-message"></p>

                </form>

            </div>

            <div class="panel admin-orders">
                <h2>Email Notifications</h2>
                <p id="mail-stats">Loading statistics...</p>
            </div>

        </section>`;

    $("#admin-signout").onclick = signOut;

    bindForm("#product-form", async (f, form) => {
        const old = products.find(p => p.id === f.id);

        let image = f.image.trim();

        if (form.elements.photo.files[0]) {
            image = await compressImage(form.elements.photo.files[0]);
        }

        if (image && !safeImage(image)) {
            throw new Error("Invalid photograph URL.");
        }

        await saveProduct({
            id: old?.id || "product-" + crypto.randomUUID(),
            name: f.name.trim(),
            category: f.category,
            price: Number(f.price),
            image,
            description: f.description,
            active: old ? old.active : false
        });

    }, () => {
        renderCurrentPage();
        toast("Product saved.");
    });

    $("#cancel-edit").onclick = () => {
        $("#product-form").reset();
        $("#product-form").elements.id.value = "";
        $("#product-form-title").textContent = "Add Product";
    };

    bindForm("#photo-form", async (f, form) => {
        const image = form.elements.photo.files[0]
            ? await compressImage(form.elements.photo.files[0])
            : f.image.trim();

        if (!safeImage(image)) throw new Error("Choose a valid image.");

        const next = { ...sitePhotos, [f.key]: image };

        if (await saveStoreSetting("photos", next)) {
            sitePhotos = next;
        } else {
            throw new Error("Unable to save photograph.");
        }
    });

    $("#reset-photo").onclick = async () => {
        const key = $("#photo-form").elements.key.value;
        const next = { ...sitePhotos };

        delete next[key];

        if (await saveStoreSetting("photos", next)) {
            sitePhotos = next;
            toast("Original photograph restored.");
        }
    };

    bindForm("#banner-form", async f => {
        const next = {
            announcement: f.announcement,
            offer: f.offer
        };

        if (await saveStoreSetting("banners", next)) {
            banners = next;
            renderBanners();
        } else {
            throw new Error("Unable to save banner.");
        }
    });

    db.rpc("admin_mail_stats").then(({ data, error }) => {
        const node = $("#mail-stats");

        if (node) {
            node.textContent = error
                ? "Statistics unavailable."
                : `${data.subscribers} subscribers · ${data.waiting} stock alerts · ${data.queued} queued · ${data.sent} sent · ${data.failed} failed`;
        }
    });
}

function editProduct(id) {
    if (!isOwner()) return;

    const p = products.find(item => item.id === id);
    const form = $("#product-form");

    if (!p || !form) return;

    ["id", "name", "category", "price", "image", "description"]
        .forEach(key => {
            form.elements[key].value = p[key] ?? "";
        });

    $("#product-form-title").textContent = "Edit Product";
    form.scrollIntoView({ behavior: "smooth" });
}

/* OWNER TOOLBAR */

function renderOwnerToolbar() {
    const toolbar = $("#owner-toolbar");

    if (!toolbar) return;

    const visible = isOwner() && page !== "admin";

    toolbar.hidden = !visible;

    document.body.classList.toggle(
        "editing",
        visible && isEditing()
    );

    if ($("#edit-mode")) {
        $("#edit-mode").textContent =
            isEditing() ? "Exit Edit Mode" : "Edit Mode";
    }
}

let pendingPhoto = null;

document.addEventListener("click", async event => {
    if (!isEditing() || page === "admin") return;

    const photo = event.target.closest("[data-photo], [data-product-photo]");

    if (photo) {
        event.preventDefault();
        event.stopImmediatePropagation();

        pendingPhoto = {
            key: photo.dataset.photo,
            productId: photo.dataset.productPhoto
        };

        $("#live-photo-input").value = "";
        $("#live-photo-input").click();

        return;
    }

    const editable = event.target.closest("[data-edit]");

    if (editable) {
        event.preventDefault();
        event.stopImmediatePropagation();

        const p = findProduct(editable.dataset.id);
        const key = editable.dataset.edit;

        if (!p || !["name", "price"].includes(key)) return;

        const value = prompt("Enter new " + key, p[key]);

        if (!value?.trim()) return;

        const next = key === "price" ? Number(value) : value.trim();

        if (key === "price" && (!Number.isFinite(next) || next < 1)) {
            toast("Enter a valid price.");
            return;
        }

        try {
            await saveProduct({ ...p, [key]: next });
            renderCurrentPage();
            toast("Product updated.");
        } catch (error) {
            toast(error.message);
        }

        return;
    }

    const banner = event.target.closest("[data-banner]");

    if (banner) {
        event.preventDefault();
        event.stopImmediatePropagation();

        const value = prompt("Enter new banner text", banner.textContent.trim());

        if (!value?.trim()) return;

        const next = {
            ...banners,
            [banner.dataset.banner]: value.trim().slice(0, 100)
        };

        if (await saveStoreSetting("banners", next)) {
            banners = next;
            renderBanners();
            toast("Banner updated.");
        }
    }
}, true);

/* OTHER WEBSITE PAGES */

function renderCheckoutPreview() {
    main.innerHTML = pageHeader("Checkout") +
        `<section class="page-section">
            <div class="panel account-panel">
                <h2>Online checkout is not available yet.</h2>
                <p>No payment has been collected.</p>
                <a href="?page=cart" class="button outline">Return to Bag</a>
            </div>
        </section>`;
}

function renderAbout() {
    main.innerHTML = pageHeader("About IYARA LUXE", "The Art of Elegance") +
        `<section class="page-section">
            <div class="panel">
                <h2>Our Story</h2>
                <p>IYARA LUXE celebrates timeless elegance,
                individuality and the beauty of everyday luxury.</p>
                <br>
                <p>Our vision is to bring thoughtfully curated jewellery
                to every woman, making ordinary moments feel special.</p>

                <div class="center">
                    <a href="?page=shop" class="button">Discover Our Collection</a>
                </div>
            </div>
        </section>`;
}

function renderJournal() {
    main.innerHTML = pageHeader("The Journal") +
        `<section class="page-section">
            <div class="admin-settings">
                <article class="panel">
                    <h2>Everyday Elegance</h2>
                    <p>Pair delicate pendant necklaces with minimal earrings.</p>
                </article>
                <article class="panel">
                    <h2>Jewellery Care</h2>
                    <p>Store jewellery separately in a dry pouch.
                    Follow the care instructions for each piece.</p>
                </article>
            </div>
        </section>`;
}

function renderContact() {
    main.innerHTML = pageHeader("Contact Us") +
        `<section class="page-section">
            <div class="panel account-panel">
                <h2>IYARA LUXE</h2>
                <p>Sankeshwar, Karnataka, India</p>
                <br>
                <a href="https://www.instagram.com/_iyara_luxe__09/"
                    target="_blank" rel="noopener noreferrer"
                    class="button">Message us on Instagram</a>
            </div>
        </section>`;
}

function renderPolicy(type) {
    const titles = {
        shipping: "Shipping Policy",
        returns: "Returns & Exchanges",
        privacy: "Privacy Policy",
        terms: "Terms & Conditions",
        faq: "Frequently Asked Questions"
    };

    main.innerHTML = pageHeader(titles[type]) +
        `<section class="page-section">
            <div class="panel">
                <h2>${e(titles[type])}</h2>
                <p>Our complete store policies will be published before launch.</p>
            </div>
        </section>`;
}

/* BUTTON EVENTS */

document.addEventListener("click", async event => {
    const button = event.target.closest("[data-action]");

    if (!button || button.disabled) return;

    const id = button.dataset.id;

    try {
        switch (button.dataset.action) {
            case "add-cart":
                addCart(id);
                break;

            case "notify-restock":
                button.disabled = true;
                try {
                    await notifyRestock(id);
                } finally {
                    if (button.isConnected) button.disabled = false;
                }
                break;

            case "cancel-alert":
                await cancelAlert(id);
                break;

            case "wishlist":
                toggleWishlist(id);
                break;

            case "plus":
                changeQuantity(id, 1);
                break;

            case "minus":
                changeQuantity(id, -1);
                break;

            case "remove-cart": {
                const next = cart.filter(item => item.id !== id);

                if (save("cart", next)) {
                    cart = next;
                    renderCurrentPage();
                }

                break;
            }

            case "admin-edit":
                editProduct(id);
                break;

            case "admin-toggle": {
                if (!isOwner()) return;

                const p = products.find(item => item.id === id);

                if (!p) return;

                button.disabled = true;

                try {
                    await saveProduct({ ...p, active: !p.active });
                    renderCurrentPage();
                    toast("Product visibility updated.");
                } finally {
                    if (button.isConnected) button.disabled = false;
                }

                break;
            }
        }

    } catch (error) {
        toast(error.message);
    }
});

$("#newsletter-form").onsubmit = async event => {
    event.preventDefault();

    if (!requireAccount()) return;

    const email = event.currentTarget.querySelector("input")
        .value.trim().toLowerCase();

    if (email !== authUser.email?.toLowerCase()) {
        toast("Use your verified account email.");
        return;
    }

    await setNewsletter(true);
};

$("#menu-button").onclick = () => {
    const open = $("#navigation").classList.toggle("open");
    $("#menu-button").setAttribute("aria-expanded", open);
};

$("#shop-button").onclick = () => {
    const open = $(".dropdown").classList.toggle("open");
    $("#shop-button").setAttribute("aria-expanded", open);
};

$("#edit-mode").onclick = () => {
    if (!isOwner()) return;

    setSession(
        "iyara-live-edit",
        isEditing() ? null : "on"
    );

    renderOwnerToolbar();
};

$("#live-photo-input").onchange = async event => {
    if (!isOwner() || !pendingPhoto) return;

    const target = pendingPhoto;
    const file = event.target.files[0];

    pendingPhoto = null;

    if (!file) return;

    try {
        const image = await compressImage(file);

        if (target.key) {
            const next = { ...sitePhotos, [target.key]: image };

            if (!(await saveStoreSetting("photos", next))) return;

            sitePhotos = next;

        } else {
            const p = products.find(item => item.id === target.productId);

            if (p) await saveProduct({ ...p, image });
        }

        renderPhotos();
        toast("Photograph updated.");

    } catch (error) {
        toast(error.message);
    }
};

/* PAGE ROUTING */

function renderCurrentPage() {
    const category = categories.find(c => slug(c) === page);

    if (category) {
        renderShop(category);
    } else {
        switch (page) {
            case "home": renderHome(); break;
            case "shop": renderShop(); break;
            case "product": renderProduct(); break;
            case "cart": renderCart(); break;
            case "wishlist": renderWishlist(); break;
            case "search": renderSearch(); break;
            case "account":
            case "reset-password": renderAccount(); break;
            case "unsubscribe": renderUnsubscribe(); break;
            case "admin": renderAdmin(); break;
            case "checkout": renderCheckout(); break;
            case "orders":
            case "track-order": renderTrackOrder(); break;
            case "about": renderAbout(); break;
            case "journal": renderJournal(); break;
            case "contact": renderContact(); break;
            case "shipping":
            case "returns":
            case "privacy":
            case "terms":
            case "faq": renderStorePolicy(page); break;
            default: renderEmpty("Page Not Found");
        }
    }

    if (!backendConfigured || catalogueError) {
        const notice = document.createElement("p");

        notice.className = "store-status";
        notice.textContent = catalogueError ||
            "Store preview — live shopping is not available yet.";

        main.prepend(notice);
    }

    renderIcons();
    renderPhotos();
    renderBanners();
    updateCartCount();
    renderOwnerToolbar();

    document.title = page === "home"
        ? "IYARA LUXE | The Art of Elegance"
        : (main.querySelector("h1")?.textContent || "Store") + " | IYARA LUXE";

    $$(".navigation a").forEach(link => {
        const target = new URL(link.href)
            .searchParams.get("page") || "home";

        link.classList.toggle("active", target === page);
    });
}

/* INITIALIZATION */

async function initialize() {
    $("#year").textContent = new Date().getFullYear();

    if (getSession("iyara-luxe-intro")) {
        $("#loader")?.remove();
    } else {
        setSession("iyara-luxe-intro", "seen");

        setTimeout(() => {
            $("#loader")?.classList.add("finished");
            setTimeout(() => $("#loader")?.remove(), 450);
        }, 1300);
    }

    // Ignore any old demonstration login.
    setSession("iyara-demo-admin", null);

    if (backendConfigured) {
        main.innerHTML = `
            <section class="page-section">
                <p>Loading IYARA LUXE...</p>
            </section>`;

        try {
            await connectClient();

            db.auth.onAuthStateChange(event => {
                if (event === "PASSWORD_RECOVERY") recovering = true;

                if (event === "SIGNED_OUT") {
                    owner = false;
                    authUser = null;
                    myAlerts = [];
                    newsletterEnabled = false;
                    setSession("iyara-live-edit", null);

                    if (authReady) {
                        setTimeout(async () => {
                            try {
                                await loadCatalogue();
                            } catch (error) {
                                catalogueError = error.message;
                                products = [];
                            }

                            renderCurrentPage();
                        }, 0);
                    }
                }
            });

            await db.auth.getSession();
            await loadAccount();
            await loadCatalogue();

        } catch (error) {
            catalogueError = error.message || "Unable to connect to the store.";
        }
    }

    authReady = true;

    renderCurrentPage();
    initializeCommerceAnalytics();
}

// commerce.js initializes the website after both files have loaded.
/* =========================================
   IYARA LUXE
   SHOW AND HIDE PASSWORD
========================================= */

(() => {

    const eye = `
        <svg viewBox="0 0 24 24"
             width="21" height="21"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>

            <circle cx="12" cy="12" r="3"/>

        </svg>
    `;

    const eyeOff = `
        <svg viewBox="0 0 24 24"
             width="21" height="21"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            <path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7"/>

            <path d="M9.4 5.4A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a15.5 15.5 0 0 1-3 3.7M6.3 6.4C3.6 8.3 2 12 2 12s3.5 7 10 7c1.5 0 2.9-.4 4.1-1"/>

        </svg>
    `;

    function addPasswordVisibility() {

        document.querySelectorAll(
            '#login-password, #login-form input[type="password"]'
        ).forEach(input => {

            if (
                input.closest(
                    ".password-visibility-wrap"
                )
            ) return;

            const wrap = document.createElement("span");

            wrap.className = "password-visibility-wrap";

            const toggle = document.createElement("span");

            toggle.className = "password-visibility-toggle";

            toggle.setAttribute("role", "button");

            toggle.tabIndex = 0;

            toggle.setAttribute(
                "aria-label",
                "Show password"
            );

            toggle.title = "Show password";

            toggle.innerHTML = eye;

            input.before(wrap);

            wrap.append(input, toggle);

            function changeVisibility(event) {

                event.preventDefault();

                event.stopPropagation();

                const show = input.type === "password";

                input.type = show ? "text" : "password";

                const label = show
                    ? "Hide password"
                    : "Show password";

                toggle.setAttribute("aria-label", label);

                toggle.title = label;

                toggle.innerHTML = show ? eyeOff : eye;

            }

            toggle.addEventListener(
                "click",
                changeVisibility
            );

            toggle.addEventListener("keydown", event => {

                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {

                    changeVisibility(event);

                }

            });

        });

    }

    addPasswordVisibility();

    const observer = new MutationObserver(
        addPasswordVisibility
    );

    observer.observe(
        document.getElementById("main-content") ||
        document.body,
        {
            childList: true,
            subtree: true
        }
    );

})();