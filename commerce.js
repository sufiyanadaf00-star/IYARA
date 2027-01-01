
"use strict";

/* ========================================
   IYARA LUXE — BUSINESS MANAGEMENT
======================================== */

const cn = x => Number(x || 0);

const todayIST = () => new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
}).format(new Date());

const states = [
    "01 Jammu and Kashmir", "02 Himachal Pradesh",
    "03 Punjab", "04 Chandigarh", "05 Uttarakhand",
    "06 Haryana", "07 Delhi", "08 Rajasthan",
    "09 Uttar Pradesh", "10 Bihar", "11 Sikkim",
    "12 Arunachal Pradesh", "13 Nagaland", "14 Manipur",
    "15 Mizoram", "16 Tripura", "17 Meghalaya",
    "18 Assam", "19 West Bengal", "20 Jharkhand",
    "21 Odisha", "22 Chhattisgarh", "23 Madhya Pradesh",
    "24 Gujarat", "26 Dadra and Nagar Haveli and Daman and Diu",
    "27 Maharashtra", "29 Karnataka", "30 Goa",
    "31 Lakshadweep", "32 Kerala", "33 Tamil Nadu",
    "34 Puducherry", "35 Andaman and Nicobar Islands",
    "36 Telangana", "37 Andhra Pradesh", "38 Ladakh"
];

const stateOptions = (value, code = false) => states.map(s => {
    const v = code ? s.slice(0, 2) : s;

    return `<option value="${e(v)}"
        ${v === value ? "selected" : ""}>
        ${e(s.slice(3))}
        </option>`;
}).join("");

const fmtDate = d => d
    ? new Date(d).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata"
    })
    : "—";

const datePart = d => d
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date(d))
    : "";

const keyUUID = () => crypto.randomUUID();

const orderCode = o =>
    o.invoice_no || "IY-" + o.id.slice(0, 8).toUpperCase();

const statusLabel = x => String(x || "").replaceAll("_", " ");

const bad = message =>
    `<p class="commerce-error" role="alert">${e(message)}</p>`;

const field = (name, label, type = "text", value = "", attrs = "") =>
    `<label>${e(label)}
        <input name="${e(name)}"
               type="${e(type)}"
               value="${e(value ?? "")}" ${attrs}>
    </label>`;

const textField = (name, label, value = "", attrs = "") =>
    `<label>${e(label)}
        <textarea name="${e(name)}" ${attrs}>${e(value ?? "")}</textarea>
    </label>`;

const opt = (items, value) => items.map(([id, name]) =>
    `<option value="${e(id)}" ${id === value ? "selected" : ""}>
        ${e(name)}
    </option>`
).join("");

const btn = (title, attrs = "") =>
    `<button type="button" class="button outline small-btn" ${attrs}>
        ${e(title)}
    </button>`;

function table(headers, rows) {
    return `
        <div class="commerce-table-scroll">
            <table class="commerce-table">
                <thead>
                    <tr>
                        ${headers.map(h => `<th scope="col">${e(h)}</th>`).join("")}
                    </tr>
                </thead>
                <tbody>
                    ${rows.length
                        ? rows.map(row =>
                            "<tr>" +
                            row.map(cell => `<td>${cell}</td>`).join("") +
                            "</tr>"
                        ).join("")
                        : `<tr><td colspan="${headers.length}">
                            No records yet.
                           </td></tr>`}
                </tbody>
            </table>
        </div>`;
}

async function rpcCommerce(name, args = {}) {
    if (!db) throw new Error("Backend is not connected.");

    const { data, error } = await db.rpc(name, args);

    if (error) throw new Error(error.message);

    return data;
}

async function payApi(body) {
    const { data, error } = await db.functions.invoke("iyara-pay", { body });

    if (error) {
        let detail = "Payment service unavailable. Check your orders before retrying.";

        try {
            const payload = await error.context?.json();
            detail = payload?.error || detail;
        } catch {}

        throw new Error(detail);
    }

    if (data?.error) throw new Error(data.error);

    return data;
}

function loadExternal(url, available) {
    return new Promise((resolve, reject) => {
        if (available()) {
            resolve();
            return;
        }

        const el = document.createElement("script");

        el.src = url;
        el.async = true;

        const timer = setTimeout(() => {
            el.remove();
            reject(new Error("Unable to load external library."));
        }, 18000);

        el.onload = () => {
            clearTimeout(timer);

            if (available()) resolve();
            else reject(new Error("External library unavailable."));
        };

        el.onerror = () => {
            clearTimeout(timer);
            reject(new Error("External library failed to load."));
        };

        document.head.append(el);
    });
}

/* FORM HANDLING */

function bindForm(selector, handler, onSuccess) {
    const form = $(selector);

    if (!form) return;

    form.onsubmit = async event => {
        event.preventDefault();

        const submit = form.querySelector(
            '[type="submit"],button:not([type])'
        );

        if (submit?.disabled) return;

        if (submit) submit.disabled = true;

        const values = Object.fromEntries(new FormData(form));
        const message = form.querySelector(".form-message");

        if (message) message.textContent = "";

        try {
            await handler(values, form);

            if (onSuccess) await onSuccess();
            else toast("Saved successfully.");

        } catch (error) {
            if (message) message.textContent = error.message;
            else toast(error.message);

        } finally {
            if (submit?.isConnected) submit.disabled = false;
        }
    };
}

const formEnd = (title = "Save") =>
    `<button type="submit" class="button">${e(title)}</button>
     <p class="form-message" role="status"></p>`;

/* ADMIN DASHBOARD NAVIGATION */

const tabLinks = [
    ["overview", "Overview"],
    ["catalogue", "Products & Photos"],
    ["inventory", "Inventory"],
    ["orders", "Orders & Shipping"],
    ["finance", "Profit & Expenses"],
    ["partners", "Partnership"],
    ["reports", "Reports"],
    ["settings", "Business Settings"]
];

let snapshot = null;
let adminTab = params.get("tab") || "overview";

const fromDefault = () => todayIST().slice(0, 7) + "-01";

let fromDate = params.get("from") || fromDefault();
let toDate = params.get("to") || todayIST();

if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) fromDate = fromDefault();
if (!/^\d{4}-\d{2}-\d{2}$/.test(toDate)) toDate = todayIST();

const adminLink = tab =>
    "?page=admin&tab=" + encodeURIComponent(tab) +
    "&from=" + encodeURIComponent(fromDate) +
    "&to=" + encodeURIComponent(toDate);

const navAdmin = () =>
    `<nav class="business-tabs" aria-label="Admin dashboard">
        ${tabLinks.map(([id, label]) =>
            `<a href="${adminLink(id)}"
                 class="${id === adminTab ? "selected" : ""}">
                 ${e(label)}
            </a>`
        ).join("")}
    </nav>`;

const rangeForm = () =>
    `<form id="range-form" class="date-range">
        ${field("from", "From", "date", fromDate, "required")}
        ${field("to", "To", "date", toDate, "required")}
        <button type="submit" class="button">Apply Dates</button>
    </form>`;

function renderAdmin() {
    if (!isOwner()) {
        renderAccount();
        return;
    }

    if (adminTab === "catalogue") {
        renderCatalogueAdmin();

        const nav = document.createElement("div");

        nav.className = "admin-catalogue-nav";
        nav.innerHTML = navAdmin();

        main.prepend(nav);

        return;
    }

    if (!tabLinks.some(t => t[0] === adminTab)) {
        adminTab = "overview";
    }

    main.innerHTML = pageHeader("IYARA LUXE — Admin") +
        `<section class="page-section commerce-shell">

            <div class="commerce-title">

                <div>
                    <h2>Business Management</h2>
                    <p class="muted">${e(authUser.email)}</p>
                </div>

                <div class="commerce-actions">
                    <a href="index.html" class="button outline">View Store</a>
                    <button id="business-signout" class="button">Sign Out</button>
                </div>

            </div>

            ${navAdmin()}
            ${rangeForm()}

            <div id="business-content" aria-live="polite">
                <p>Loading business data...</p>
            </div>

        </section>`;

    $("#business-signout").onclick = signOut;

    $("#range-form").onsubmit = event => {
        event.preventDefault();

        const f = new FormData(event.currentTarget);

        if (f.get("from") > f.get("to")) {
            toast("Choose a valid date range.");
            return;
        }

        fromDate = f.get("from");
        toDate = f.get("to");

        location.href = adminLink(adminTab);
    };

    refreshBusiness();
}

