"use strict";

/* =========================
   BASIC SETTINGS
========================= */

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const main = $("#main-content");
const params = new URLSearchParams(location.search);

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

const DEFAULT_ANNOUNCEMENT =
    "✦ Free Shipping on Orders Above ₹999 ✦";

const DEFAULT_OFFER =
    "Get 10% OFF on your first order";


/* =========================
   LOADING SCREEN
========================= */

try {

    const seen = sessionStorage.getItem("iyara-luxe-intro");

    if (seen ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) {

        $("#loader").remove();

    } else {

        sessionStorage.setItem("iyara-luxe-intro", "seen");

        setTimeout(() => {

            $("#loader")?.classList.add("finished");

            setTimeout(() => $("#loader")?.remove(), 450);

        }, 1300);

    }

} catch {

    setTimeout(() => $("#loader")?.remove(), 1700);

}

$("#year").textContent = new Date().getFullYear();


/* =========================
   WEBSITE ICONS
========================= */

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

    return `
        <svg class="icon"
             viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.5"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            ${icons[name] || ""}

        </svg>
    `;

}

function renderIcons() {

    $$("[data-icon]").forEach(element => {
        element.innerHTML = icon(element.dataset.icon);
    });

}


/* =========================
   NAVIGATION
========================= */

$("#menu-button").onclick = () => {

    const opened = $("#navigation").classList.toggle("open");

    $("#menu-button").setAttribute("aria-expanded", opened);

};

$("#shop-button").onclick = () => {

    const opened = $(".dropdown").classList.toggle("open");

    $("#shop-button").setAttribute("aria-expanded", opened);

};


/* =========================
   HELPER FUNCTIONS
========================= */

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

    return "₹" + Number(value).toLocaleString("en-IN", {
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

        if (url.protocol === "file:" &&
            location.protocol === "file:") {
            return url.href;
        }

    } catch {}

    return "";

}

let toastTimer;

function toast(message) {

    $("#toast").textContent = message;
    $("#toast").classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $("#toast").classList.remove("show");
    }, 3000);

}


/* =========================
   LOCAL STORAGE
========================= */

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

        toast("Browser storage is full or unavailable.");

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


/* =========================
   WEBSITE PHOTOS
========================= */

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

let sitePhotos = read("site-photos", {});
let banners = read("banners", {});

if (!sitePhotos || typeof sitePhotos !== "object") {
    sitePhotos = {};
}

if (!banners || typeof banners !== "object") {
    banners = {};
}

/* Preserve any previously uploaded necklace photo */

if (!sitePhotos["pendant-necklaces"] && sitePhotos.necklaces) {
    sitePhotos["pendant-necklaces"] = sitePhotos.necklaces;
}


/* =========================
   SAMPLE PRODUCT CATALOGUE
========================= */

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

let products = read("catalogue", defaultProducts);
let cart = read("cart", []);
let wishlist = read("wishlist", []);

if (!Array.isArray(products)) products = defaultProducts;
if (!Array.isArray(cart)) cart = [];
if (!Array.isArray(wishlist)) wishlist = [];

products = products.filter(product => product && product.id);


/* =========================
   UPDATE OLD CATEGORIES
========================= */

products = products.map(product => {

    if (product.category === "Necklaces") {

        return {
            ...product,
            category: "Pendant Necklaces"
        };

    }

    if (["Rings", "Anklets"].includes(product.category)) {

        return {
            ...product,
            active: false
        };

    }

    return product;

});


/* Add placeholders for the new categories */

["Pendant Sets", "Watches"].forEach(category => {

    if (!products.some(product => product.category === category)) {

        products.push(
            ...defaultProducts.filter(product =>
                product.category === category
            )
        );

    }

});

const activeProducts = () => products.filter(product =>

    product.active !== false &&
    categories.includes(product.category)

);

const findProduct = id => activeProducts().find(product => product.id === id);

cart = cart.filter(item =>

    item &&
    findProduct(item.id) &&
    Number.isInteger(item.qty) &&
    item.qty > 0 &&
    item.qty <= 99

);

wishlist = wishlist.filter(id => findProduct(id));


/* =========================
   PHOTO DISPLAY
========================= */

function fillPhoto(element, source, label) {

    element.replaceChildren();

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

    img.loading = element.dataset.photo === "hero"
        ? "eager"
        : "lazy";

    img.onerror = placeholder;

    img.src = url;

    element.append(img);

}

function renderPhotos() {

    $$("[data-photo]").forEach(element => {

        const key = element.dataset.photo;

        const label = key === "hero"
            ? "Campaign photograph"
            : key.replace(/-/g, " ") + " photograph";

        fillPhoto(
            element,
            sitePhotos[key] || defaultPhotos[key],
            label
        );

    });

    $$("[data-product-photo]").forEach(element => {

        const product = products.find(item =>
            item.id === element.dataset.productPhoto
        );

        if (product) {

            fillPhoto(element, product.image, product.name);

        }

    });

}

function renderBanners() {

    $("#announcement-text").textContent =
        banners.announcement || DEFAULT_ANNOUNCEMENT;

    if ($("#offer-text")) {

        $("#offer-text").textContent =
            banners.offer || DEFAULT_OFFER;

    }

}


