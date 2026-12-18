"use strict";

/* WEBSITE PHOTOGRAPHS */

window.IYARA_PHOTOS = {
    hero: "",
    earrings: "",
    necklaces: "",
    rings: "",
    bracelets: "",
    anklets: "",
    collection: "",
    gift: "",
    offer: ""
};

/* SAMPLE PRODUCTS */

const allowedCategories = [
    "Earrings",
    "Necklaces",
    "Rings",
    "Bracelets",
    "Anklets"
];

window.IYARA_PRODUCTS = allowedCategories.flatMap((category, i) =>
    [1, 2, 3, 4].map(n => ({
        id: category.toLowerCase() + "-" + n,
        category,
        name: category + " " + String(n).padStart(2, "0"),
        price: [999, 1299, 1499, 1799][n - 1] + i * 100,
        image: "",
        description: "Product description to be added.",
        active: true
    }))
);

const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const params = new URLSearchParams(location.search);

/* ALL WEBSITE PAGES */

const routes = {
    about: {
        title: "About",
        heading: "About IYARA",
        template: "about",
        subtitle: "Timeless pieces. Forever yours.",
        crumb: "About"
    },
    account: {
        title: "My Account",
        heading: "My Account",
        template: "account",
        subtitle: "Welcome to IYARA.",
        crumb: "My Account"
    },
    admin: {
        title: "Admin Dashboard",
        heading: "Admin Dashboard",
        template: "admin",
        subtitle: "Store management design preview"
    },
    cart: {
        title: "Shopping Bag",
        heading: "Your Shopping Bag",
        template: "cart",
        crumb: "Shopping Bag"
    },
    checkout: {
        title: "Checkout",
        heading: "Checkout",
        template: "checkout",
        crumb: "Checkout"
    },
    contact: {
        title: "Contact",
        heading: "Contact Us",
        template: "contact",
        subtitle: "We are here to help.",
        crumb: "Contact"
    },
    faq: {
        title: "Frequently Asked Questions",
        heading: "Frequently Asked Questions",
        template: "policy",
        crumb: "Frequently Asked Questions"
    },
    journal: {
        title: "Journal",
        heading: "The IYARA Journal",
        template: "journal",
        crumb: "Journal"
    },
    privacy: {
        title: "Privacy Policy",
        heading: "Privacy Policy",
        template: "policy",
        crumb: "Privacy Policy"
    },
    product: {
        title: "Jewellery",
        heading: "The IYARA Collection",
        template: "product",
        crumb: "Product"
    },
    returns: {
        title: "Returns & Exchanges",
        heading: "Returns & Exchanges",
        template: "policy",
        crumb: "Returns & Exchanges"
    },
    search: {
        title: "Search",
        heading: "Find Your Favourite",
        template: "search",
        crumb: "Search"
    },
    shipping: {
        title: "Shipping Policy",
        heading: "Shipping Policy",
        template: "policy",
        crumb: "Shipping Policy"
    },
    terms: {
        title: "Terms & Conditions",
        heading: "Terms & Conditions",
        template: "policy",
        crumb: "Terms & Conditions"
    },
    "track-order": {
        title: "Track Order",
        heading: "Track Order",
        template: "track-order",
        crumb: "Track Order"
    },
    wishlist: {
        title: "Wishlist",
        heading: "Your Wishlist",
        template: "wishlist",
        subtitle: "Pieces you love, saved for later.",
        crumb: "Wishlist"
    }
};

/* JEWELLERY CATEGORY PAGES */

["All Jewellery", ...allowedCategories].forEach(category => {

    const key = category === "All Jewellery"
        ? "shop"
        : category.toLowerCase();

    routes[key] = {
        title: category,
        heading: category,
        template: "catalogue",
        subtitle: "Timeless pieces. Forever yours.",
        crumb: category,
        category
    };

});


/* DEMO ADMIN LOGIN */

/* Public testing credentials only.
   Do not put real passwords in this file. */

const DEMO_OWNER = "demo-owner";
const DEMO_PASSWORD = "DemoOnly123!";

function hasDemoAccess() {
    try {
        return sessionStorage.getItem("iyara-demo-admin") === "yes";
    } catch {
        return false;
    }
}