async function refreshBusiness() {
    const node = $("#business-content");

    if (!node || !isOwner()) return;

    try {
        snapshot = await rpcCommerce("admin_snapshot", {
            p_from: fromDate,
            p_to: toDate
        });

        if (!node.isConnected || !isOwner()) return;

        const views = {
            overview: adminOverview,
            inventory: adminInventory,
            orders: adminOrders,
            finance: adminFinance,
            partners: adminPartners,
            reports: adminReports,
            settings: adminSettings
        };

        views[adminTab](node, snapshot);

    } catch (error) {
        node.innerHTML = bad(
            "Backend not ready or data unavailable: " + error.message
        );
    }
}

/* PROFIT CALCULATION */

const periodOrders = s => s.orders.filter(o => {
    const date = datePart(o.paid_at || o.created_at);

    return date >= fromDate && date <= toDate;
});

const hasCosts = o =>
    ["package_cost", "delivery_cost", "payment_fee", "extra_cost"]
        .every(key => o[key] !== null && o[key] !== undefined);

const costs = o =>
    cn(o.package_cost) +
    cn(o.delivery_cost) +
    cn(o.payment_fee) +
    cn(o.extra_cost);

function profitOf(o) {
    const acquisition = o.stock_released
        ? 0
        : o.items.reduce((sum, i) => sum + cn(i.cost), 0);

    return cn(o.total)
        - cn(o.refund_amount)
        - (o.payment_status === "refunded" ? 0 : cn(o.tax))
        - acquisition
        - costs(o);
}

function reportStats(s) {
    const orders = periodOrders(s).filter(o =>
        o.payment_mode === "live" && o.paid_at
    );

    const paid = orders.filter(o =>
        ["paid", "refunded"].includes(o.payment_status)
    );

    const review = orders.filter(o =>
        !["paid", "refunded"].includes(o.payment_status)
    );

    const incomplete = paid.filter(o => !hasCosts(o));

    const revenue = orders.reduce((sum, o) =>
        sum + cn(o.total) - cn(o.refund_amount), 0
    );

    const expenses = s.expenses.reduce(
        (sum, x) => sum + cn(x.amount), 0
    );

    const damage = s.inventory.reduce(
        (sum, x) => sum + cn(x.damage_value), 0
    );

    return {
        orders,
        paid,
        review,
        incomplete,
        revenue,
        expenses,
        damage,
        profit: paid.reduce((sum, o) => sum + profitOf(o), 0)
            - expenses - damage,
        complete: !review.length && !incomplete.length
    };
}

const metrics = entries =>
    `<div class="commerce-metrics">
        ${entries.map(([label, value, note]) =>
            `<div class="panel metric">
                <p>${e(label)}</p>
                <strong>${e(value)}</strong>
                ${note ? `<small>${e(note)}</small>` : ""}
            </div>`
        ).join("")}
    </div>`;

const picture = p =>
    `<div class="small-photo">
        ${safeImage(p.image)
            ? `<img src="${e(safeImage(p.image))}" alt="${e(p.name)}">`
            : "<span>No photo</span>"}
    </div>`;

/* ADMIN OVERVIEW */

function adminOverview(node, s) {
    const r = reportStats(s);
    const a = s.analytics || {};

    node.innerHTML = metrics([
        ["Browser sessions", a.sessions || 0, "Opted-in sessions only"],
        ["Product views", a.views || 0, "Deduplicated product interests"],
        ["Add to bag", a.carts || 0],
        ["Checkout visits", a.checkouts || 0],
        ["Conversion rate", a.sessions
            ? ((cn(a.converted_sessions) / a.sessions) * 100).toFixed(1) + "%"
            : "—", "Opt-in live payment sessions"],
        ["Live captured orders", r.orders.length],
        ["Net sales collections", money(r.revenue), "After recorded refunds"],
        ["Available pieces", s.inventory.reduce((sum, x) => sum + cn(x.stock), 0)],
        ["Operating profit", r.complete ? money(r.profit) : "Incomplete"]
    ]) +

    `<div class="commerce-columns">

        <section class="panel">
            <h2>Order Status</h2>
            ${table(
                ["Status", "Orders"],
                ["pending", "paid", "packed", "shipped", "delivered", "refund_review"]
                    .map(status => [
                        e(statusLabel(status)),
                        s.orders.filter(o => o.status === status).length
                    ])
            )}
        </section>

        <section class="panel">
            <h2>Low Stock Alerts</h2>
            ${table(
                ["Product", "Available"],
                s.inventory.filter(p => p.stock < 4)
                    .map(p => [picture(p) + e(p.name), e(p.stock)])
            )}
        </section>

    </div>

    <section class="panel">
        <h2>Traffic Sources</h2>
        ${table(
            ["Source", "Sessions"],
            s.sources.map(x => [e(x.source || "direct"), e(x.sessions)])
        )}
        <p class="muted">Optional analytics do not identify individual visitors.</p>
    </section>`;
}

/* INVENTORY MANAGEMENT */

function adminInventory(node, s) {
    const productsOptions = s.inventory.map(p =>
        `<option value="${e(p.id)}">${e(p.name)}</option>`
    ).join("");

    node.innerHTML = `
        <div class="commerce-columns">

            <form class="panel form-panel" id="purchase-form">

                <h2>Record Purchase / Opening Stock</h2>

                <label>Product
                    <select name="id" required>
                        ${productsOptions}
                    </select>
                </label>

                ${field("qty", "Quantity purchased", "number", "",
                    "min=1 max=100000 step=1 required")}

                ${field("price", "Purchase cost per piece (₹)", "number", "",
                    "min=0 step=0.01 required")}

                ${field("landed", "Total inbound shipping / purchase expense (₹)",
                    "number", "0", "min=0 step=0.01 required")}

                ${field("memo", "Supplier / invoice reference", "text", "",
                    "maxlength=300")}

                ${formEnd("Record Purchase")}

                <p class="muted">
                    Purchase cost uses weighted-average stock valuation.
                    Exclude recoverable tax where applicable.
                </p>

            </form>

            <form class="panel form-panel" id="damage-form">

                <h2>Damaged / Lost Stock</h2>

                <label>Product
                    <select name="id" required>
                        ${productsOptions}
                    </select>
                </label>

                ${field("qty", "Unsellable pieces", "number", "",
                    "min=1 step=1 required")}

                ${field("memo", "Reason", "text", "",
                    "maxlength=300 required")}

                ${formEnd("Record Loss")}

            </form>

        </div>

        <section class="panel">

            <h2>Inventory Register</h2>

            ${table(
                [
                    "Product",
                    "Selling Price",
                    "Purchased",
                    "Reserved",
                    "Sold Live",
                    "Sold Test",
                    "Remaining",
                    "Average Cost",
                    "Purchase Value",
                    "Remaining Value"
                ],

                s.inventory.map(p => [
                    picture(p) + e(p.name),
                    (p.price == null ? "Price pending" : money(p.price)),
                    e(p.purchased),
                    e(p.reserved),
                    e(p.sold),
                    e(p.sold_test),
                    e(p.stock),
                    p.stock ? money(cn(p.value) / p.stock) : "—",
                    money(p.purchase_value),
                    money(p.value)
                ])
            )}

            <p class="muted">
                Test purchases are not included in live sales.
                Reserved inventory is excluded from available stock.
            </p>

        </section>

        <form class="panel form-panel" id="tax-form">

            <h2>Product Tax Details</h2>

            <label>Product
                <select name="id" required>
                    ${s.inventory.map(p =>
                        `<option value="${e(p.id)}"
                            data-hsn="${e(p.hsn)}"
                            data-rate="${e(p.gst_rate ?? "")}">
                            ${e(p.name)}
                        </option>`
                    ).join("")}
                </select>
            </label>

            ${field("hsn", "HSN code", "text", "",
                "pattern=[0-9]{4,8} required")}

            ${field("rate", "Accountant-confirmed GST rate (%)", "number", "",
                "min=0 max=100 step=0.01 required")}

            ${formEnd("Save Tax Details")}

        </form>`;

    bindForm("#purchase-form", f =>
        rpcCommerce("admin_purchase", {
            p_id: f.id,
            p_qty: Number(f.qty),
            p_unit_cost: Number(f.price),
            p_landed_cost: Number(f.landed),
            p_memo: f.memo
        }),
        async () => {
            await loadCatalogue();
            await refreshBusiness();
            toast("Purchase recorded.");
        }
    );

    bindForm("#damage-form", f =>
        rpcCommerce("admin_damage", {
            p_id: f.id,
            p_qty: Number(f.qty),
            p_memo: f.memo
        }),
        async () => {
            await loadCatalogue();
            await refreshBusiness();
            toast("Stock loss recorded.");
        }
    );

    const tax = $("#tax-form");

    function fillTax() {
        const x = tax.elements.id.selectedOptions[0];

        tax.elements.hsn.value = x?.dataset.hsn || "";
        tax.elements.rate.value = x?.dataset.rate || "";
    }

    tax.elements.id.onchange = fillTax;
    fillTax();

    bindForm("#tax-form", f =>
        rpcCommerce("admin_product_tax", {
            p_id: f.id,
            p_hsn: f.hsn,
            p_rate: Number(f.rate)
        }),
        refreshBusiness
    );
}