/* =========================
   PRODUCT CARDS
========================= */

function productPhoto(product) {

    return `
        <div class="photo-slot"
             data-product-photo="${e(product.id)}">
            <span>Product photograph</span>
        </div>
    `;

}

function productCard(product) {

    const selected = wishlist.includes(product.id);
    const soldOut = Number(product.stock) === 0;

    const url =
        "?page=product&id=" + encodeURIComponent(product.id);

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

                <p class="product-category">
                    ${e(product.category)}
                </p>

                <h3 data-edit="name" data-id="${e(product.id)}">

                    <a href="${url}">
                        ${e(product.name)}
                    </a>

                </h3>

                <p class="price"
                   data-edit="price"
                   data-id="${e(product.id)}">

                    ${money(product.price)}

                </p>

                <button class="button"
                        data-action="add-cart"
                        data-id="${e(product.id)}"
                        ${soldOut ? "disabled" : ""}>

                    ${soldOut ? "Sold Out" : "Add to Bag"}

                </button>

            </div>

        </article>
    `;

}

function renderGrid(selector, items) {

    const grid = $(selector);

    if (!grid) return;

    grid.innerHTML = items.length

        ? items.map(productCard).join("")

        : `
            <div class="empty-state">

                <h2>No products found</h2>

                <a href="?page=shop" class="button">
                    Browse Collection
                </a>

            </div>
        `;

    renderPhotos();

}


/* =========================
   PAGE HEADER
========================= */

function pageHeader(title, subtitle = "") {

    return `
        <section class="page-banner">

            <h1>${e(title)}</h1>
            <p>${e(subtitle)}</p>

        </section>

        <div class="breadcrumb">

            <a href="index.html">Home</a>

            &nbsp; › &nbsp; ${e(title)}

        </div>
    `;

}


/* =========================
   HOMEPAGE
========================= */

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

        </a>

    `).join("");

    const items = activeProducts();

    renderGrid("#new-arrivals", items.slice(-4).reverse());
    renderGrid("#featured", items.slice(0, 4));

}


/* =========================
   SHOP AND CATEGORY PAGES
========================= */

function renderShop(category = "") {

    const title = category || "All Jewellery";

    const items = activeProducts().filter(product =>
        !category || product.category === category
    );

    main.innerHTML = `

        ${pageHeader(title, "Discover your everyday luxury.")}

        <section class="page-section catalogue-layout">

            <aside class="sidebar">

                <h3>Categories</h3>

                <a href="?page=shop"
                   class="${!category ? "active" : ""}">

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

                    <select id="sort-products" aria-label="Sort products">

                        <option value="default">Featured</option>

                        <option value="low">Price: Low to High</option>

                        <option value="high">Price: High to Low</option>

                        <option value="new">Newest</option>

                    </select>

                </div>

                <div class="product-grid" id="catalogue-grid"></div>

            </div>

        </section>

    `;

    renderGrid("#catalogue-grid", items);

    $("#sort-products").onchange = event => {

        const sorted = [...items];

        if (event.target.value === "low") {
            sorted.sort((a, b) => a.price - b.price);
        }

        if (event.target.value === "high") {
            sorted.sort((a, b) => b.price - a.price);
        }

        if (event.target.value === "new") {
            sorted.reverse();
        }

        renderGrid("#catalogue-grid", sorted);

    };

}


/* =========================
   PRODUCT DETAILS
========================= */

function renderProduct() {

    const product = findProduct(params.get("id"));

    if (!product) {

        renderEmpty("Product unavailable");

        return;

    }

    main.innerHTML = `

        ${pageHeader(product.category)}

        <section class="page-section product-detail">

            ${productPhoto(product)}

            <div>

                <p class="eyebrow">IYARA LUXE COLLECTION</p>

                <h2 data-edit="name" data-id="${e(product.id)}">

                    ${e(product.name)}

                </h2>

                <p class="price"
                   data-edit="price"
                   data-id="${e(product.id)}">

                    ${money(product.price)}

                </p>

                <p>${e(product.description)}</p>

                <p class="muted">

                    ${Number(product.stock) === 0
                        ? "Currently out of stock"
                        : "Available in the collection"}

                </p>

                <div class="detail-actions">

                    <button class="button"
                            data-action="add-cart"
                            data-id="${e(product.id)}"
                            ${Number(product.stock) === 0 ? "disabled" : ""}>

                        Add to Bag

                    </button>

                    <button class="button outline"
                            data-action="wishlist"
                            data-id="${e(product.id)}">

                        ${wishlist.includes(product.id)
                            ? "Remove from Wishlist"
                            : "Add to Wishlist"}

                    </button>

                </div>

                <hr style="border:0;border-top:1px solid var(--border)">

                <p style="margin-top:20px">

                    Carefully packaged with love.

                </p>

                <p class="muted">

                    Jewellery care and material details will be added
                    with the actual product.

                </p>

            </div>

        </section>

        <section class="products-section">

            <h2 class="section-title">You May Also Like</h2>

            <div id="related-products" class="product-grid"></div>

        </section>

    `;

    renderGrid(
        "#related-products",
        activeProducts().filter(item =>
            item.category === product.category &&
            item.id !== product.id
        ).slice(0, 4)
    );

}


