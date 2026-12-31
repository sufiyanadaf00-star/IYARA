"use strict";

/* IYARA LUXE — Cancellations, Returns, Exchanges and RTO */

(() => {
    const active = c =>
        !["resolved", "declined"].includes(c.state);

    const names = {
        cancel: "Cancellation",
        return: "Return",
        exchange: "Exchange",
        ndr: "Failed delivery (NDR)",
        rto: "Return to origin (RTO)"
    };

    const stateNames = {
        requested: "Request received",
        approved: "Approved for processing",
        booked: "Return booked",
        in_transit: "Returning to IYARA",
        received: "Returned parcel received",
        refund_pending: "Refund under review",
        resolved: "Resolved",
        declined: "Declined — see explanation"
    };

    const labels = {
        approve: "Approve request",
        decline: "Decline with explanation",
        rto: "Request return to origin",
        retry_done: "Close after successful redelivery",
        book: "Record actual courier booking",
        transit: "Mark return in transit",
        received: "Confirm parcel physically received",
        refund: "Move to refund review",
        close: "Close verified refund / unpaid cancellation",
        cost: "Save actual return expense"
    };

    const selectable = o => o.status === "delivered"
        ? (
            o.payment_status === "paid"
                ? [
                    ["return", "Return order"],
                    ["exchange", "Request exchange"]
                ]
                : []
        )
        : ["pending", "paid", "packed", "shipped"]
            .includes(o.status)
                ? [["cancel", "Request cancellation"]]
                : [];

    const requestForm = (o, choices) => choices.length
        ? `
            <details>
                <summary>Request order help</summary>

                <form class="order-form form-panel"
                      data-case-open="${e(o.id)}">

                    <label>
                        Request type
                        <select name="kind">
                            ${opt(choices, choices[0][0])}
                        </select>
                    </label>

                    ${textField(
                        "reason",
                        "Reason (describe the affected product and problem)",
                        "",
                        "required minlength=5 maxlength=1000"
                    )}

                    ${formEnd("Submit request")}

                    <p class="muted">
                        A request is not a confirmed cancellation,
                        collection or refund. For individual-item
                        claims, describe the affected item.
                    </p>

                </form>
            </details>
        `
        : "";

    const proofControl = (c, admin) => c.proof
        ? `
            <button type="button"
                    class="button outline small-btn"
                    data-proof-view="${e(c.proof)}">
                View evidence photo
            </button>

            <span data-proof-link></span>
        `
        : !admin && active(c)
            ? `
                <form class="order-form"
                      data-proof-upload="${e(c.id)}">

                    <label>
                        Optional evidence photo (up to 5 MB)

                        <input type="file"
                               name="photo"
                               accept="image/jpeg,image/png,image/webp"
                               required>
                    </label>

                    ${formEnd("Upload photo")}

                </form>
            `
            : "";

    function bindProof(node, refresh) {

        for (const b of node.querySelectorAll("[data-proof-view]")) {

            b.onclick = async () => {

                b.disabled = true;

                try {

                    const { data, error } = await db.storage
                        .from("iyara-return-proof")
                        .createSignedUrl(b.dataset.proofView, 60);

                    if (error) throw error;

                    const a = document.createElement("a");

                    a.href = data.signedUrl;
                    a.target = "_blank";
                    a.rel = "noopener noreferrer";
                    a.textContent = "Open private photo (1 minute)";

                    b.nextElementSibling.replaceChildren(a);

                } catch (err) {

                    toast(err.message);

                } finally {

                    b.disabled = false;

                }

            };

        }

        for (const form of node.querySelectorAll("[data-proof-upload]")) {

            form.onsubmit = async ev => {

                ev.preventDefault();

                const b = form.querySelector("button");
                const msg = form.querySelector(".form-message");

                if (b.disabled) return;

                const file = form.elements.photo.files[0];

                const ext = {
                    "image/jpeg": "jpg",
                    "image/png": "png",
                    "image/webp": "webp"
                }[file?.type];

                if (!ext || file.size > 5242880) {

                    msg.textContent =
                        "Select a JPEG, PNG or WebP image under 5 MB.";

                    return;

                }

                b.disabled = true;

                try {

                    const { error } = await db.storage
                        .from("iyara-return-proof")
                        .upload(
                            form.dataset.proofUpload + "/proof." + ext,
                            file,
                            {
                                upsert: false,
                                contentType: file.type
                            }
                        );

                    if (error) throw error;

                    toast("Evidence uploaded.");

                    await refresh();

                } catch (err) {

                    msg.textContent = err.message;

                } finally {

                    b.disabled = false;

                }

            };

        }

    }

    const caseCard = (c, admin) => `
        <article class="order-form">

            <div class="order-top">

                <strong>${e(names[c.kind] || c.kind)}</strong>

                <span class="status-pill">
                    ${e(stateNames[c.state] || c.state)}
                </span>

            </div>

            <p class="muted">
                Case ${e(c.id.slice(0, 8).toUpperCase())}
                · ${e(fmtDate(c.created_at))}
            </p>

            <p>${e(c.reason)}</p>

            ${c.note
                ? `<p><strong>Update:</strong> ${e(c.note)}</p>`
                : ""
            }

            ${c.awb
                ? `<p>
                       <strong>Return tracking:</strong>
                       ${e(c.carrier)} · ${e(c.awb)}
                   </p>`
                : ""
            }

            ${admin
                ? `<p>
                       Order ${e(c.order_code)}
                       · ${e(c.payment_mode.toUpperCase())}
                       · ${e(statusLabel(c.order_status))}
                       / ${e(statusLabel(c.payment_status))}
                       · ${money(c.total)}

                       <br>

                       Return expense:
                       ${c.reverse_cost === null
                           ? "Not entered"
                           : money(c.reverse_cost)}
                   </p>`
                : ""
            }

            ${proofControl(c, admin)}

        </article>
    `;

    async function cases(ids = null) {

        return await rpcCommerce(
            "list_order_cases",
            { p_ids: ids }
        );

    }

    /* KEEP EXISTING ORDER CARDS */

    const baseOrder = orderContent;

    orderContent = function (o, admin = false) {

        return baseOrder(o, admin).replace(
            /<\/article>$/,
            `<section data-case-slot="${e(o.id)}"></section></article>`
        );

    };

    function attachRequests(orders, admin, refresh) {

        const ids = orders.map(o => o.id);

        if (!ids.length) return;

        const slots = new Map(
            [...document.querySelectorAll("[data-case-slot]")]
                .map(el => [el.dataset.caseSlot, el])
        );

        cases(ids).then(rows => {

            for (const o of orders) {

                const el = slots.get(o.id);

                if (!el?.isConnected) continue;

                const history = rows.filter(
                    c => c.order_id === o.id
                );

                const choices = admin
                    ? (
                        o.status === "shipped"
                            ? [
                                ["ndr", "Report failed delivery"],
                                ["rto", "Request RTO"]
                            ]
                            : []
                    )
                    : selectable(o);

                el.innerHTML =
                    history.map(c => caseCard(c, admin)).join("") +

                    (!history.some(active)
                        ? requestForm(o, choices)
                        : "") +

                    (admin
                        ? `<a class="button outline small-btn"
                              href="${e(adminLink("cases"))}">
                                Manage requests
                           </a>`
                        : "");

                bindProof(el, refresh);

                const form = el.querySelector("[data-case-open]");

                if (form) {

                    form.onsubmit = async ev => {

                        ev.preventDefault();

                        const f = new FormData(form);

                        const b = form.querySelector("button");

                        if (b.disabled) return;

                        b.disabled = true;

                        try {

                            await rpcCommerce("open_order_case", {

                                p_order: o.id,

                                p_kind: f.get("kind"),

                                p_reason: f.get("reason")

                            });

                            toast("Request recorded.");

                            await refresh();

                        } catch (err) {

                            form.querySelector(".form-message")
                                .textContent = err.message;

                        } finally {

                            b.disabled = false;

                        }

                    };

                }

            }

        }).catch(err => {

            for (const el of slots.values()) {

                if (el.isConnected) {

                    el.innerHTML = bad(
                        "Order assistance unavailable: " +
                        err.message
                    );

                }

            }

        });

    }

    const baseBind = bindOrderHandlers;

    bindOrderHandlers = function (orders, admin, refresh) {

        baseBind(orders, admin, refresh);

        attachRequests(orders, admin, refresh);

    };

    /* ADMIN DASHBOARD */

    tabLinks.push(["cases", "Returns & RTO"]);

    function actions(c) {

        const a = ["cost"];

        if (c.state === "requested") {

            a.push("approve");

        }

        if (["requested", "approved"].includes(c.state)) {

            if (!(c.kind === "cancel" &&
                  c.order_status === "cancelled")) {

                a.push("decline");

            }

            if (c.kind === "ndr") {

                a.push("rto", "retry_done");

            }

        }

        if (c.state === "approved") {

            if (c.kind === "cancel" && !c.shipped) {

                a.push("refund");

            }

            if (["return", "exchange", "rto"].includes(c.kind)) {

                a.push("book");

            }

        }

        if (c.state === "booked") {

            a.push("transit", "received");

        }

        if (c.state === "in_transit") {

            a.push("received");

        }

        if (c.state === "received") {

            a.push("refund");

        }

        if (c.state === "refund_pending") {

            a.push("close");

        }

        return a;

    }

    function caseForm(c) {

        if (!active(c)) return "";

        const choices = actions(c).map(
            a => [a, labels[a]]
        );

        return `
            <form class="order-form form-panel"
                  data-case-update="${e(c.id)}">

                <label>
                    Action
                    <select name="action">
                        ${opt(choices, "cost")}
                    </select>
                </label>

                ${field(
                    "cost",
                    "Actual RTO / reverse expense (₹)",
                    "number",
                    c.reverse_cost,
                    "min=0 step=0.01"
                )}

                ${field(
                    "carrier",
                    "Return courier",
                    "text",
                    c.carrier,
                    "maxlength=60"
                )}

                ${field(
                    "awb",
                    "Official return AWB",
                    "text",
                    c.awb,
                    "maxlength=100"
                )}

                ${textField(
                    "note",
                    "Update visible to customer",
                    "",
                    "maxlength=1000"
                )}

                ${formEnd("Save action")}

            </form>
        `;

    }

    async function showCases(node) {

        const rows = await cases();

        if (!node.isConnected) return;

        const open = rows.filter(active);

        const live = rows.filter(
            c => c.payment_mode === "live"
        );

        node.innerHTML = metrics([

            ["Open requests", open.length],

            [
                "NDR / RTO open",
                open.filter(
                    c => ["ndr", "rto"].includes(c.kind)
                ).length
            ],

            [
                "Refund review",
                open.filter(
                    c => c.state === "refund_pending"
                ).length
            ],

            [
                "Recorded live return costs",
                money(
                    live.reduce(
                        (n, c) => n + cn(c.reverse_cost),
                        0
                    )
                ),
                "Lifetime; excludes unknown costs"
            ]

        ]) + `

            <section class="panel">

                <h2>Returns, cancellations &amp; delivery issues</h2>

                <p>
                    Book pickups and process refunds in the actual
                    courier and gateway systems.

                    Save official tracking and verify payment
                    status in Orders. Restock only after inspection.

                    Exchanges at launch use an approved refund
                    and a new order.

                    Partial-item refunds require manual accounting
                    review.
                </p>

                <p class="muted">
                    Do not record reverse charges again in
                    Other order expenses.
                </p>

                <a class="button outline"
                   href="${e(adminLink("orders"))}">
                    Open orders
                </a>

            </section>

            ${rows.length
                ? rows.map(c => `
                    <section class="panel">
                        ${caseCard(c, true)}
                        ${caseForm(c)}
                    </section>
                  `).join("")
                : `<p class="panel">No requests yet.</p>`
            }

        `;

        bindProof(node, () => showCases(node));

        for (const form of node.querySelectorAll("[data-case-update]")) {

            form.onsubmit = async ev => {

                ev.preventDefault();

                const f = new FormData(form);

                const b = form.querySelector("button");

                const a = f.get("action");

                if (b.disabled) return;

                if (a === "cost" && f.get("cost") === "") {

                    form.querySelector(".form-message")
                        .textContent =
                            "Enter the actual cost (zero only if none).";

                    return;

                }

                if (a === "received" &&
                    !confirm(
                        "Confirm the parcel is physically back with IYARA LUXE?"
                    )) return;

                b.disabled = true;

                try {

                    await rpcCommerce("update_order_case", {

                        p_id: form.dataset.caseUpdate,

                        p_action: a,

                        p_note: f.get("note"),

                        p_carrier: f.get("carrier"),

                        p_awb: f.get("awb"),

                        p_cost: a === "cost"
                            ? Number(f.get("cost"))
                            : null

                    });

                    toast("Request updated.");

                    await showCases(node);

                } catch (err) {

                    form.querySelector(".form-message")
                        .textContent = err.message;

                } finally {

                    b.disabled = false;

                }

            };

        }

    }

    const baseRefresh = refreshBusiness;

    refreshBusiness = async function () {

        if (adminTab !== "cases") {

            return baseRefresh();

        }

        const node = document.querySelector("#business-content");

        if (!node || !isOwner()) return;

        try {

            await showCases(node);

        } catch (err) {

            node.innerHTML = bad(err.message);

        }

    };

    /* RETURN EXPENSES INCLUDED IN PROFIT REPORTS */

    const baseReport = reportStats;

    reportStats = function (s) {

        return baseReport({

            ...s,

            orders: s.orders.map(o => {

                if (!Object.prototype.hasOwnProperty.call(
                    o,
                    "return_cost"
                )) return o;

                return {

                    ...o,

                    extra_cost:
                        o.extra_cost == null ||
                        o.return_cost == null
                            ? null
                            : cn(o.extra_cost) +
                              cn(o.return_cost)

                };

            })

        });

    };

})();