/* INVOICES AND SHIPPING DOCUMENT BUTTONS */

function docButtons(o) {
    const id = e(o.id);

    if (o.payment_status !== "paid") {
        return o.invoice_no
            ? btn("Original Invoice PDF", `data-doc="invoice" data-order="${id}"`)
            : "";
    }

    return `<div class="commerce-actions">
        ${o.invoice_no
            ? btn("Invoice PDF", `data-doc="invoice" data-order="${id}"`)
            : ""}
        ${btn("Address Label", `data-doc="label" data-order="${id}"`)}
        ${btn("Packing Slip", `data-doc="packing" data-order="${id}"`)}
    </div>`;
}

/* ORDER CARD */

function orderContent(o, admin = false) {
    const id = e(o.id);
    const paid = o.payment_status === "paid";

    return `
        <article class="panel order-card">

            <div class="order-top">

                <div>
                    <h3>${e(orderCode(o))}</h3>
                    <small>
                        ${e(fmtDate(o.created_at))} ·
                        ${e(o.payment_mode.toUpperCase())}
                    </small>
                </div>

                <span class="status-pill">
                    ${e(statusLabel(o.status))} /
                    ${e(statusLabel(o.payment_status))}
                </span>

                <strong>${money(o.total)}</strong>

            </div>

            <div class="order-lines">

                ${o.items.map(i => `
                    <div>
                        ${picture(i)}
                        <span>${e(i.name)} × ${e(i.qty)}</span>
                        <span>${money(cn(i.price) * i.qty)}</span>
                    </div>`
                ).join("")}

            </div>

            <p>
                Shipping: ${money(o.shipping)} ·
                Included tax: ${money(o.tax)}
                ${cn(o.refund_amount) > 0
                    ? " · Refunded: " + money(o.refund_amount)
                    : ""}
            </p>

            <div class="order-address">

                <strong>Delivery Address</strong>
                <div>${e(o.name)}</div>
                <div>${e(o.address)}</div>
                <div>${e(o.city)}, ${e(o.state.slice(3))} — ${e(o.pin)}</div>
                <div>${e(o.phone)}</div>
                ${admin ? `<div>${e(o.email)}</div>` : ""}

            </div>

            ${o.tracking
                ? `<p><strong>${e(o.carrier)}</strong> tracking: ${e(o.tracking)}</p>`
                : ""}

            ${admin
                ? docButtons(o)
                : o.invoice_no
                    ? btn("Download Invoice PDF",
                        `data-doc="invoice" data-order="${id}"`)
                    : ""}

            <div class="commerce-actions">

                ${o.status === "pending" && !admin
                    ? btn("Resume Payment", `data-pay-resume="${id}"`)
                    : ""}

                ${o.provider_order
                    ? btn("Check Payment / Refund Status", `data-pay-sync="${id}"`)
                    : ""}

            </div>

            ${admin ? `

                <div class="commerce-actions">

                    ${o.status === "pending"
                        ? btn("Cancel Reservation",
                            `data-transition="cancel_pending" data-order="${id}"`)
                        : ""}

                    ${paid && o.status === "paid"
                        ? btn("Mark Packed",
                            `data-transition="packed" data-order="${id}"`)
                        : ""}

                    ${o.status === "shipped"
                        ? btn("Mark Delivered",
                            `data-transition="delivered" data-order="${id}"`)
                        : ""}

                    ${o.status === "refunded" && !o.stock_released
                        ? btn("Restock Returned Goods",
                            `data-transition="return_to_stock" data-order="${id}"`)
                        : ""}

                </div>

                ${paid && ["paid", "packed"].includes(o.status) ? `
                    <form class="order-form form-panel" data-ship="${id}">

                        ${field("carrier", "Courier", "text", "",
                            "required maxlength=60")}

                        ${field("tracking", "Official AWB / tracking number", "text", "",
                            "required maxlength=100")}

                        ${formEnd("Mark Shipped")}

                    </form>` : ""}

                ${o.provider_payment ? `
                    <details>

                        <summary>Actual Fulfilment Expenses</summary>

                        <form class="order-form form-panel" data-cost="${id}">

                            ${field("pack", "Packaging (₹)", "number", o.package_cost,
                                "required min=0 step=0.01")}

                            ${field("ship", "Actual courier paid (₹)", "number", o.delivery_cost,
                                "required min=0 step=0.01")}

                            ${field("fee", "Payment gateway charge (₹)", "number", o.payment_fee,
                                "required min=0 step=0.01")}

                            ${field("extra", "Other order expenses (₹)", "number", o.extra_cost,
                                "required min=0 step=0.01")}

                            ${formEnd("Save Actual Costs")}

                        </form>

                    </details>` : ""}

                ${["refund_required", "partial_refund"].includes(o.payment_status)
                    ? bad("Refund review required. Do not dispatch. Verify the payment provider status.")
                    : ""}

            ` : ""}

        </article>`;
}

/* ADMIN ORDERS */

function adminOrders(node, s) {
    node.innerHTML = `
        <section class="panel">

            <h2>Orders & Shipping</h2>

            <p class="muted">
                Dispatch only after verified captured payment.
                Initiate refunds in the payment provider dashboard
                and synchronize confirmed status here.
            </p>

            <div class="commerce-filter">

                <label>Search orders
                    <input id="order-search"
                        placeholder="Order number, customer or tracking">
                </label>

                <label>Filter
                    <select id="order-filter">

                        ${opt([
                            ["all", "All"],
                            ["pending", "Pending"],
                            ["paid", "Paid"],
                            ["packed", "Packed"],
                            ["shipped", "Shipped"],
                            ["delivered", "Delivered"],
                            ["refund_review", "Refund Review"],
                            ["refunded", "Refunded"],
                            ["cancelled", "Cancelled"]
                        ], "all")}

                    </select>
                </label>

            </div>

        </section>

        <div id="order-list"></div>`;

    function redraw() {
        const query = $("#order-search").value.toLowerCase();
        const status = $("#order-filter").value;

        const orders = s.orders.filter(o =>
            (status === "all" || o.status === status) &&
            [orderCode(o), o.name, o.email, o.tracking]
                .join(" ").toLowerCase().includes(query)
        );

        $("#order-list").innerHTML = orders.length
            ? orders.map(o => orderContent(o, true)).join("")
            : '<p class="panel">No matching orders.</p>';

        bindOrderHandlers(orders, true, refreshBusiness);
    }

    $("#order-search").oninput = redraw;
    $("#order-filter").onchange = redraw;

    redraw();
}