/* =========================
   SHOPPING BAG
========================= */

function updateCartCount() {

    $("#cart-count").textContent = cart.reduce(
        (total, item) => total + item.qty,
        0
    );

}

function stockLimit(product) {

    return product.stock == null
        ? 99
        : Math.max(0, Math.min(99, Number(product.stock) || 0));

}

function addCart(id) {

    const product = findProduct(id);

    if (!product) return;

    const existing = cart.find(item => item.id === id);

    if ((existing?.qty || 0) >= stockLimit(product)) {

        toast("No more stock available in this preview.");

        return;

    }

    const next = existing

        ? cart.map(item =>
            item.id === id
                ? {...item, qty: item.qty + 1}
                : item
        )

        : [...cart, {id, qty: 1}];

    if (save("cart", next)) {

        cart = next;
        updateCartCount();

        toast("Added to your bag ♡");

    }

}

function changeQuantity(id, amount) {

    const product = findProduct(id);

    if (!product) return;

    const next = cart.map(item => {

        if (item.id !== id) return item;

        return {
            ...item,
            qty: Math.min(stockLimit(product), item.qty + amount)
        };

    }).filter(item => item.qty > 0);

    if (save("cart", next)) {

        cart = next;
        renderCurrentPage();

    }

}

function subtotal() {

    return cart.reduce((total, item) => {

        const product = findProduct(item.id);

        return total + (
            product ? Number(product.price) * item.qty : 0
        );

    }, 0);

}

function renderCart() {

    const total = subtotal();

    main.innerHTML = `

        ${pageHeader("Shopping Bag", "A little luxury, just for you.")}

        <section class="page-section">

            ${cart.length ? `

                <div class="cart-layout">

                    <div class="panel">

                        <h2>Your Items</h2>

                        ${cart.map(item => {

                            const product = findProduct(item.id);

                            if (!product) return "";

                            return `

                                <div class="cart-row">

                                    ${productPhoto(product)}

                                    <div>

                                        <a href="?page=product&id=${encodeURIComponent(product.id)}">

                                            <h3>${e(product.name)}</h3>

                                        </a>

                                        <p>${money(product.price)}</p>

                                        <div class="quantity">

                                            <button data-action="minus"
                                                    data-id="${e(product.id)}"
                                                    aria-label="Decrease quantity">

                                                −

                                            </button>

                                            <span>${item.qty}</span>

                                            <button data-action="plus"
                                                    data-id="${e(product.id)}"
                                                    aria-label="Increase quantity">

                                                +

                                            </button>

                                        </div>

                                    </div>

                                    <div>

                                        <p>${money(product.price * item.qty)}</p>

                                        <button class="text-button"
                                                data-action="remove-cart"
                                                data-id="${e(product.id)}">

                                            Remove

                                        </button>

                                    </div>

                                </div>

                            `;

                        }).join("")}

                    </div>

                    <div class="panel cart-summary">

                        <h2>Order Summary</h2>

                        <div class="summary-row">

                            <span>Subtotal</span>
                            <span>${money(total)}</span>

                        </div>

                        <div class="summary-row">

                            <span>Shipping</span>

                            <span>
                                ${total > 999 ? "Free" : "To be calculated"}
                            </span>

                        </div>

                        <div class="summary-row">

                            <strong>Subtotal payable</strong>
                            <strong>${money(total)}</strong>

                        </div>

                        <a href="?page=checkout" class="button full">

                            Proceed to Checkout

                        </a>

                    </div>

                </div>

            ` : `

                <div class="empty-state">

                    <h2>Your bag is empty</h2>

                    <a href="?page=shop" class="button">
                        Explore Collection
                    </a>

                </div>

            `}

        </section>

    `;

}


/* =========================
   WISHLIST
========================= */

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

        toast(
            exists
                ? "Removed from wishlist"
                : "Added to wishlist ♡"
        );

    }

}

function renderWishlist() {

    main.innerHTML = `

        ${pageHeader("My Wishlist", "Keep your favourites close.")}

        <section class="page-section">

            <div id="wishlist-grid" class="product-grid"></div>

        </section>

    `;

    renderGrid(
        "#wishlist-grid",
        activeProducts().filter(product =>
            wishlist.includes(product.id)
        )
    );

}


/* =========================
   SEARCH
========================= */

function renderSearch() {

    main.innerHTML = `

        ${pageHeader("Search", "Find something beautiful.")}

        <section class="page-section">

            <form id="search-form"
                  class="panel form-panel"
                  style="margin-bottom:25px">

                <label>

                    Search jewellery

                    <input type="search"
                           id="search-input"
                           placeholder="Search earrings, pendants, watches...">

                </label>

            </form>

            <div id="search-results" class="product-grid"></div>

        </section>

    `;

    function search() {

        const query = $("#search-input").value.trim().toLowerCase();

        const results = activeProducts().filter(product =>

            `${product.name} ${product.category} ${product.description}`
                .toLowerCase().includes(query)

        );

        renderGrid("#search-results", results);

    }

    $("#search-input").oninput = search;

    $("#search-form").onsubmit = event => {

        event.preventDefault();

        search();

    };

    search();

}