let requested = params.get("page") || "home";

if (requested === "admin" && !hasDemoAccess()) {
    requested = "account";
    history.replaceState(null, "", "index.html?page=account");
}


/* LOAD SELECTED PAGE */

const route = Object.hasOwn(routes, requested)
    ? routes[requested]
    : null;

const page = route ? route.template : "home";

document.body.dataset.page = page;

if (route?.category) {
    document.body.dataset.category = route.category;
}

if (route) {

    const main = $("#main-content");
    const header = $("#view-header").content.cloneNode(true);
    const content = $("#view-" + route.template).content.cloneNode(true);

    main.replaceChildren(header, content);

    document.title = route.title + " | IYARA Jewels";

    $("#view-title").textContent = route.heading;

    $("#view-subtitle").textContent = route.subtitle || "";
    $("#view-subtitle").hidden = !route.subtitle;

    $("#view-breadcrumb").hidden = !route.crumb;
    $("#view-crumb").textContent = route.crumb || "";

    if (page === "catalogue") {

        $("#catalogue-title").textContent = route.heading;

        $$(".filter-link").forEach(link => {

            const active =
                new URL(link.href).searchParams.get("page") === requested;

            link.classList.toggle("selected", active);

            if (active) {
                link.setAttribute("aria-current", "page");
            }

        });

    }

    if (page === "policy") {

        $("#policy-title").textContent = route.heading;

        $("#policy-text").textContent =
            "The final IYARA " +
            route.heading.toLowerCase() +
            " will be added before the store launches.";

    }

    if (page === "admin") {
        $("#newsletter-section").hidden = true;
    }

}


/* ACTIVE NAVIGATION */

const activeNav = ["catalogue", "product", "search"].includes(page)
    ? "shop"
    : ["about", "journal", "contact"].includes(requested)
        ? requested
        : !route ? "home" : "";

$$(".navigation > a, .dropdown > a").forEach(link => {

    const target = new URL(link.href).searchParams.get("page") || "home";

    if (target === activeNav) {
        link.setAttribute("aria-current", "page");
    }

});


/* BROWSER STORAGE */

const storage = {

    read(key, fallback) {

        try {
            const value = JSON.parse(localStorage.getItem("iyara-v3-" + key));
            return value ?? fallback;
        } catch {
            return fallback;
        }

    },

    write(key, value) {

        try {
            localStorage.setItem(
                "iyara-v3-" + key,
                JSON.stringify(value)
            );
            return true;
        } catch {
            return false;
        }

    }

};

let products = storage.read("catalogue", window.IYARA_PRODUCTS);
let cart = storage.read("cart", []);
let wishlist = storage.read("wishlist", []);

if (!Array.isArray(products)) products = window.IYARA_PRODUCTS;
if (!Array.isArray(cart)) cart = [];
if (!Array.isArray(wishlist)) wishlist = [];

cart = cart.filter(row =>
    products.some(p => p.id === row.id && p.active) &&
    Number.isInteger(row.qty) &&
    row.qty > 0 &&
    row.qty <= 99
);

wishlist = wishlist.filter(id =>
    products.some(p => p.id === id && p.active)
);

const rupees = value =>
    "₹" + Number(value).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });

const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);

const find = id => products.find(p => p.id === id && p.active);


/* WISHLIST ICON */

const heart = `
    <svg class="icon" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="1.65"
        stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true">
        <path d="M20.8 8.5c0 4.2-8.8 10-8.8 10S3.2 12.7 3.2 8.5c0-5 5.9-6.5 8.8-2 2.9-4.5 8.8-3 8.8 2Z"/>
    </svg>
`;


/* NOTIFICATIONS */

let toastTimeout;

function toast(message) {

    const el = $("#toast");

    if (!el) return;

    el.textContent = message;
    el.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
        el.classList.remove("show");
    }, 2800);

}


/* PHOTO MANAGEMENT */

function safeImage(source) {

    if (!source || typeof source !== "string") return "";

    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(source)) {
        return source;
    }

    try {

        const url = new URL(source, location.href);

        if (!["http:", "https:", "file:"].includes(url.protocol)) {
            return "";
        }

        if (url.protocol === "file:" && location.protocol !== "file:") {
            return "";
        }

        return url.href;

    } catch {
        return "";
    }

}