function bindOrderHandlers(orders, admin, refresh) {
    const byId = id => orders.find(o => o.id === id);

    $$("[data-doc]").forEach(b => {
        b.onclick = async () => {
            b.disabled = true;

            try {
                await downloadDocument(
                    byId(b.dataset.order),
                    b.dataset.doc
                );

            } catch (error) {
                toast(error.message);

            } finally {
                b.disabled = false;
            }
        };
    });

    $$("[data-pay-sync]").forEach(b => {
        b.onclick = async () => {
            b.disabled = true;

            try {
                const result = await payApi({
                    action: "sync",
                    id: b.dataset.paySync
                });

                toast("Provider status: " + statusLabel(result.status));

                await refresh();

            } catch (error) {
                toast(error.message);

            } finally {
                b.disabled = false;
            }
        };
    });

    $$("[data-pay-resume]").forEach(b => {
        b.onclick = async () => {
            b.disabled = true;

            try {
                const result = await payApi({
                    action: "resume",
                    id: b.dataset.payResume
                });

                await openProvider(result, refresh);

            } catch (error) {
                toast(error.message);

            } finally {
                b.disabled = false;
            }
        };
    });

    if (!admin) return;

    $$("[data-transition]").forEach(b => {
        b.onclick = async () => {
            const action = b.dataset.transition;

            if (action === "return_to_stock" &&
                !confirm("Confirm all returned pieces are physically received and sellable.")) {
                return;
            }

            if (action === "cancel_pending" &&
                !confirm("Release the stock reservation? Any late payment will require review.")) {
                return;
            }

            b.disabled = true;

            try {
                await rpcCommerce("admin_update_order", {
                    p_id: b.dataset.order,
                    p_action: action
                });

                await refresh();
                toast("Order updated.");

            } catch (error) {
                toast(error.message);

            } finally {
                b.disabled = false;
            }
        };
    });

    $$("[data-ship]").forEach(form => {
        form.onsubmit = async event => {
            event.preventDefault();

            const f = new FormData(form);
            const b = form.querySelector("button");

            b.disabled = true;

            try {
                await rpcCommerce("admin_update_order", {
                    p_id: form.dataset.ship,
                    p_action: "shipped",
                    p_tracking: f.get("tracking"),
                    p_carrier: f.get("carrier")
                });

                await refresh();
                toast("Shipment recorded.");

            } catch (error) {
                form.querySelector(".form-message").textContent = error.message;

            } finally {
                b.disabled = false;
            }
        };
    });

    $$("[data-cost]").forEach(form => {
        form.onsubmit = async event => {
            event.preventDefault();

            const f = new FormData(form);
            const b = form.querySelector("button");

            b.disabled = true;

            try {
                await rpcCommerce("admin_order_costs", {
                    p_id: form.dataset.cost,
                    p_pack: Number(f.get("pack")),
                    p_ship: Number(f.get("ship")),
                    p_fee: Number(f.get("fee")),
                    p_extra: Number(f.get("extra"))
                });

                await refresh();
                toast("Actual expenses saved.");

            } catch (error) {
                form.querySelector(".form-message").textContent = error.message;

            } finally {
                b.disabled = false;
            }
        };
    });
}

/* PRODUCT-WISE PROFIT */

function productReport(s, r) {
    const out = new Map(s.inventory.map(p => [
        p.id,
        {
            p,
            pieces: 0,
            sales: 0,
            cost: 0,
            expense: 0,
            profit: 0,
            pending: false
        }
    ]));

    for (const o of r.paid) {
        for (const i of o.items) {
            const v = out.get(i.product_id);

            if (!v) continue;

            const share =
                cn(i.price) * i.qty / Math.max(1, cn(o.subtotal));

            const refunded = o.payment_status === "refunded";

            const shippingTax = cn(o.tax)
                - o.items.reduce((sum, x) => sum + cn(x.tax), 0);

            const income = refunded
                ? 0
                : cn(i.price) * i.qty - cn(i.tax)
                    + (cn(o.shipping) - shippingTax) * share;

            const acquisition = o.stock_released ? 0 : cn(i.cost);

            v.pieces += refunded ? 0 : i.qty;
            v.sales += income;
            v.cost += acquisition;
            v.expense += costs(o) * share;
            v.profit += income - acquisition - costs(o) * share;

            if (!hasCosts(o)) v.pending = true;
        }
    }

    for (const o of r.review) {
        for (const i of o.items) {
            const v = out.get(i.product_id);

            if (v) v.pending = true;
        }
    }

    return [...out.values()];
}

/* FINANCE DASHBOARD */

function adminFinance(node, s) {
    const r = reportStats(s);
    const productData = productReport(s, r);

    node.innerHTML = metrics([
        ["Net Collection", money(r.revenue)],
        ["General Expenses", money(r.expenses)],
        ["Inventory Loss", money(r.damage)],
        ["Operating Profit", r.complete ? money(r.profit) : "Not final",
            r.complete
                ? "Before income tax"
                : `${r.incomplete.length} orders missing costs; ${r.review.length} refund reviews`]
    ]) +

    `<section class="panel">

        <h2>Product-wise Profitability</h2>

        ${table(
            [
                "Product",
                "Pieces Sold",
                "Net Revenue",
                "Purchase Cost",
                "Order Expenses",
                "Profit Contribution"
            ],

            productData.map(x => [
                picture(x.p) + e(x.p.name),
                e(x.pieces),
                money(x.sales),
                money(x.cost),
                money(x.expense),
                x.pending ? "Incomplete" : money(x.profit)
            ])
        )}

        <p class="muted">
            Shared packaging, shipping and payment fees are allocated
            according to each product's share of the order value.
            Included GST is deducted. General business overhead is
            deducted separately from overall profit.
        </p>

    </section>

    <div class="commerce-columns">

        <form class="panel form-panel" id="expense-form">

            <h2>Record Business Expense</h2>

            <label>Category
                <select name="kind">

                    ${opt([
                        ["Advertising", "Advertising"],
                        ["Software", "Software"],
                        ["Rent", "Rent"],
                        ["Office", "Office"],
                        ["Other", "Other"]
                    ], "Advertising")}

                </select>
            </label>

            ${field("amount", "Amount (₹)", "number", "",
                "min=0.01 step=0.01 required")}

            ${field("date", "Date", "date", todayIST(), "required")}

            ${field("description", "Expense description", "text", "",
                "required maxlength=300")}

            ${formEnd("Record Expense")}

            <p class="muted">
                Do not duplicate expenses already entered against products or orders.
            </p>

        </form>

        <section class="panel">

            <h2>Expense Register</h2>

            ${table(
                ["Date", "Category", "Note", "Amount"],
                s.expenses.map(x => [
                    e(x.incurred_on),
                    e(x.kind),
                    e(x.description),
                    money(x.amount)
                ])
            )}

        </section>

    </div>`;

    bindForm("#expense-form", f =>
        rpcCommerce("admin_expense", {
            p_kind: f.kind,
            p_amount: Number(f.amount),
            p_description: f.description,
            p_date: f.date
        }),
        refreshBusiness
    );
}

/* PARTNER CAPITAL AND PROFIT SHARING */