/* =========================
   DEMO OWNER ACCESS

   DO NOT USE REAL PASSWORDS.
   Replace with Supabase Auth.
========================= */

const DEMO_OWNER = "demo-owner";
const DEMO_PASSWORD = "DemoOnly123!";

function isOwner() {

    return getSession("iyara-demo-admin") === "yes";

}

function isEditing() {

    return isOwner() &&
        getSession("iyara-live-edit") === "on";

}


/* =========================
   MY ACCOUNT
========================= */

function renderAccount() {

    main.innerHTML = `

        ${pageHeader("My Account", "Welcome to IYARA LUXE.")}

        <section class="page-section">

            <div class="panel account-panel form-panel">

                <h2>Sign in</h2>

                <div class="login-tabs">

                    <button class="active" id="email-tab">

                        Email

                    </button>

                    <button id="phone-tab">

                        Phone OTP

                    </button>

                </div>

                <form id="login-form" class="form-panel">

                    <label>

                        Email address

                        <input type="text"
                               id="login-name"
                               autocomplete="username"
                               required>

                    </label>

                    <label>

                        Password

                        <input type="password"
                               id="login-password"
                               autocomplete="current-password"
                               required>

                    </label>

                    <button class="button full">

                        Sign in

                    </button>

                </form>

                <div id="login-message" class="form-message"></div>

                <button id="google-login" class="google-button">

                    Continue with Google

                </button>

                <button id="signup-button" class="text-button">

                    New here? Create an account

                </button>

                <p class="form-note">

                    Customer authentication will be connected later.

                </p>

            </div>

        </section>

    `;

    $("#login-form").onsubmit = event => {

        event.preventDefault();

        const username = $("#login-name").value.trim();
        const password = $("#login-password").value;

        $("#login-password").value = "";

        if (username === DEMO_OWNER &&
            password === DEMO_PASSWORD) {

            if (setSession("iyara-demo-admin", "yes")) {

                location.href = "?page=admin";

            } else {

                $("#login-message").textContent =
                    "Browser session storage is unavailable.";

            }

        } else {

            $("#login-message").textContent =
                "Customer accounts are not connected yet.";

        }

    };

    $("#phone-tab").onclick = () => {

        $("#phone-tab").classList.add("active");
        $("#email-tab").classList.remove("active");

        $("#login-form").hidden = true;

        $("#login-message").textContent =
            "Phone OTP will be available later.";

    };

    $("#email-tab").onclick = () => {

        $("#email-tab").classList.add("active");
        $("#phone-tab").classList.remove("active");

        $("#login-form").hidden = false;
        $("#login-message").textContent = "";

    };

    $("#google-login").onclick = () =>
        toast("Google sign-in is not connected yet.");

    $("#signup-button").onclick = () =>
        toast("Customer registration is not connected yet.");

}


/* =========================
   CHECKOUT PREVIEW
========================= */

function renderCheckout() {

    main.innerHTML = `

        ${pageHeader("Checkout", "Complete your jewellery selection.")}

        <section class="page-section">

            <div class="panel account-panel">

                <h2>Order Summary</h2>

                <p>
                    Items: ${cart.reduce((count, item) => count + item.qty, 0)}
                </p>

                <p class="price">${money(subtotal())}</p>

                <div class="admin-notice">

                    This is a storefront preview.

                    Online payments, delivery details and order processing
                    are not connected yet.

                </div>

                <button class="button full" disabled>

                    Pay Online

                </button>

                <div class="center">

                    <a href="?page=cart">Return to Bag</a>

                </div>

            </div>

        </section>

    `;

}


/* =========================
   IMAGE COMPRESSION
========================= */