function fillPhoto(element, source, alt) {

    const url = safeImage(source);

    if (!url || !element) return;

    const image = new Image();

    image.alt = alt;
    image.loading = "lazy";

    image.addEventListener("load", () => {
        element.classList.add("has-photo");
    });

    image.addEventListener("error", () => {
        image.remove();
    });

    image.src = url;
    element.append(image);

}

const sitePhotos = storage.read("site-photos", {});
const bannerSettings = storage.read("banners", {});

$$("[data-photo]").forEach(element => {

    const key = element.dataset.photo;

    fillPhoto(
        element,
        sitePhotos[key] || window.IYARA_PHOTOS[key],
        element.textContent.trim()
    );

});

if (bannerSettings.announcement) {
    $(".announcement-main").textContent = bannerSettings.announcement;
}

if (bannerSettings.offer && $(".offer-copy p")) {
    $(".offer-copy p").textContent = bannerSettings.offer;
}

function productPhoto(p, className = "") {

    return `
        <div class="photo-slot ${className}"
             data-product-photo="${escapeHTML(p.id)}">
            <span>Product photo</span>
        </div>
    `;

}

function applyProductPhotos(root = document) {

    $$("[data-product-photo]", root).forEach(element => {

        const p = find(element.dataset.productPhoto);

        if (p) {
            fillPhoto(element, p.image, p.name);
        }

    });

}


/* CART MANAGEMENT */

function updateCartCount() {

    $("#cart-count").textContent = cart.reduce(
        (sum, item) => sum + item.qty, 0
    );

}

function save() {

    storage.write("cart", cart);
    storage.write("wishlist", wishlist);
    updateCartCount();

}

function addCart(id) {

    const p = find(id);

    if (!p) return;

    const row = cart.find(item => item.id === id);

    if (row) {
        row.qty = Math.min(99, row.qty + 1);
    } else {
        cart.push({id, qty: 1});
    }

    save();
    toast("Added to your bag ♡");

}


/* WISHLIST MANAGEMENT */

function toggleWish(id) {

    if (!find(id)) return;

    const selected = wishlist.includes(id);

    wishlist = selected
        ? wishlist.filter(x => x !== id)
        : [...wishlist, id];

    save();

    toast(selected
        ? "Removed from wishlist"
        : "Saved to your wishlist ♡");

    if (page === "wishlist") {

        loadGrid();

    } else {

        $$("[data-wish]")
            .filter(el => el.dataset.wish === id)
            .forEach(el => {
                el.classList.toggle("saved", !selected);
                el.setAttribute("aria-pressed", String(!selected));
            });

    }

}

function total() {

    return cart.reduce(
        (sum, row) => sum + (find(row.id)?.price ?? 0) * row.qty,
        0
    );

}


/* PRODUCT CARDS */

function productCard(p) {

    const wish = wishlist.includes(p.id);

    return `
        <article class="product-card">

            <div class="product-card-top">

                <a href="index.html?page=product&id=${encodeURIComponent(p.id)}"
                   aria-label="${escapeHTML(p.name)}">

                    ${productPhoto(p, "product-photo")}

                </a>

                <button type="button"
                    class="wish-button ${wish ? "saved" : ""}"
                    data-wish="${escapeHTML(p.id)}"
                    aria-label="Save ${escapeHTML(p.name)} to wishlist"
                    aria-pressed="${wish}">

                    ${heart}

                </button>

            </div>

            <div class="product-info">

                <h3>
                    <a href="index.html?page=product&id=${encodeURIComponent(p.id)}">
                        ${escapeHTML(p.name)}
                    </a>
                </h3>

                <p>${rupees(p.price)}</p>

                <button type="button" class="button outline"
                    data-add="${escapeHTML(p.id)}">
                    Add to Bag
                </button>

            </div>

        </article>
    `;

}


/* CATEGORY FILTERS AND SEARCH */