function adminPartners(node, s) {
    const report = reportStats(s);

    const totalShare = s.partners.reduce(
        (total, p) => total + cn(p.share), 0
    );

    node.innerHTML = `
        <p class="admin-notice">
            Partner contributions and withdrawals are financing records,
            not operating expenses. Profit shares are indicative, not
            automatically payable.
        </p>

        <section class="panel">

            <h2>Partnership Summary</h2>

            ${table(
                [
                    "Partner",
                    "Profit Share",
                    "Capital",
                    "Withdrawals",
                    "Expenses Paid Personally",
                    "Reimbursed",
                    "Indicative Profit Share"
                ],

                s.partners.map(p => {
                    const sum = kind => s.partner_entries
                        .filter(x => x.partner_id === p.id && x.kind === kind)
                        .reduce((total, x) => total + cn(x.amount), 0);

                    return [
                        e(p.name),
                        e(p.share) + "%",
                        money(sum("capital")),
                        money(sum("withdrawal")),
                        money(sum("expense_paid")),
                        money(sum("reimbursement")),
                        report.complete && Math.abs(totalShare - 100) < 0.001
                            ? money(report.profit * cn(p.share) / 100)
                            : "Not final"
                    ];
                })
            )}

        </section>

        <div class="commerce-columns">

            <form class="panel form-panel" id="partner-form">

                <h2>Add Partner</h2>

                ${field("name", "Partner name", "text", "",
                    "required maxlength=100")}

                ${field("share", "Agreed profit share (%)", "number", "",
                    "min=0 max=100 step=0.01 required")}

                ${formEnd("Add Partner")}

            </form>

            <form class="panel form-panel" id="partner-entry-form">

                <h2>Record Partner Transaction</h2>

                <label>Partner
                    <select name="id" required>
                        ${s.partners.map(p =>
                            `<option value="${e(p.id)}">${e(p.name)}</option>`
                        ).join("")}
                    </select>
                </label>

                <label>Transaction Type
                    <select name="kind">
                        ${opt([
                            ["capital", "Capital Contributed"],
                            ["withdrawal", "Withdrawal"],
                            ["expense_paid", "Expense Paid by Partner"],
                            ["reimbursement", "Reimbursement"]
                        ], "capital")}
                    </select>
                </label>

                ${field("amount", "Amount (₹)", "number", "",
                    "min=0.01 step=0.01 required")}

                ${field("date", "Date", "date", todayIST(), "required")}

                ${field("description", "Description / expense reference",
                    "text", "", "required maxlength=300")}

                ${formEnd("Record Transaction")}

            </form>

        </div>

        <section class="panel">

            <h2>Partner Transactions</h2>

            ${table(
                ["Date", "Partner", "Type", "Description", "Amount"],

                s.partner_entries.map(x => [
                    e(x.occurred_on),
                    e(s.partners.find(p => p.id === x.partner_id)?.name || ""),
                    e(statusLabel(x.kind)),
                    e(x.description),
                    money(x.amount)
                ])
            )}

        </section>`;

    bindForm("#partner-form", f =>
        rpcCommerce("admin_partner", {
            p_name: f.name,
            p_share: Number(f.share)
        }),
        refreshBusiness
    );

    bindForm("#partner-entry-form", f =>
        rpcCommerce("admin_partner_entry", {
            p_id: f.id,
            p_kind: f.kind,
            p_amount: Number(f.amount),
            p_description: f.description,
            p_date: f.date
        }),
        refreshBusiness
    );
}

/* EXCEL-COMPATIBLE CSV DOWNLOAD */

const csvCell = value =>
    '"' + String(value ?? "")
        .replace(/^[\t\r\n =+@-]/, "'$&")
        .replaceAll('"', '""') + '"';

