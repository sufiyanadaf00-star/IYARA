"use strict";

// IYARA LUXE — Pre-launch and free bookings

(() => {

    let settings = null;

    const publicOpen = () =>
        settings?.open_for_orders === true &&
        !catalogueError &&
        !!db;

    const canBuy = () =>
        publicOpen() ||
        (
            !!db &&
            !catalogueError &&
            isOwner() &&
            settings?.open_for_orders === false &&
            settings?.enabled === true &&
            settings?.payment_mode === "test"
        );

    const canBook = () =>
        !!db &&
        !catalogueError &&
        typeof settings?.open_for_orders === "boolean";

    const waiting = id =>
        myAlerts.some(a => a.product_id === id);

    const message = () =>
        "Opening soon — book your favourites for free. " +
        "We'll email you when they can be ordered. " +
        "No payment or guaranteed reservation.";

    // LOAD STORE OPENING STATUS

    const baseLoad = loadCatalogue;

    loadCatalogue = async function () {

        settings = null;

        await baseLoad();

        try {
            settings = await rpcCommerce(
                "store_checkout_settings"
            );
        } catch {
            settings = null;
        }

    };

    // BOOKING BUTTON

    function bookingButton(button, product) {

        button.dataset.action = "notify-restock";

        button.textContent = waiting(product.id)
            ? "Booking requested"
            : canBook()
                ? "Book Now — Free"
                : "Booking opens soon";

        button.disabled =
            !canBook() || waiting(product.id);

    }

    // PRODUCT CARDS

    const baseCard = productCard;

    productCard = function (product) {

        if (canBuy()) {
            return baseCard(product);
        }

        const template =
            document.createElement("template");

        template.innerHTML = baseCard(product);

        const button = template.content.querySelector(
            ".product-info .button"
        );

        if (button) {

            const status =
                document.createElement("p");

            status.className = "muted";
            status.textContent = "Coming soon";

            button.before(status);

            bookingButton(button, product);

        }

        return template.innerHTML;

    };

    // PRODUCT DETAILS

    const baseDetail = renderProduct;

    renderProduct = function () {

        baseDetail();

        const product = findProduct(
            params.get("id")
        );

        if (!product || canBuy()) return;

        const section = main.querySelector(
            ".product-detail"
        );

        const button = section?.querySelector(
            ".detail-actions .button"
        );

        if (!button) return;

        const status =
            section.querySelector(".muted");

        if (status) {

            status.textContent =
                "Coming soon. Request an email when " +
                "ordering opens and this item is available.";

        }

        bookingButton(button, product);

        const note = document.createElement("p");

        note.className = "muted";

        note.textContent =
            "Free booking of interest only. " +
            "No advance payment. Stock is not reserved.";

        section.querySelector(
            ".detail-actions"
        ).after(note);

    };

    // SAVE CUSTOMER BOOKING

    const baseNotify = notifyRestock;

    notifyRestock = async function (id) {

        if (publicOpen()) {
            return baseNotify(id);
        }

        if (!canBook()) {
            return toast("Bookings are not open yet.");
        }

        if (!requireAccount()) return;

        const { error } = await db.rpc(
            "request_restock",
            {
                p_product_id: id
            }
        );

        if (error) {
            return toast(error.message);
        }

        await loadAccount();

        renderCurrentPage();

        toast(
            "Booking requested! We'll email you when " +
            "this jewellery is available to order."
        );

    };

    // PREVENT PURCHASES BEFORE OPENING

    const baseAdd = addCart;

    addCart = function (id) {

        if (!canBuy()) {

            return toast(
                "Online ordering is opening soon. " +
                "Book your favourite instead."
            );

        }

        return baseAdd(id);

    };

    // COMING SOON PAGE

    const comingSoonPage = title => {

        main.innerHTML = pageHeader(title) +

            '<section class="page-section">' +

            '<div class="panel account-panel form-panel">' +

            '<h2>Opening soon</h2>' +

            '<p>' + e(message()) + '</p>' +

            '<a class="button" href="?page=shop">' +

            'Explore the collection</a>' +

            '</div></section>';

    };

    const baseCart = renderCart;
    const baseCheckout = renderCheckout;

    renderCart = function () {

        return canBuy()
            ? baseCart()
            : comingSoonPage("Shopping Bag");

    };

    renderCheckout = function () {

        return canBuy()
            ? baseCheckout()
            : comingSoonPage("Online Ordering");

    };

    // WEBSITE OPENING SOON MESSAGES

    const baseRender = renderCurrentPage;

    renderCurrentPage = function () {

        baseRender();

        if (page === "admin") return;

        if (!publicOpen()) {

            const announcement =
                $("#announcement-text");

            if (announcement) {

                announcement.textContent =
                    "✦ IYARA LUXE — Opening Soon ✦";

            }

            const notice =
                document.createElement("p");

            notice.className = "store-status";

            notice.textContent = message() +

                (
                    !canBook()

                        ? " Email bookings will open when " +
                          "our account system is ready."

                        : ""
                );

            main.prepend(notice);

            const account = main.querySelector(
                ".account-panel"
            );

            if (page === "account" && account) {

                for (
                    const heading of
                    account.querySelectorAll("h3")
                ) {

                    if (
                        heading.textContent ===
                        "My stock alerts"
                    ) {

                        heading.textContent =
                            "My bookings & stock alerts";

                    }

                }

            }

            if (page === "home") {

                const benefits =
                    main.querySelectorAll(".benefits p");

                if (benefits[0]) {

                    benefits[0].textContent =
                        "India delivery — Coming soon";

                }

                if (benefits[1]) {

                    benefits[1].textContent =
                        "Secure checkout — Coming soon";

                }

                const offer = main.querySelector(
                    ".offer-copy a.button"
                );

                if (offer) {

                    offer.textContent =
                        "Explore Collection →";

                }

            }

        }

    };

    // ADMIN DASHBOARD — BOOKINGS

    tabLinks.push([
        "bookings",
        "Launch bookings"
    ]);

    const baseRefresh = refreshBusiness;

    refreshBusiness = async function () {

        if (adminTab !== "bookings") {

            return baseRefresh();

        }

        const node = $("#business-content");

        if (!node || !isOwner()) return;

        try {

            const rows = await rpcCommerce(
                "admin_booking_demand"
            );

            if (!node.isConnected) return;

            node.innerHTML =

                '<div class="panel">' +

                '<h2>Launch bookings & stock alerts</h2>' +

                '<p class="muted">' +

                'Interest only, not sales. ' +

                'No inventory is reserved. ' +

                'Pending customers receive email only ' +

                'when the store is open and the item ' +

                'is in stock.</p>' +

                table(

                    [
                        "Product",
                        "Pending",
                        "Notified",
                        "Cancelled"
                    ],

                    rows.map(r => [

                        e(r.name),
                        e(r.pending),
                        e(r.notified),
                        e(r.cancelled)

                    ])

                ) +

                '</div>';

        } catch (error) {

            node.innerHTML = bad(error.message);

        }

    };

})();