function loadGrid() {

    const grid = $("#product-grid");

    if (!grid) return;

    let list = products.filter(p => p.active);

    if (
        page === "catalogue" &&
        document.body.dataset.category !== "All Jewellery"
    ) {
        list = list.filter(p =>
            p.category === document.body.dataset.category
        );
    }

    if (page === "wishlist") {
        list = list.filter(p => wishlist.includes(p.id));
    }

    if (page === "search") {

        const q = ($("#search-query")?.value || "")
            .trim()
            .toLowerCase();

        if (q) {
            list = list.filter(p =>
                (p.name + " " + p.category).toLowerCase().includes(q)
            );
        }

    }

    const sort = $("#sort")?.value;

    if (sort === "low") {
        list.sort((a, b) => a.price - b.price);
    }

    if (sort === "high") {
        list.sort((a, b) => b.price - a.price);
    }

    if (sort === "name") {
        list.sort((a, b) => a.name.localeCompare(b.name));
    }

    if ($("#result-count")) {
        $("#result-count").textContent =
            list.length + (list.length === 1 ? " piece" : " pieces");
    }

    grid.innerHTML = list.length

        ? list.map(productCard).join("")

        : `
            <div class="empty-state">
                <h2>${page === "wishlist" ? "Your wishlist is empty" : "No pieces found"}</h2>
                <p>Explore the collection to find something beautiful.</p>
                <a class="button" href="index.html?page=shop">Explore Collection →</a>
            </div>
        `;

    applyProductPhotos(grid);

}


/* PRODUCT DETAILS */

function renderDetail() {

    const p = find(params.get("id"));
    const target = $("#product-detail");

    if (!target) return;

    if (!p) {

        target.innerHTML = `
            <div class="empty-state">
                <h2>Product not found</h2>
                <a class="button" href="index.html?page=shop">Browse Jewellery</a>
            </div>
        `;

        return;

    }

    document.title = p.name + " | IYARA Jewels";

    const wish = wishlist.includes(p.id);

    target.innerHTML = `

        ${productPhoto(p, "detail-photo")}

        <div class="detail-info">

            <p class="eyebrow">
                <a href="index.html?page=${encodeURIComponent(p.category.toLowerCase())}">
                    ${escapeHTML(p.category)}
                </a>
            </p>

            <h1>${escapeHTML(p.name)}</h1>

            <p class="detail-price">${rupees(p.price)}</p>

            <p>${escapeHTML(p.description || "Product details to be added.")}</p>

            <p class="muted">Sample product for design preview.</p>

            <div class="detail-actions">

                <button type="button" class="button"
                    data-add="${escapeHTML(p.id)}">
                    Add to Bag →
                </button>

                <button type="button"
                    class="button outline ${wish ? "saved" : ""}"
                    data-wish="${escapeHTML(p.id)}"
                    aria-pressed="${wish}">
                    ${heart} Wishlist
                </button>

            </div>

        </div>

    `;

    applyProductPhotos(target);

}


/* SHOPPING BAG */

function renderCart() {

    const target = $("#cart-items");

    if (!target) return;

    if (cart.length) {

        target.innerHTML = cart.map(row => {

            const p = find(row.id);

            return `
                <article class="cart-row">

                    ${productPhoto(p, "cart-photo")}

                    <div>

                        <h3>
                            <a href="index.html?page=product&id=${encodeURIComponent(p.id)}">
                                ${escapeHTML(p.name)}
                            </a>
                        </h3>

                        <p>${rupees(p.price)}</p>

                        <div class="quantity">

                            <button type="button" data-qty="-1"
                                data-id="${escapeHTML(p.id)}"
                                aria-label="Decrease quantity">−</button>

                            <span>${row.qty}</span>

                            <button type="button" data-qty="1"
                                data-id="${escapeHTML(p.id)}"
                                aria-label="Increase quantity">+</button>

                        </div>

                        <button type="button" class="text-link"
                            data-remove="${escapeHTML(p.id)}">Remove</button>

                    </div>

                    <strong>${rupees(p.price * row.qty)}</strong>

                </article>
            `;

        }).join("");

    } else {

        target.innerHTML = `
            <div class="empty-state">
                <h2>Your bag is empty</h2>
                <p>Discover a piece to treasure.</p>
                <a href="index.html?page=shop" class="button">Shop Now →</a>
            </div>
        `;

    }

    $("#cart-total").textContent = rupees(total());
    $("#cart-checkout").hidden = !cart.length;

    applyProductPhotos(target);

}