async function compressImage(file) {

    if (!file) return "";

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {

        throw new Error("Choose a JPG, PNG or WebP image.");

    }

    const url = URL.createObjectURL(file);

    try {

        const img = new Image();

        img.src = url;

        await img.decode();

        const scale = Math.min(
            1,
            1000 / Math.max(img.width, img.height)
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const context = canvas.getContext("2d");

        context.fillStyle = "#FFF8F0";

        context.fillRect(0, 0, canvas.width, canvas.height);

        context.drawImage(
            img,
            0,
            0,
            canvas.width,
            canvas.height
        );

        return canvas.toDataURL("image/jpeg", 0.75);

    } finally {

        URL.revokeObjectURL(url);

    }

}


/* =========================
   SAVE PRODUCTS
========================= */

function saveProducts(next) {

    if (!isOwner()) return false;

    if (!save("catalogue", next)) return false;

    products = next;

    cart = cart.filter(item => findProduct(item.id));
    wishlist = wishlist.filter(id => findProduct(id));

    save("cart", cart);
    save("wishlist", wishlist);

    updateCartCount();

    return true;

}


/* =========================
   ADMIN DASHBOARD
========================= */

function renderAdmin() {

    if (!isOwner()) {

        renderAccount();

        return;

    }

    main.innerHTML = `

        ${pageHeader("Owner Dashboard", "Manage your collection.")}

        <section class="page-section">

            <div class="admin-heading">

                <h2>Store Management</h2>

                <div class="detail-actions">

                    <a href="index.html" class="button outline">

                        View Store

                    </a>

                    <button id="admin-signout" class="button">

                        Sign out

                    </button>

                </div>

            </div>

            <div class="admin-notice">

                Demo mode: Changes are saved only in this browser.
                Real authentication, payments, shared orders and
                analytics require a backend.

                Do not enter private customer information
                or real passwords here.

            </div>


            <!-- STORE STATISTICS -->

            <div class="admin-metrics">

                <div class="panel metric">

                    <p>Active Products</p>

                    <strong>${activeProducts().length}</strong>

                </div>

                <div class="panel metric">

                    <p>Website Visitors</p>

                    <strong>Not connected</strong>

                </div>

                <div class="panel metric">

                    <p>Paid Orders</p>

                    <strong>Not connected</strong>

                </div>

                <div class="panel metric">

                    <p>Total Revenue</p>

                    <strong>Not connected</strong>

                </div>

            </div>


            <!-- PRODUCT MANAGEMENT -->

            <div class="admin-layout">

                <form id="product-form"
                      class="panel form-panel">

                    <h2 id="product-form-title">Add Product</h2>

                    <input id="edit-id" type="hidden">

                    <label>

                        Product Name

                        <input id="product-name" required>

                    </label>

                    <label>

                        Category

                        <select id="product-category">

                            ${categories.map(category => `

                                <option>${e(category)}</option>

                            `).join("")}

                        </select>

                    </label>

                    <label>

                        Price (₹)

                        <input id="product-price"
                               type="number"
                               min="1"
                               step="0.01"
                               required>

                    </label>

                    <label>

                        Stock

                        <input id="product-stock"
                               type="number"
                               min="0"
                               step="1"
                               value="1"
                               required>

                    </label>

                    <label>

                        Upload Product Photo

                        <input id="product-upload"
                               type="file"
                               accept="image/jpeg,image/png,image/webp">

                    </label>

                    <label>

                        Or Image Path / URL

                        <input id="product-image"
                               placeholder="images/product.webp">

                    </label>

                    <label>

                        Description

                        <textarea id="product-description"></textarea>

                    </label>

                    <button class="button full">

                        Save Product

                    </button>

                    <button id="cancel-edit"
                            class="text-button"
                            type="button">

                        Cancel Edit

                    </button>

                </form>


                <div class="panel">

                    <h2>Manage Products</h2>

                    ${products.map(product => {

                        const discontinued =
                            !categories.includes(product.category);

                        return `

                            <div class="admin-product">

                                ${productPhoto(product)}

                                <div>

                                    <h3>${e(product.name)}</h3>

                                    <p>

                                        ${e(product.category)} ·
                                        ${money(product.price)}

                                    </p>

                                    <p class="muted">

                                        Stock: ${e(product.stock ?? "Not set")}

                                        |

                                        ${discontinued
                                            ? "Archived category"
                                            : product.active === false
                                                ? "Hidden"
                                                : "Visible"}

                                    </p>

                                    <div class="admin-product-actions">

                                        <button class="button outline"
                                                data-action="admin-edit"
                                                data-id="${e(product.id)}">

                                            Edit

                                        </button>

                                        <button class="button outline"
                                                data-action="admin-toggle"
                                                data-id="${e(product.id)}"
                                                ${discontinued ? "disabled" : ""}>

                                            ${product.active === false
                                                ? "Show"
                                                : "Hide"}

                                        </button>

                                    </div>

                                </div>

                            </div>

                        `;

                    }).join("")}

                </div>

            </div>


            <!-- WEBSITE PHOTOS -->

            <div class="admin-settings">

                <form id="photo-form"
                      class="panel form-panel">

                    <h2>Website Photos</h2>

                    <label>

                        Choose Section

                        <select id="photo-key">

                            ${Object.keys(defaultPhotos).map(key => `

                                <option value="${key}">

                                    ${e(key.replace(/-/g, " ")
                                        .replace(/\b\w/g, char => char.toUpperCase()))}

                                </option>

                            `).join("")}

                        </select>

                    </label>

                    <label>

                        Upload New Photograph

                        <input id="site-photo-upload"
                               type="file"
                               accept="image/jpeg,image/png,image/webp">

                    </label>

                    <label>

                        Or Image Path / URL

                        <input id="site-photo-url"
                               placeholder="https://...">

                    </label>

                    <button class="button">

                        Save Photograph

                    </button>

                    <button id="reset-photo"
                            class="text-button"
                            type="button">

                        Restore Original Photo

                    </button>

                </form>


                <!-- BANNERS -->

                <form id="banner-form"
                      class="panel form-panel">

                    <h2>Banners & Offers</h2>

                    <label>

                        Top Announcement

                        <input id="admin-announcement"
                               maxlength="100"
                               required>

                    </label>

                    <label>

                        Homepage Offer

                        <input id="admin-offer"
                               maxlength="100"
                               required>

                    </label>

                    <button class="button">

                        Save Banner

                    </button>

                </form>

            </div>


            <!-- CUSTOMER ORDERS -->

            <div class="panel admin-orders">

                <h2>Customer Orders</h2>

                <p class="muted">

                    Paid customer orders will appear here after the
                    backend and online payments are connected.

                </p>

            </div>


            <!-- INVOICE MANAGEMENT -->

            <div class="panel admin-orders">

                <h2>Invoice Management</h2>

                <p class="muted">

                    Generate, download and print customer invoices
                    after order processing is connected.

                </p>

                <button class="button outline" disabled>

                    Download Invoice

                </button>

            </div>


            <!-- SHIPPING MANAGEMENT -->

            <div class="panel admin-orders">

                <h2>Shipping Management</h2>

                <p class="muted">

                    Courier name, AWB tracking number, dispatch date
                    and delivery status will be managed here.

                </p>

                <button class="button outline" disabled>

                    Manage Shipments

                </button>

            </div>


            <!-- NEWSLETTER MANAGEMENT -->

            <div class="panel admin-orders">

                <h2>Newsletter Subscribers</h2>

                <p class="muted">

                    New collection announcements will be available
                    after the email service is connected.

                </p>

                <button class="button outline" disabled>

                    Notify Subscribers

                </button>

            </div>

        </section>

    `;

    setupAdminForms();

}


/* =========================
   ADMIN FORM ACTIONS
========================= */

function setupAdminForms() {

    $("#admin-signout").onclick = () => {

        setSession("iyara-demo-admin", null);
        setSession("iyara-live-edit", null);

        location.href = "index.html";

    };


    /* SAVE PRODUCT */

    $("#product-form").onsubmit = async event => {

        event.preventDefault();

        if (!isOwner()) return;

        const id = $("#edit-id").value;

        const oldProduct = products.find(product =>
            product.id === id
        );

        const name = $("#product-name").value.trim();
        const category = $("#product-category").value;

        const price = Number($("#product-price").value);
        const stock = Number($("#product-stock").value);

        if (!name ||
            !categories.includes(category) ||
            !Number.isFinite(price) ||
            price < 1 ||
            !Number.isInteger(stock) ||
            stock < 0) {

            toast("Please enter valid product details.");

            return;

        }

        try {

            const file = $("#product-upload").files[0];

            let image = $("#product-image").value.trim();

            if (file) {

                image = await compressImage(file);

            }

            if (image && !safeImage(image)) {

                toast("Please enter a valid image path.");

                return;

            }

            const product = {

                ...oldProduct,

                id: id || (
                    "product-" +
                    (globalThis.crypto?.randomUUID?.() || Date.now())
                ),

                name,

                category,

                price,

                stock,

                image,

                description: $("#product-description").value.trim(),

                active: oldProduct?.active !== false

            };

            const next = id

                ? products.map(item =>
                    item.id === id ? product : item
                )

                : [...products, product];

            if (saveProducts(next)) {

                renderCurrentPage();

                toast("Product saved successfully.");

            }

        } catch (error) {

            toast(error.message || "Unable to save product.");

        }

    };


    /* CANCEL PRODUCT EDIT */

    $("#cancel-edit").onclick = () => {

        $("#product-form").reset();
        $("#edit-id").value = "";

        $("#product-form-title").textContent =
            "Add Product";

    };


    /* SAVE WEBSITE PHOTO */

    $("#photo-form").onsubmit = async event => {

        event.preventDefault();

        if (!isOwner()) return;

        try {

            const file = $("#site-photo-upload").files[0];

            const image = file
                ? await compressImage(file)
                : $("#site-photo-url").value.trim();

            if (!safeImage(image)) {

                toast("Choose a valid photograph.");

                return;

            }

            const next = {

                ...sitePhotos,

                [$("#photo-key").value]: image

            };

            if (save("site-photos", next)) {

                sitePhotos = next;

                toast("Website photograph saved.");

            }

        } catch (error) {

            toast(error.message);

        }

    };


    /* RESTORE PHOTO */

    $("#reset-photo").onclick = () => {

        if (!isOwner()) return;

        const next = {...sitePhotos};

        const key = $("#photo-key").value;

        delete next[key];

        if (key === "pendant-necklaces") {
            delete next.necklaces;
        }

        if (save("site-photos", next)) {

            sitePhotos = next;

            toast("Original photograph restored.");

        }

    };


    /* SAVE BANNER TEXT */

    $("#admin-announcement").value =
        banners.announcement || DEFAULT_ANNOUNCEMENT;

    $("#admin-offer").value =
        banners.offer || DEFAULT_OFFER;

    $("#banner-form").onsubmit = event => {

        event.preventDefault();

        if (!isOwner()) return;

        const next = {

            announcement: $("#admin-announcement").value.trim(),

            offer: $("#admin-offer").value.trim()

        };

        if (!next.announcement || !next.offer) return;

        if (save("banners", next)) {

            banners = next;

            renderBanners();

            toast("Banner saved successfully.");

        }

    };

}


/* =========================
   EDIT EXISTING PRODUCT
========================= */

function editProduct(id) {

    if (!isOwner()) return;

    const product = products.find(item =>
        item.id === id
    );

    if (!product) return;

    $("#edit-id").value = product.id;

    $("#product-name").value = product.name;

    $("#product-category").value =
        categories.includes(product.category)
            ? product.category
            : "";

    $("#product-price").value = product.price;

    $("#product-stock").value = product.stock ?? 0;

    $("#product-image").value = product.image || "";

    $("#product-description").value =
        product.description || "";

    $("#product-form-title").textContent = "Edit Product";

    $("#product-form").scrollIntoView({
        behavior: "smooth"
    });

}


/* =========================
   DIRECT WEBSITE EDIT MODE
========================= */

function renderOwnerToolbar() {

    const visible = isOwner() && page !== "admin";

    $("#owner-toolbar").hidden = !visible;

    document.body.classList.toggle(
        "editing",
        visible && isEditing()
    );

    $("#edit-mode").textContent =
        isEditing() ? "Exit Edit Mode" : "Edit Mode";

}

$("#edit-mode").onclick = () => {

    if (!isOwner()) return;

    setSession(
        "iyara-live-edit",
        isEditing() ? null : "on"
    );

    renderOwnerToolbar();

};

let pendingPhoto = null;


document.addEventListener("click", event => {

    if (!isEditing() || page === "admin") return;


    /* CLICK PHOTO */

    const photo = event.target.closest(
        "[data-photo], [data-product-photo]"
    );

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


    /* CLICK PRODUCT NAME OR PRICE */

    const editable = event.target.closest("[data-edit]");

    if (editable) {

        event.preventDefault();
        event.stopImmediatePropagation();

        const product = findProduct(editable.dataset.id);

        if (!product) return;

        const field = editable.dataset.edit;

        if (!["name", "price"].includes(field)) return;

        const value = prompt(

            field === "price"
                ? "Enter new price"
                : "Enter new product name",

            product[field]

        );

        if (value === null || !value.trim()) return;

        const formatted =
            field === "price" ? Number(value) : value.trim();

        if (field === "price" &&
            (!Number.isFinite(formatted) || formatted < 1)) {

            toast("Please enter a valid price.");

            return;

        }

        const next = products.map(item =>

            item.id === product.id

                ? {...item, [field]: formatted}

                : item

        );

        if (saveProducts(next)) {

            renderCurrentPage();

            toast("Product updated.");

        }

        return;

    }


    /* CLICK BANNER TEXT */

    const banner = event.target.closest("[data-banner]");

    if (banner) {

        event.preventDefault();
        event.stopImmediatePropagation();

        const value = prompt(
            "Enter new banner text",
            banner.textContent.trim()
        );

        if (!value?.trim()) return;

        const next = {

            ...banners,

            [banner.dataset.banner]: value.trim().slice(0, 100)

        };

        if (save("banners", next)) {

            banners = next;

            renderBanners();

            toast("Banner updated.");

        }

    }

}, true);


/* =========================
   SAVE LIVE EDIT PHOTO
========================= */

$("#live-photo-input").onchange = async event => {

    if (!isOwner() || !pendingPhoto) return;

    const file = event.target.files[0];

    const target = pendingPhoto;

    pendingPhoto = null;

    if (!file) return;

    try {

        const image = await compressImage(file);

        if (target.key) {

            const next = {

                ...sitePhotos,

                [target.key]: image

            };

            if (!save("site-photos", next)) return;

            sitePhotos = next;

        } else {

            const next = products.map(product =>

                product.id === target.productId

                    ? {...product, image}

                    : product

            );

            if (!saveProducts(next)) return;

        }

        renderPhotos();

        toast("Photograph updated successfully.");

    } catch (error) {

        toast(error.message || "Unable to update photograph.");

    }

};


/* =========================
   ABOUT PAGE
========================= */

function renderAbout() {

    main.innerHTML = `

        ${pageHeader("About IYARA LUXE", "The Art of Elegance")}

        <section class="page-section">

            <div class="panel">

                <h2>Our Story</h2>

                <p>

                    IYARA LUXE celebrates timeless elegance,
                    individuality and the beauty of everyday luxury.

                </p>

                <br>

                <p>

                    Our vision is to bring thoughtfully curated jewellery
                    to every woman, making ordinary moments feel special.

                </p>

                <br>

                <p>

                    Every piece is an expression of your story,
                    your confidence and your unique elegance.

                </p>

                <div class="center">

                    <a href="?page=shop" class="button">

                        Discover Our Collection

                    </a>

                </div>

            </div>

        </section>

    `;

}


/* =========================
   JOURNAL PAGE
========================= */

function renderJournal() {

    main.innerHTML = `

        ${pageHeader("The Journal", "A little inspiration for everyday elegance.")}

        <section class="page-section">

            <div class="admin-settings">

                <article class="panel">

                    <h2>Everyday Elegance</h2>

                    <p>

                        Pair delicate pendant necklaces and minimal
                        earrings with simple outfits for a timeless look.

                    </p>

                </article>

                <article class="panel">

                    <h2>Jewellery Care</h2>

                    <p>

                        Store your jewellery separately in a dry pouch.
                        Follow the care instructions for each piece.

                    </p>

                </article>

            </div>

        </section>

    `;

}


/* =========================
   CONTACT PAGE
========================= */

function renderContact() {

    main.innerHTML = `

        ${pageHeader("Contact Us", "We would love to hear from you.")}

        <section class="page-section">

            <div class="panel account-panel">

                <h2>Get in Touch</h2>

                <p>IYARA LUXE</p>

                <p>Sankeshwar, Karnataka, India</p>

                <br>

                <a href="https://www.instagram.com/_iyara_luxe__09/"
                   target="_blank"
                   rel="noopener noreferrer"
                   class="button">

                    Message us on Instagram

                </a>

            </div>

        </section>

    `;

}


/* =========================
   ORDER TRACKING PREVIEW
========================= */

function renderTrackOrder() {

    main.innerHTML = `

        ${pageHeader("Track Order", "Follow your jewellery journey.")}

        <section class="page-section">

            <form id="track-form"
                  class="panel form-panel account-panel">

                <h2>Track Your Order</h2>

                <label>

                    Order ID

                    <input required placeholder="Enter your order ID">

                </label>

                <button class="button">

                    Track Order

                </button>

                <p class="muted">

                    Live order tracking will be connected later.

                </p>

            </form>

        </section>

    `;

    $("#track-form").onsubmit = event => {

        event.preventDefault();

        toast("Order tracking is not connected yet.");

    };

}


/* =========================
   STORE POLICIES
========================= */

function renderPolicy(type) {

    const policies = {

        shipping: "Shipping Policy",

        returns: "Returns & Exchanges",

        faq: "Frequently Asked Questions",

        privacy: "Privacy Policy",

        terms: "Terms & Conditions"

    };

    main.innerHTML = `

        ${pageHeader(policies[type])}

        <section class="page-section">

            <div class="panel">

                <h2>${e(policies[type])}</h2>

                <p>

                    Our complete store policies will be published
                    before the official launch.

                </p>

                <div class="center">

                    <a href="?page=contact" class="button">

                        Contact Us

                    </a>

                </div>

            </div>

        </section>

    `;

}

function renderEmpty(message) {

    main.innerHTML = `

        ${pageHeader(message)}

        <div class="empty-state">

            <a href="index.html" class="button">

                Return Home

            </a>

        </div>

    `;

}


/* =========================
   BUTTON ACTIONS
========================= */

document.addEventListener("click", event => {

    const button = event.target.closest("[data-action]");

    if (!button || button.disabled) return;

    const id = button.dataset.id;

    switch (button.dataset.action) {

        case "add-cart":

            addCart(id);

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

            if (isOwner()) {

                editProduct(id);

            }

            break;


        case "admin-toggle": {

            if (!isOwner()) return;

            const product = products.find(item => item.id === id);

            if (!product ||
                !categories.includes(product.category)) return;

            const next = products.map(item =>

                item.id === id

                    ? {...item, active: item.active === false}

                    : item

            );

            if (saveProducts(next)) {

                renderCurrentPage();

                toast("Product visibility updated.");

            }

            break;

        }

    }

});


/* =========================
   NEWSLETTER
========================= */

$("#newsletter-form").onsubmit = event => {

    event.preventDefault();

    toast("Newsletter service will be connected later.");

};


/* =========================
   WEBSITE PAGE ROUTING
========================= */

function renderCurrentPage() {

    const category = categories.find(item =>
        slug(item) === page
    );

    if (category) {

        renderShop(category);

    } else {

        switch (page) {

            case "home":
                renderHome();
                break;

            case "shop":
                renderShop();
                break;

            case "product":
                renderProduct();
                break;

            case "wishlist":
                renderWishlist();
                break;

            case "cart":
                renderCart();
                break;

            case "search":
                renderSearch();
                break;

            case "account":
                renderAccount();
                break;

            case "admin":
                renderAdmin();
                break;

            case "checkout":
                renderCheckout();
                break;

            case "about":
                renderAbout();
                break;

            case "journal":
                renderJournal();
                break;

            case "contact":
                renderContact();
                break;

            case "track-order":
                renderTrackOrder();
                break;

            case "shipping":
            case "returns":
            case "faq":
            case "privacy":
            case "terms":

                renderPolicy(page);

                break;

            default:
                renderEmpty("Page Not Found");

        }

    }

    renderIcons();
    renderPhotos();
    renderBanners();
    updateCartCount();
    renderOwnerToolbar();

    document.title =

        page === "home"

            ? "IYARA LUXE | The Art of Elegance"

            : (main.querySelector("h1")?.textContent.trim() ||
                "Store") + " | IYARA LUXE";

    $$(".navigation a").forEach(link => {

        const target = new URL(link.href)
            .searchParams.get("page") || "home";

        link.classList.toggle("active", target === page);

    });

}


/* =========================
   INITIALIZE WEBSITE
========================= */

renderCurrentPage();