function downloadCSV(name, rows) {
    const blob = new Blob([
        "\uFEFF",
        rows.map(row => row.map(csvCell).join(",")).join("\r\n")
    ], {
        type: "text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;
    a.download = name;
    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* BUSINESS REPORTS */

function adminReports(node, s) {
    const r = reportStats(s);
    const geo = {};

    for (const o of r.orders) {
        geo[o.state] = (geo[o.state] || 0) + 1;
    }

    node.innerHTML = `
        <section class="panel">

            <h2>Download Business Reports</h2>

            <p class="muted">
                CSV reports can be opened in Excel.
                Customer address exports must be kept private.
                Inventory and partner balances are lifetime records.
            </p>

            <div class="commerce-actions">

                ${["Orders", "Inventory", "Profit", "Expenses", "Partner Ledger", "Activity"]
                    .map(x => btn(x + " CSV", `data-export="${e(x)}"`))
                    .join("")}

                ${btn("Print / Save PDF", 'id="print-report"')}

            </div>

        </section>

        <div id="period-report" class="panel">

            <h2>${e(fromDate)} to ${e(toDate)}</h2>

            ${metrics([
                ["Live Orders", r.orders.length],
                ["Net Collections", money(r.revenue)],
                ["Operating Profit", r.complete ? money(r.profit) : "Incomplete"],
                ["Opt-in Sessions", s.analytics.sessions || 0]
            ])}

            <h3>Sales by Delivery State</h3>

            ${table(
                ["State", "Orders"],
                Object.entries(geo).map(([key, value]) => [
                    e(key.slice(3)),
                    e(value)
                ])
            )}

            <h3>Product Interest</h3>

            ${table(
                ["Product", "View Sessions", "Cart Sessions"],
                s.interest.map(i => [
                    e(s.inventory.find(p => p.id === i.product_id)?.name || i.product_id),
                    e(i.views),
                    e(i.carts)
                ])
            )}

            <h3>Recent Admin Activity</h3>

            ${table(
                ["Date", "Account", "Action", "Record"],
                s.activity.map(x => [
                    e(fmtDate(x.created_at)),
                    e(x.actor || "system"),
                    e(x.action),
                    e(x.detail)
                ])
            )}

        </div>`;

    const exports = {

        "Orders": () => [
            [
                "Order", "Mode", "Date", "Status", "Payment",
                "Name", "Email", "Phone", "Address", "City",
                "State", "PIN", "Total", "Refund", "Courier", "Tracking"
            ],

            ...periodOrders(s).map(o => [
                orderCode(o), o.payment_mode, o.created_at,
                o.status, o.payment_status, o.name, o.email,
                o.phone, o.address, o.city, o.state, o.pin,
                o.total, o.refund_amount, o.carrier, o.tracking
            ])
        ],

        "Inventory": () => [
            [
                "Product", "Purchased", "Reserved", "Sold Live",
                "Sold Test", "Remaining", "Purchase Value",
                "Remaining Value", "Selling Price"
            ],

            ...s.inventory.map(p => [
                p.name, p.purchased, p.reserved, p.sold,
                p.sold_test, p.stock, p.purchase_value, p.value, p.price
            ])
        ],

        "Profit": () => [
            [
                "Product", "Sold", "Revenue Excl Tax",
                "Purchase Cost", "Allocated Expenses", "Profit"
            ],

            ...productReport(s, r).map(x => [
                x.p.name,
                x.pieces,
                x.sales.toFixed(2),
                x.cost.toFixed(2),
                x.expense.toFixed(2),
                x.pending ? "Incomplete" : x.profit.toFixed(2)
            ]),

            ["General Expenses", r.expenses],
            ["Inventory Loss", r.damage],
            ["Operating Profit", r.complete ? r.profit.toFixed(2) : "Incomplete"]
        ],

        "Expenses": () => [
            ["Date", "Category", "Description", "Amount"],

            ...s.expenses.map(x => [
                x.incurred_on, x.kind, x.description, x.amount
            ])
        ],

        "Partner Ledger": () => [
            ["Date", "Partner ID", "Type", "Description", "Amount"],

            ...s.partner_entries.map(x => [
                x.occurred_on, x.partner_id,
                x.kind, x.description, x.amount
            ])
        ],

        "Activity": () => [
            ["Date", "Admin ID", "Action", "Detail"],

            ...s.activity.map(x => [
                x.created_at, x.actor, x.action, x.detail
            ])
        ]
    };

    $$("[data-export]").forEach(b => {
        b.onclick = () => {
            const name = b.dataset.export;

            downloadCSV(
                "IYARA-" + name.replaceAll(" ", "-") + "-" + fromDate + ".csv",
                exports[name]()
            );
        };
    });

    $("#print-report").onclick = () => {
        printContent(
            "IYARA LUXE — Business Report",
            $("#period-report").innerHTML,
            "A4"
        );
    };
}

/* BUSINESS SETTINGS */

function adminSettings(node, s) {
    const b = s.settings;
    const p = b.policies || {};

    node.innerHTML = `
        <form id="business-settings" class="panel form-panel">

            <h2>Business Details</h2>

            <p class="muted">
                Enter your actual business information.
                Verify applicable tax requirements and shipping policies
                before enabling checkout.
            </p>

            <div class="commerce-columns">

                ${field("legal_name", "Legal business name", "text",
                    b.legal_name, "required maxlength=150")}

                ${field("contact", "Customer support contact", "text",
                    b.contact, "required maxlength=180")}

                ${textField("address", "Business / return address",
                    b.address, "required maxlength=500")}

                <label>Seller State
                    <select name="state_code">
                        ${stateOptions(b.state_code, true)}
                    </select>
                </label>

                <label>Tax Configuration
                    <select name="tax_mode">

                        ${opt([
                            ["unset", "Not decided — checkout off"],
                            ["none", "No GST collected — only if lawful"],
                            ["gst", "GST registered — tax-inclusive pricing"]
                        ], b.tax_mode)}

                    </select>
                </label>

                ${field("gstin", "GSTIN, if registered", "text",
                    b.gstin, "maxlength=15")}

                ${field("shipping", "Flat shipping charge (₹)", "number",
                    b.shipping, "min=0 step=0.01 required")}

                ${field("shipping_gst", "Shipping GST rate, if applicable", "number",
                    b.shipping_gst, "min=0 max=100 step=0.01")}

                ${field("free_shipping_at", "Free shipping threshold, optional", "number",
                    b.free_shipping_at, "min=1 step=0.01")}

                <label>Payment Mode
                    <select name="payment_mode">
                        ${opt([
                            ["test", "TEST — no real charges"],
                            ["live", "LIVE — actual charges"]
                        ], b.payment_mode)}
                    </select>
                </label>

            </div>

            <h3>Store Policies</h3>

            ${["shipping", "returns", "privacy", "terms", "faq"]
                .map(key => textField(
                    "policy_" + key,
                    key.charAt(0).toUpperCase() + key.slice(1),
                    p[key] || "",
                    "maxlength=12000"
                )).join("")}

            <label class="commerce-check">

                <input name="checkout_enabled" type="checkbox"
                    ${b.checkout_enabled ? "checked" : ""}>

                Enable checkout only after all settings and payments have been tested.

            </label>

            ${formEnd("Save Business Settings")}

        </form>`;

    bindForm("#business-settings", async (f, form) => {
        const enabled = form.elements.checkout_enabled.checked;

        if (enabled && f.payment_mode === "live" &&
            !confirm("Enable live checkout only after payment, tax and shipping verification. Continue?")) {
            throw new Error("Live checkout was not enabled.");
        }

        const policies = Object.fromEntries(
            ["shipping", "returns", "privacy", "terms", "faq"]
                .map(key => [key, f["policy_" + key]])
        );

        await rpcCommerce("admin_business_settings", {
            p: {
                legal_name: f.legal_name,
                contact: f.contact,
                address: f.address,
                state_code: f.state_code,
                tax_mode: f.tax_mode,
                gstin: f.gstin,
                shipping: Number(f.shipping),
                shipping_gst: f.shipping_gst === ""
                    ? null : Number(f.shipping_gst),
                free_shipping_at: f.free_shipping_at,
                payment_mode: f.payment_mode,
                checkout_enabled: enabled,
                policies
            }
        });

    }, refreshBusiness);
}

/* CUSTOMER CHECKOUT */

function renderCheckout() {
    if (!db || catalogueError) {
        renderCheckoutPreview();
        return;
    }

    if (!authUser) {
        main.innerHTML = pageHeader("Checkout") +
            `<section class="page-section">
                <div class="panel account-panel">
                    <p>Sign in to continue with your order.</p>
                    <a href="${e(signInLink())}" class="button">Sign In / Register</a>
                </div>
            </section>`;

        return;
    }

    if (!cart.length) {
        main.innerHTML = pageHeader("Checkout") +
            `<section class="page-section">
                <div class="panel">
                    <p>Your bag is empty.</p>
                    <a href="?page=orders" class="button">My Orders</a>
                </div>
            </section>`;

        return;
    }

    main.innerHTML = pageHeader("Checkout") +
        `<section class="page-section">
            <div id="checkout-area" class="panel account-panel">
                <p>Loading checkout details...</p>
            </div>
        </section>`;

    (async () => {
        const area = $("#checkout-area");

        try {
            const s = await rpcCommerce("store_checkout_settings");

            if (!area.isConnected) return;

            if (!s.enabled) {
                area.innerHTML = `
                    <p>Online checkout is not open yet.</p>
                    <a href="?page=cart" class="button outline">Return to Bag</a>`;
                return;
            }

            const ship = s.free_shipping_at &&
                subtotal() >= s.free_shipping_at
                    ? 0
                    : cn(s.shipping);

            area.className = "checkout-grid";

            area.innerHTML = `
                <form id="checkout-form" class="panel form-panel">

                    <h2>Shipping Address</h2>

                    ${field("name", "Full Name", "text", "",
                        "required maxlength=120 autocomplete=name")}

                    ${field("phone", "Mobile Number", "tel", "",
                        "required pattern=[0-9]{10} autocomplete=tel")}

                    ${textField("address", "House, Street and Landmark", "",
                        "required maxlength=500 autocomplete=street-address")}

                    ${field("city", "City / Town", "text", "",
                        "required maxlength=100")}

                    <label>State
                        <select name="state" required>
                            <option value="">Choose State</option>
                            ${stateOptions("")}
                        </select>
                    </label>

                    ${field("pin", "PIN Code", "text", "",
                        "required pattern=[1-9][0-9]{5} inputmode=numeric")}

                    <label>Email Address
                        <input value="${e(authUser.email)}" readonly>
                    </label>

                    <label class="commerce-check">
                        <input type="checkbox" required>
                        I have read the
                        <a href="?page=terms" target="_blank" rel="noopener">Terms</a>,
                        <a href="?page=shipping" target="_blank" rel="noopener">Shipping</a>
                        and
                        <a href="?page=returns" target="_blank" rel="noopener">Return Policy</a>.
                    </label>

                    ${formEnd("Continue to Secure Payment")}

                </form>

                <div class="panel form-panel">

                    <h2>Order Summary</h2>

                    ${cart.map(x =>
                        `<p>${e(findProduct(x.id)?.name || "Item")} × ${x.qty} ·
                            ${money(cn(findProduct(x.id)?.price) * x.qty)}
                        </p>`
                    ).join("")}

                    <p>Subtotal: ${money(subtotal())}</p>
                    <p>Shipping: ${money(ship)}</p>

                    <h3>Estimated Total: ${money(subtotal() + ship)}</h3>

                    <p class="muted">
                        Final stock and prices are verified on the server.
                    </p>

                    ${s.payment_mode === "test"
                        ? '<p class="admin-notice">TEST CHECKOUT — no real payment.</p>'
                        : ""}

                    <a href="?page=orders">View Pending Orders</a>

                </div>`;

            const checkoutKey = keyUUID();

            bindForm("#checkout-form", async f => {
                if (!requireAccount()) {
                    throw new Error("Verify your account before checkout.");
                }

                const response = await payApi({
                    action: "start",
                    key: checkoutKey,
                    cart: cart.map(x => ({
                        id: x.id,
                        qty: x.qty
                    })),
                    address: f,
                    analyticsSession:
                        analyticsPref() === "on" && !isOwner()
                            ? sessionId()
                            : null
                });

                if (
                    Math.abs(cn(response.total) - (subtotal() + ship)) > 0.001 &&
                    !confirm("Your verified total is " + money(response.total) + ". Continue?")
                ) {
                    location.href = "?page=orders";
                    return;
                }

                await openProvider(response, () => {
                    location.href = "?page=orders";
                }, true);

            }, () => {});

        } catch (error) {
            area.innerHTML = bad(error.message);
        }
    })();
}

/* RAZORPAY PAYMENT */

async function openProvider(o, refresh, fromCart = false) {
    await loadExternal(
        "https://checkout.razorpay.com/v1/checkout.js",
        () => typeof window.Razorpay === "function"
    );

    await new Promise(resolve => {
        const paymentWindow = new window.Razorpay({
            key: o.key,
            amount: o.amount,
            currency: o.currency,
            order_id: o.providerOrder,
            name: "IYARA LUXE",
            description: "Jewellery Order",

            theme: {
                color: "#69383F"
            },

            prefill: {
                email: authUser.email
            },

            modal: {
                ondismiss: () => {
                    toast("Payment not confirmed. Check My Orders.");
                    location.href = "?page=orders";
                    resolve();
                }
            },

            handler: async payment => {
                try {
                    const result = await payApi({
                        action: "verify",
                        id: o.id,
                        payment
                    });

                    if (result.status === "paid") {
                        if (fromCart) {
                            cart = [];
                            save("cart", cart);
                        }

                        toast("Payment verified successfully.");

                    } else {
                        toast("Payment status: " + statusLabel(result.status));
                    }

                } catch {
                    toast("Verification pending. Check My Orders before retrying.");

                } finally {
                    try {
                        await refresh();
                    } finally {
                        resolve();
                    }
                }
            }
        });

        paymentWindow.on("payment.failed", () => {
            toast("Payment attempt failed. No order is confirmed.");
        });

        paymentWindow.open();
    });
}

/* CUSTOMER ORDER TRACKING */

function renderTrackOrder() {
    if (!db || !authUser) {
        main.innerHTML = pageHeader("My Orders") +
            `<section class="page-section">
                <div class="panel account-panel">
                    <p>Sign in to view your orders, invoices and tracking information.</p>
                    <a href="${e(signInLink())}" class="button">Sign In</a>
                </div>
            </section>`;

        return;
    }

    main.innerHTML = pageHeader("My Orders") +
        `<section class="page-section commerce-shell">
            <div id="customer-orders">
                <p>Loading your orders...</p>
            </div>
        </section>`;

    async function refresh() {
        const el = $("#customer-orders");

        if (!el) return;

        try {
            const orders = await rpcCommerce("my_orders");

            if (!el.isConnected) return;

            el.innerHTML = orders.length
                ? orders.map(o => orderContent(o, false)).join("")
                : `<div class="panel">
                    <p>No orders yet.</p>
                    <a class="button" href="?page=shop">Explore Collection</a>
                   </div>`;

            bindOrderHandlers(orders, false, refresh);

        } catch (error) {
            el.innerHTML = bad(error.message);
        }
    }

    refresh();
}

/* STORE POLICIES */

function renderStorePolicy(type) {
    renderPolicy(type);

    if (!db) return;

    rpcCommerce("store_checkout_settings").then(s => {
        const text = s.policies?.[type];

        if (text) {
            const panel = main.querySelector(".panel");

            if (panel) {
                panel.innerHTML = `
                    <h2>${e(panel.querySelector("h2")?.textContent || type)}</h2>
                    <div class="policy-text">${e(text)}</div>`;
            }
        }
    }).catch(() => {});
}

/* OPTIONAL WEBSITE ANALYTICS */

function analyticsPref() {
    try {
        return localStorage.getItem("iyara-analytics-consent");
    } catch {
        return "off";
    }
}

let sessionIdentifier = "";

function sessionId() {
    if (sessionIdentifier) return sessionIdentifier;

    try {
        sessionIdentifier =
            sessionStorage.getItem("iyara-session-v2") || keyUUID();

        sessionStorage.setItem(
            "iyara-session-v2",
            sessionIdentifier
        );

    } catch {
        sessionIdentifier = keyUUID();
    }

    return sessionIdentifier;
}

function recordCommerceEvent(kind, id = "") {
    if (!db || isOwner() || analyticsPref() !== "on") return;

    let source = "direct";

    try {
        if (document.referrer) {
            const hostname = new URL(document.referrer).hostname;

            if (hostname !== location.hostname) {
                source = hostname;
            }
        }
    } catch {}

    db.rpc("record_visitor", {
        p_session: sessionId(),
        p_kind: kind,
        p_product: id,
        p_source: source
    }).then(() => {}).catch(() => {});
}

function initializeCommerceAnalytics() {
    if (!db || isOwner()) return;

    const footer =
        $(".footer-bottom") || $("footer");

    if (!footer || $("#analytics-choice")) return;

    const b = document.createElement("button");

    b.id = "analytics-choice";
    b.className = "text-button";
    b.type = "button";
    b.textContent = "Analytics privacy choices";

    function trackPage() {
        recordCommerceEvent("visit");

        if (page === "product" && params.get("id")) {
            recordCommerceEvent("product_view", params.get("id"));
        }

        if (page === "checkout") {
            recordCommerceEvent("checkout");
        }
    }

    b.onclick = () => {
        const allow = confirm(
            "Allow optional anonymous session analytics? Cancel keeps analytics off."
        );

        try {
            localStorage.setItem(
                "iyara-analytics-consent",
                allow ? "on" : "off"
            );
        } catch {}

        if (allow) trackPage();

        toast(allow ? "Analytics enabled." : "Analytics disabled.");
    };

    footer.append(b);
    trackPage();
}

/* INVOICE, SHIPPING LABEL AND PACKING SLIP DATA */

function documentLines(o, kind) {
    const test = o.payment_mode === "test";
    const seller = o.seller || {};
    const taxed = seller.tax_mode === "gst";

    const same =
        String(seller.state_code) === String(o.state).slice(0, 2);

    const result = [
        ["IYARA LUXE", "brand"],

        [
            kind === "invoice"
                ? taxed ? "TAX INVOICE" : "SALES INVOICE"
                : kind === "label"
                    ? "SHIPPING ADDRESS LABEL"
                    : "PACKING SLIP",

            "title"
        ]
    ];

    if (test) {
        result.push([
            "TEST ORDER — NOT VALID FOR ACTUAL DISPATCH",
            "bold"
        ]);
    }

    result.push(
        ["Order: " + orderCode(o), "bold"],
        ["Date: " + fmtDate(kind === "invoice" ? o.paid_at : o.created_at), "normal"]
    );

    if (kind === "invoice") {
        result.push(
            ["Invoice number: " + o.invoice_no, "normal"],
            ["Payment status: " + statusLabel(o.payment_status), "normal"]
        );
    }

    result.push(
        [
            kind === "label"
                ? "SHIP TO"
                : "DELIVERY / BILLING ADDRESS",

            "bold"
        ],

        [o.name, "normal"],
        [o.address, "normal"],
        [o.city + ", " + o.state.slice(3) + " - " + o.pin, "normal"],
        ["Phone: " + o.phone, "normal"]
    );

    result.push(
        [kind === "label" ? "RETURN TO" : "SOLD BY", "bold"],
        [seller.legal_name || "IYARA LUXE", "normal"],
        [seller.address || "", "normal"],
        [seller.contact || "", "normal"]
    );

    if (kind === "label") {
        if (o.carrier && o.tracking) {
            result.push(
                ["Courier: " + o.carrier, "normal"],
                ["Tracking: " + o.tracking, "bold"]
            );
        }

        result.push(
            [
                o.payment_status === "paid"
                    ? "PREPAID — Payment verified"
                    : "NOT CLEARED FOR DISPATCH",
                "bold"
            ],

            ["Address label only; attach official courier AWB separately.", "normal"]
        );

        return result;
    }

    if (taxed && kind === "invoice") {
        result.push(
            ["GSTIN: " + seller.gstin, "normal"],
            ["Place of supply: " + o.state, "normal"],
            ["Reverse charge: No (retail consumer sale)", "normal"]
        );
    }

    result.push(["ITEMS", "bold"]);

    for (const i of o.items) {
        result.push([
            i.name + " x " + i.qty +
            (kind === "invoice"
                ? " | INR " + (cn(i.price) * i.qty).toFixed(2)
                : ""),

            "bold"
        ]);

        if (kind === "invoice") {
            result.push([
                "Unit: INR " + cn(i.price).toFixed(2) +
                (taxed ? " | HSN " + i.hsn + " | GST " + i.gst_rate + "%" : ""),

                "normal"
            ]);

            if (taxed) {
                result.push([
                    "Taxable: INR " + (cn(i.price) * i.qty - cn(i.tax)).toFixed(2) +
                    " | Included tax: INR " + cn(i.tax).toFixed(2),

                    "normal"
                ]);
            }
        }
    }

    if (kind === "invoice") {
        const itemTax = o.items.reduce((sum, i) => sum + cn(i.tax), 0);
        const shippingTax = cn(o.tax) - itemTax;

        result.push(
            ["Items subtotal: INR " + cn(o.subtotal).toFixed(2), "normal"],
            ["Shipping charge: INR " + cn(o.shipping).toFixed(2), "normal"]
        );

        if (taxed) {
            const half = Math.round(cn(o.tax) * 50) / 100;
            const other = cn(o.tax) - half;

            result.push(
                ["Shipping tax: INR " + shippingTax.toFixed(2), "normal"],

                ["Total taxable value: INR " +
                    (cn(o.total) - cn(o.tax)).toFixed(2), "normal"],

                [
                    same
                        ? "CGST: INR " + half.toFixed(2) +
                          " | SGST: INR " + other.toFixed(2)
                        : "IGST: INR " + cn(o.tax).toFixed(2),

                    "normal"
                ]
            );
        }

        result.push([
            "TOTAL ORIGINAL PAYMENT: INR " + cn(o.total).toFixed(2),
            "title"
        ]);

        if (cn(o.refund_amount) > 0) {
            result.push([
                "Refund recorded: INR " +
                cn(o.refund_amount).toFixed(2) +
                " (not a GST credit note)",

                "normal"
            ]);
        }

        result.push([
            "Thank you for choosing IYARA LUXE.",
            "brand"
        ]);
    }

    return result;
}

/* PRINT AND SAVE AS PDF */

function printContent(title, html, size = "A5") {
    const holder = document.createElement("div");

    holder.id = "iyara-print-area";

    holder.innerHTML = `
        <div class="print-page">
            <h1>${e(title)}</h1>
            ${html}
        </div>`;

    const style = document.createElement("style");

    style.textContent = `
        @page {
            size: ${size};
            margin: 10mm;
        }

        @media print {

            body > *:not(#iyara-print-area) {
                display: none !important;
            }

            #iyara-print-area {
                display: block !important;
                color: #111;
                font: 12px Arial, sans-serif;
            }

            #iyara-print-area table {
                width: 100%;
                border-collapse: collapse;
            }

            #iyara-print-area th,
            #iyara-print-area td {
                padding: 6px;
                border-bottom: 1px solid #bbb;
                text-align: left;
            }

            #iyara-print-area h1 {
                font-size: 20px;
            }

            #iyara-print-area p {
                margin: 5px 0;
                white-space: pre-wrap;
            }

            #iyara-print-area button {
                display: none !important;
            }
        }

        @media screen {
            #iyara-print-area {
                display: none;
            }
        }
    `;

    document.head.append(style);
    document.body.append(holder);

    try {
        window.print();
    } finally {
        setTimeout(() => {
            holder.remove();
            style.remove();
        }, 1000);
    }
}

/* LOCAL PDF GENERATOR
   No customer information is sent to a PDF service.
*/

function pdfBlob(lines, size) {
    const w = size[0];
    const h = size[1];
    const margin = 26;

    let y = h - margin;
    let pages = [];
    let stream = "";

    const clean = s => String(s)
        .replace(/[—–]/g, "-")
        .replace(/[’‘]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/₹/g, "INR ")
        .replace(/×/g, "x");

    const escape = s => s
        .replaceAll("\\", "\\\\")
        .replaceAll("(", "\\(")
        .replaceAll(")", "\\)");

    function finish() {
        pages.push(stream);
        stream = "";
        y = h - margin;
    }

    for (const [raw, kind] of lines) {
        const content = clean(raw);

        // Unicode addresses use the browser print fallback.
        if (/[^\x20-\x7e\n\r\t]/.test(content)) return null;

        const font =
            kind === "brand" || kind === "title"
                ? 14
                : kind === "bold" ? 11 : 10;

        const maxChars = Math.floor(
            (w - 2 * margin) / (font * 0.76)
        );

        const words = content.split(/\s+/);

        let pieces = [];
        let line = "";

        for (let word of words) {
            while (word.length > maxChars) {
                if (line) {
                    pieces.push(line);
                    line = "";
                }

                pieces.push(word.slice(0, maxChars));
                word = word.slice(maxChars);
            }

            if (!word) continue;

            if ((line + " " + word).trim().length > maxChars) {
                pieces.push(line);
                line = word;
            } else {
                line = (line + " " + word).trim();
            }
        }

        if (line) pieces.push(line);

        if (!pieces.length) pieces = [" "];

        for (const part of pieces) {
            if (y < margin + font * 2) finish();

            const color = kind === "brand"
                ? "0.47 0.31 0.25"
                : "0.12 0.12 0.12";

            stream += color +
                " rg BT /" + (kind === "normal" ? "F1" : "F2") +
                " " + font + " Tf " +
                margin + " " + y +
                " Td (" + escape(part) + ") Tj ET\n";

            y -= font + 5;
        }

        if (kind === "title" || kind === "brand") {
            stream +=
                "0.65 0.52 0.46 RG " +
                margin + " " + (y + 1) + " m " +
                (w - margin) + " " + (y + 1) + " l S\n";

            y -= 7;
        }
    }

    if (stream) finish();

    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"
    ];

    const kids = [];

    for (const content of pages) {
        const pageID = objects.length + 1;
        const contentID = pageID + 1;

        kids.push(pageID + " 0 R");

        objects.push(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
            w + " " + h +
            "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " +
            contentID + " 0 R >>",

            "<< /Length " + content.length +
            " >>\nstream\n" + content + "endstream"
        );
    }

    objects[1] =
        "<< /Type /Pages /Kids [" + kids.join(" ") +
        "] /Count " + kids.length + " >>";

    let pdf = "%PDF-1.4\n";
    const offsets = [0];

    objects.forEach((object, index) => {
        offsets.push(pdf.length);

        pdf +=
            (index + 1) + " 0 obj\n" +
            object + "\nendobj\n";
    });

    const xref = pdf.length;

    pdf += "xref\n0 " + (objects.length + 1) +
        "\n0000000000 65535 f \n" +
        offsets.slice(1)
            .map(v => String(v).padStart(10, "0") + " 00000 n \n")
            .join("") +
        "trailer\n<< /Size " +
        (objects.length + 1) +
        " /Root 1 0 R >>\nstartxref\n" +
        xref + "\n%%EOF\n";

    return new Blob([pdf], {
        type: "application/pdf"
    });
}

/* DOWNLOAD CUSTOMER DOCUMENTS */

async function downloadDocument(o, kind) {
    if (!o || !["invoice", "label", "packing"].includes(kind)) {
        throw new Error("Document record unavailable.");
    }

    if (kind === "invoice" && !o.invoice_no) {
        throw new Error("Invoice requires captured payment.");
    }

    if (kind !== "invoice" &&
        (!isOwner() || o.payment_status !== "paid")) {
        throw new Error("Admin access and verified payment required.");
    }

    const lines = documentLines(o, kind);

    const size = kind === "label"
        ? [288, 432]
        : [420, 595];

    const blob = pdfBlob(lines, size);

    if (!blob) {
        printContent(
            "IYARA LUXE",

            lines.map(([line, style]) =>
                style === "normal"
                    ? `<p>${e(line)}</p>`
                    : `<p><strong>${e(line)}</strong></p>`
            ).join(""),

            kind === "label" ? "4in 6in" : "A5"
        );

        return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;

    a.download =
        "IYARA-" + kind + "-" +
        orderCode(o).replace(/[^a-zA-Z0-9-]/g, "-") +
        ".pdf";

    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* START IYARA LUXE */

document.addEventListener(
    "DOMContentLoaded",
    initialize,
    { once: true }
);

if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
}