/* CHECKOUT */

function renderCheckout() {

    $("#checkout-items").innerHTML = cart.length

        ? cart.map(row => {

            const p = find(row.id);

            return `
                <div class="checkout-row">
                    <span>${escapeHTML(p.name)} × ${row.qty}</span>
                    <strong>${rupees(p.price * row.qty)}</strong>
                </div>
            `;

        }).join("")

        : "<p>Your bag is empty.</p>";

    $("#cart-total").textContent = rupees(total());

    $("#checkout-form button[type=submit]").disabled = !cart.length;

}


/* ADMIN PRODUCT LIST */

function renderAdmin() {

    const el = $("#admin-products");

    if (!el) return;

    el.innerHTML = products.map(p => `

        <div class="admin-row">

            <div>

                <b>${escapeHTML(p.name)}</b>

                <small>
                    ${escapeHTML(p.category)}
                    · ${rupees(p.price)}
                    · Stock: ${escapeHTML(p.stock ?? "Not set")}
                    ${p.active ? "" : " · Hidden"}
                </small>

            </div>

            <div>

                <button type="button" class="button outline"
                    data-edit="${escapeHTML(p.id)}">
                    Edit
                </button>

                <button type="button" class="button outline"
                    data-active="${escapeHTML(p.id)}">
                    ${p.active ? "Hide" : "Show"}
                </button>

            </div>

        </div>

    `).join("");

}

function clearAdmin() {

    $("#admin-form").reset();
    $("#edit-id").value = "";
    $("#admin-form-title").textContent = "Add Product";

}


/* BUTTON INTERACTIONS */

document.addEventListener("click", event => {

    const button = event.target.closest("button");

    if (!button) return;

    const d = button.dataset;

    if (d.add) {
        addCart(d.add);
    }

    if (d.wish) {
        toggleWish(d.wish);
    }

    if (d.remove) {

        cart = cart.filter(x => x.id !== d.remove);

        save();
        renderCart();

    }

    if (d.qty) {

        const row = cart.find(x => x.id === d.id);

        if (row) {

            row.qty = Math.min(
                99, row.qty + Number(d.qty)
            );

            if (row.qty <= 0) {
                cart = cart.filter(x => x !== row);
            }

            save();
            renderCart();

        }

    }


    /* EDIT PRODUCT */

    if (d.edit && page === "admin") {

        const p = products.find(x => x.id === d.edit);

        if (!p) return;

        $("#edit-id").value = p.id;
        $("#admin-name").value = p.name;
        $("#admin-category").value = p.category;
        $("#admin-price").value = p.price;
        $("#admin-stock").value = p.stock ?? 0;
        $("#admin-upload").value = "";
        $("#admin-image").value = p.image;
        $("#admin-description").value = p.description;

        $("#admin-form-title").textContent = "Edit Product";

        $("#admin-name").focus();

    }


    /* HIDE OR SHOW PRODUCT */

    if (d.active && page === "admin") {

        const p = products.find(x => x.id === d.active);

        if (!p) return;

        const next = products.map(x =>
            x.id === p.id ? {...x, active: !x.active} : x
        );

        if (!savePreview("catalogue", next)) return;

        products = next;

        if (p.active) {
            cart = cart.filter(x => x.id !== p.id);
            wishlist = wishlist.filter(x => x !== p.id);
        }

        save();
        renderAdmin();

        toast("Preview catalogue updated");

    }

});


/* MOBILE NAVIGATION */

$("#mobile-menu")?.addEventListener("click", event => {

    const expanded = $(".navigation").classList.toggle("open");

    event.currentTarget.setAttribute("aria-expanded", String(expanded));

});

$(".dropdown-button")?.addEventListener("click", event => {

    const expanded = $(".dropdown").classList.toggle("open");

    event.currentTarget.setAttribute("aria-expanded", String(expanded));

});

document.addEventListener("click", event => {

    if (!event.target.closest(".dropdown")) {

        $(".dropdown")?.classList.remove("open");

        $(".dropdown-button")?.setAttribute(
            "aria-expanded", "false"
        );

    }

});

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        $(".dropdown")?.classList.remove("open");
        $(".navigation")?.classList.remove("open");

        $(".dropdown-button")?.setAttribute("aria-expanded", "false");
        $("#mobile-menu")?.setAttribute("aria-expanded", "false");

    }

});


/* NEWSLETTER AND CONTACT */

$$(".newsletter-form, .preview-form").forEach(form => {

    form.addEventListener("submit", event => {

        event.preventDefault();

        toast("Design preview — this form is not connected.");

    });

});


/* PAGE INITIALIZATION */

$("#sort")?.addEventListener("change", loadGrid);

if (page === "search") {

    $("#search-query").value = params.get("q") || "";

    $("#search-form").addEventListener("submit", event => {

        event.preventDefault();

        loadGrid();

    });

}

if (["catalogue", "wishlist", "search"].includes(page)) {
    loadGrid();
}

if (page === "product") {
    renderDetail();
}

if (page === "cart") {
    renderCart();
}

if (page === "checkout") {

    const cityInput = $('input[autocomplete="address-level1"]');

    if (cityInput) cityInput.autocomplete = "address-level2";

    renderCheckout();

    $("#checkout-form").addEventListener("submit", event => {

        event.preventDefault();

        toast("Online payment is not connected. No order was placed.");

    });

}


/* CUSTOMER LOGIN AND DEMO ADMIN LOGIN */

if (page === "account") {

    $$(".tab").forEach(tab => {

        tab.addEventListener("click", () => {

            $$(".tab").forEach(x =>
                x.classList.toggle("selected", x === tab)
            );

            $("#email-form").hidden = tab.dataset.tab !== "email";
            $("#phone-form").hidden = tab.dataset.tab !== "phone";

            $("#login-message").textContent = "";

        });

    });

    let signup = false;

    $("#account-switch").addEventListener("click", () => {

        signup = !signup;

        $("#account-title").textContent =
            signup ? "Create an account" : "Sign in";

        $("#account-submit").textContent =
            signup ? "Create account" : "Sign in";

        $("#account-switch").textContent =
            signup
                ? "Already have an account? Sign in"
                : "New here? Create an account";

        $("#login-name").type = signup ? "email" : "text";

        $("#login-password").autocomplete =
            signup ? "new-password" : "current-password";

        $("#login-message").textContent = "";

    });


    /* DEMO OWNER ACCESS */

    $("#email-form").addEventListener("submit", event => {

        event.preventDefault();

        const name = $("#login-name").value.trim();
        const password = $("#login-password").value;

        if (
            !signup &&
            name === DEMO_OWNER &&
            password === DEMO_PASSWORD
        ) {

            try {

                sessionStorage.setItem("iyara-demo-admin", "yes");

                location.replace("index.html?page=admin");

            } catch {

                $("#login-message").textContent =
                    "Please enable browser storage.";

            }

        } else {

            $("#login-message").textContent =
                "Sign-in is unavailable. Customer accounts are not connected yet.";

        }

        $("#login-password").value = "";

    });


    /* CUSTOMER PHONE OTP */

    $("#phone-form").addEventListener("submit", event => {

        event.preventDefault();

        toast("Phone OTP is not connected yet.");

    });

}


/* UPLOAD AND COMPRESS PHOTOGRAPHS */

async function uploadPhoto(file) {

    if (!file) return "";

    if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 10 * 1024 * 1024
    ) {

        throw new Error(
            "Choose a JPG, PNG or WebP photo under 10 MB."
        );

    }

    const url = URL.createObjectURL(file);

    try {

        const image = new Image();

        image.src = url;

        await image.decode();

        const scale = Math.min(
            1, 900 / Math.max(image.width, image.height)
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));

        const ctx = canvas.getContext("2d");

        ctx.fillStyle = "#fff";

        ctx.fillRect(
            0, 0, canvas.width, canvas.height
        );

        ctx.drawImage(
            image, 0, 0, canvas.width, canvas.height
        );

        return canvas.toDataURL("image/jpeg", 0.72);

    } finally {

        URL.revokeObjectURL(url);

    }

}


/* SAVE ADMIN PREVIEW DATA */

function savePreview(key, value) {

    if (storage.write(key, value)) {
        return true;
    }

    toast("Browser storage is full or unavailable. Try a smaller photo.");

    return false;

}


/* ADMIN DASHBOARD FUNCTIONALITY */

if (page === "admin") {

    /* ADMIN LOGOUT */

    $("#admin-signout").addEventListener("click", () => {

        sessionStorage.removeItem("iyara-demo-admin");

        location.replace("index.html?page=account");

    });

    window.addEventListener("pageshow", () => {

        if (!hasDemoAccess()) {
            location.replace("index.html?page=account");
        }

    });


    /* CANCEL PRODUCT EDIT */

    $("#admin-clear").addEventListener("click", clearAdmin);


    /* ADD AND SAVE PRODUCTS */

    $("#admin-form").addEventListener("submit", async event => {

        event.preventDefault();

        const id = $("#edit-id").value;

        const p = products.find(x => x.id === id);

        const name = $("#admin-name").value.trim();

        const category = $("#admin-category").value;

        const price = Number($("#admin-price").value);

        const stock = Number($("#admin-stock").value);

        let image = $("#admin-image").value.trim();

        try {

            if ($("#admin-upload").files[0]) {

                image = await uploadPhoto(
                    $("#admin-upload").files[0]
                );

            }

            if (
                !name ||
                !allowedCategories.includes(category) ||
                !Number.isFinite(price) ||
                price < 1 ||
                !Number.isInteger(stock) ||
                stock < 0 ||
                (image && !safeImage(image))
            ) {

                toast("Please check the product fields.");

                return;

            }

            const data = {

                id: id || "demo-" + Date.now(),

                name,
                category,
                price,
                stock,
                image,

                description:
                    $("#admin-description").value.trim(),

                active: p?.active ?? true

            };

            const next = p

                ? products.map(x => x.id === id ? data : x)

                : [...products, data];

            if (!savePreview("catalogue", next)) return;

            products = next;

            clearAdmin();

            renderAdmin();

            toast("Product saved in this browser.");

        } catch (err) {

            toast(err.message || "Photo could not be read.");

        }

    });


    /* WEBSITE PHOTO MANAGEMENT */

    const loadPhotoField = () => {

        const key = $("#photo-key").value;

        $("#site-image").value = sitePhotos[key] || "";

        $("#site-upload").value = "";

    };

    $("#photo-key").addEventListener("change", loadPhotoField);

    loadPhotoField();


    /* SAVE WEBSITE PHOTOGRAPHS */

    $("#photo-form").addEventListener("submit", async event => {

        event.preventDefault();

        try {

            const key = $("#photo-key").value;

            const file = $("#site-upload").files[0];

            const image = file

                ? await uploadPhoto(file)

                : $("#site-image").value.trim();

            if (!image || !safeImage(image)) {

                toast("Choose a valid photo or image URL.");

                return;

            }

            const next = {

                ...sitePhotos,

                [key]: image

            };

            if (!savePreview("site-photos", next)) return;

            Object.assign(sitePhotos, next);

            loadPhotoField();

            toast("Photo saved. Open View Store to see it.");

        } catch (err) {

            toast(err.message || "Photo could not be read.");

        }

    });


    /* RESTORE ORIGINAL PHOTO */

    $("#photo-reset").addEventListener("click", () => {

        const key = $("#photo-key").value;

        const next = {...sitePhotos};

        delete next[key];

        if (!savePreview("site-photos", next)) return;

        delete sitePhotos[key];

        loadPhotoField();

        toast("Original photo restored.");

    });


    /* BANNER AND OFFER MANAGEMENT */

    $("#admin-announcement").value =
        bannerSettings.announcement ||
        "✦ Free Shipping on Orders Above ₹999 ✦";

    $("#admin-offer").value =
        bannerSettings.offer ||
        "Get 10% OFF on your first order";

    $("#banner-form").addEventListener("submit", event => {

        event.preventDefault();

        const next = {

            announcement:
                $("#admin-announcement").value.trim(),

            offer:
                $("#admin-offer").value.trim()

        };

        if (!next.announcement || !next.offer) return;

        if (!savePreview("banners", next)) return;

        $(".announcement-main").textContent = next.announcement;

        Object.assign(bannerSettings, next);

        toast("Banner saved. Open View Store to see it.");

    });


    renderAdmin();

}

save();