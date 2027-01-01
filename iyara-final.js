"use strict";

/* =========================================
   IYARA LUXE
   FINAL WEBSITE IMPROVEMENTS
========================================= */

(() => {

    const style = document.createElement("style");

    style.id = "iyara-final-style";

    style.textContent = `

        /* INNER PAGE SPACING */

        #main-content > .page-banner {
            padding: 36px 20px;
        }

        #main-content > .page-banner h1 {
            font-size: clamp(34px, 4vw, 52px);
        }

        #main-content > .page-banner p:empty {
            display: none;
        }

        /* COMPACT ACCOUNT LAYOUT */

        #main-content:has(#login-form) > .page-banner {
            padding: 24px 16px;
        }

        #main-content:has(#login-form) > .breadcrumb,
        #main-content:has(#login-form) > .page-section {
            max-width: 510px;
            margin: 0 auto;
        }

        #main-content:has(#login-form) > .breadcrumb {
            padding: 15px 20px 0;
        }

        #main-content:has(#login-form) > .page-section {
            padding: 18px 20px 40px;
        }

        #main-content .account-panel {
            margin-inline: auto;
            width: 100%;
        }

        #main-content:has(#login-form) .account-panel {
            max-width: 470px;
            gap: 12px;
            padding: 24px;
        }

        #main-content:has(#login-form) .account-panel h2 {
            margin: 0 0 4px;
        }

        #login-form {
            gap: 12px;
        }

        #login-message:empty {
            display: none;
        }

        .iyara-account-note {
            font-size: 13px;
            color: #765f57;
        }

        /* EMPTY COLLECTION DESIGN */

        .iyara-empty {
            grid-column: 1 / -1;
            padding: 30px 18px;
            text-align: center;
            border: 1px solid #dfc8bd;
            border-radius: 12px;
            background: #fff8f0b0;
        }

        .iyara-empty h2 {
            font-size: 27px;
            margin: 0 0 8px;
        }

        .iyara-empty p {
            color: #745b52;
            margin: 0;
        }

        .iyara-empty .button {
            margin-top: 16px;
        }

        [hidden].iyara-hidden {
            display: none !important;
        }

        /* PRODUCT PHOTOGRAPHS */

        .category .photo-slot.iyara-no-photo {
            min-height: 0;
            aspect-ratio: 1 / .56;
        }

        .photo-slot.iyara-no-photo {
            background: linear-gradient(
                135deg,
                #f2dfd3,
                #fff8f0,
                #e5c8bb
            );
        }

        .photo-slot.iyara-no-photo > span {
            border: 0;
            background: transparent;
            color: #785347;
        }

        .product-card .photo-slot img,
        .product-detail > .photo-slot img {
            object-fit: contain;
            background: #fff8f0;
        }

        /* PRODUCT CARDS */

        .product-card {
            border-radius: 10px;
            min-width: 0;
        }

        .product-info h3 {
            overflow-wrap: anywhere;
        }

        .product-info .button {
            width: 100%;
            white-space: normal;
            min-height: 42px;
        }

        .product-detail > div {
            min-width: 0;
        }

        .product-detail .detail-actions {
            align-items: center;
        }

        .store-status {
            line-height: 1.55;
        }

        /* ADMIN PHOTO PREVIEW */

        #iyara-photo-preview {
            margin: 0;
        }

        #iyara-photo-preview img {
            width: min(180px,100%);
            height: 180px;
            object-fit: contain;
            border: 1px solid #dfc8bd;
            border-radius: 10px;
            background: #fff8f0;
        }

        #iyara-photo-preview figcaption {
            font-size: 13px;
            color: #765f57;
        }

        .admin-layout > *,
        .commerce-columns > * {
            min-width: 0;
        }

        .commerce-table-scroll {
            max-width: 100%;
            overflow-x: auto;
        }

        /* MOBILE RESPONSIVE DESIGN */

        @media (max-width: 720px) {

            #main-content > .page-banner {
                padding: 24px 15px;
            }

            #main-content:has(#login-form) > .page-section {
                padding: 16px 14px 30px;
            }

            #main-content:has(#login-form) .account-panel {
                padding: 20px;
            }

            .product-grid {
                gap: 12px;
                grid-template-columns:
                    repeat(2,minmax(0,1fr));
            }

            .product-info {
                padding: 12px 8px;
            }

            .product-info h3 {
                font-size: 18px;
            }

            .product-info .button {
                padding: 10px 6px;
                font-size: 12px;
            }

            .detail-actions .button {
                flex: 1 1 145px;
                text-align: center;
            }

            .iyara-empty {
                padding: 24px 12px;
            }

        }

    `;

    document.head.append(style);

    if (
        typeof renderCurrentPage !== "function" ||
        typeof renderGrid !== "function"
    ) return;


    /* =====================================
       WEBSITE LINKS
    ===================================== */

    const instagram =
        "https://www.instagram.com/invites/contact/?utm_content=atsdmpq&avpt=10os5stsdqfj4";

    const publicSite =
        "https://sufiyanadaf00-star.github.io/IYARA/";


    /* =====================================
       DISABLE DEMONSTRATION PRODUCTS
    ===================================== */

    if (
        typeof backendConfigured !== "undefined" &&
        !backendConfigured
    ) {

        products = [];

    }


    /* =====================================
       IMPROVED PHOTO DISPLAY
    ===================================== */

    const originalFill = fillPhoto;

    fillPhoto = function (element, source, label) {

        const photo = safeImage(source);

        const ownerView = isOwner();

        originalFill(element, source, label);

        const placeholder = () => {

            element.classList.add("iyara-no-photo");

            const span = document.createElement("span");

            span.textContent = ownerView
                ? "Add photo"
                : "Photo coming soon";

            element.replaceChildren(span);

        };

        if (!photo) {

            placeholder();

        } else {

            element.classList.remove("iyara-no-photo");

            const img = element.querySelector("img");

            if (img) {

                img.onerror = placeholder;

            }

        }

    };


    /* =====================================
       CATEGORY PHOTOS
    ===================================== */

    const originalPhotos = renderPhotos;

    renderPhotos = function () {

        originalPhotos();

        const ownerView = isOwner();

        for (const item of activeProducts()) {

            const key = slug(item.category);

            if (!item.image || sitePhotos[key]) {
                continue;
            }

            const slot = document.querySelector(
                '[data-photo="' + key + '"]'
            );

            if (
                slot?.classList.contains(
                    "iyara-no-photo"
                )
            ) {

                fillPhoto(
                    slot,
                    item.image,
                    item.category
                );

            }

        }

        for (
            const selector of [
                ".collection-section",
                ".offer-banner"
            ]
        ) {

            const section = main.querySelector(selector);

            if (!section) continue;

            const slots = [
                ...section.querySelectorAll("[data-photo]")
            ];

            const missing =
                slots.length > 0 &&
                slots.some(slot =>
                    slot.classList.contains(
                        "iyara-no-photo"
                    )
                );

            section.hidden = !ownerView && missing;

            section.classList.toggle(
                "iyara-hidden",
                section.hidden
            );

        }

    };


    /* =====================================
       PRODUCT COLLECTION EMPTY STATES
    ===================================== */

    const originalGrid = renderGrid;

    renderGrid = function (selector, items) {

        originalGrid(selector, items);

        const grid = document.querySelector(selector);

        if (!grid) return;

        const section = grid.closest(".products-section");

        if (
            section &&
            [
                "#featured",
                "#related-products",
                "#new-arrivals"
            ].includes(selector)
        ) {

            section.hidden =
                items.length === 0 &&
                (
                    selector !== "#new-arrivals" ||
                    activeProducts().length > 0
                );

            section.classList.toggle(
                "iyara-hidden",
                section.hidden
            );

        }

        if (items.length) return;

        const empty = document.createElement("div");

        empty.className = "iyara-empty";

        const heading = document.createElement("h2");

        const text = document.createElement("p");

        const hasProducts =
            activeProducts().length > 0;

        if (
            selector === "#search-results" &&
            hasProducts
        ) {

            heading.textContent =
                "No matching jewellery";

            text.textContent =
                "Try a different product name or category.";

        } else if (
            selector === "#wishlist-grid" ||
            page === "wishlist"
        ) {

            heading.textContent =
                "Your wishlist is empty";

            text.textContent =
                "Save your favourite pieces here.";

        } else if (
            !backendConfigured || catalogueError
        ) {

            heading.textContent =
                "The collection is temporarily unavailable";

            text.textContent =
                "Please try again shortly.";

        } else if (hasProducts) {

            heading.textContent =
                "More pieces are on the way";

            text.textContent =
                "Discover the rest of our collection.";

        } else {

            heading.textContent =
                "Our collection is coming soon";

            text.textContent =
                "We're preparing beautiful pieces for our launch.";

        }

        empty.append(heading, text);

        if (
            hasProducts &&
            page !== "shop" &&
            selector !== "#search-results"
        ) {

            const link = document.createElement("a");

            link.className = "button";

            link.href = "?page=shop";

            link.textContent = "Explore Collection";

            empty.append(link);

        }

        grid.replaceChildren(empty);

    };


    /* =====================================
       CUSTOMER AND ADMIN AUTHENTICATION
    ===================================== */

    const originalAccount = renderAccount;

    renderAccount = function () {

        originalAccount();

        const form =
            document.getElementById("login-form");

        if (
            !form ||
            !db ||
            typeof accountMode === "undefined" ||
            typeof recovering === "undefined"
        ) return;

        const submit = form.querySelector(
            'button[type="submit"]'
        );

        const output =
            document.getElementById("login-message");

        if (!submit || !output) return;

        let busy = false;

        form.onsubmit = async event => {

            event.preventDefault();

            if (
                busy ||
                !form.reportValidity()
            ) return;

            busy = true;

            submit.disabled = true;

            form.setAttribute(
                "aria-busy",
                "true"
            );

            const label = submit.textContent;

            submit.textContent = "Please wait...";

            output.textContent = "";

            const email =
                document.getElementById(
                    "login-name"
                )?.value.trim();

            const input =
                document.getElementById(
                    "login-password"
                );

            const password = input?.value;

            const reset =
                page === "reset-password" ||
                recovering;

            const signup =
                accountMode === "signup" &&
                !reset;

            const forgot =
                accountMode === "forgot" &&
                !reset;

            try {

                /* UPDATE PASSWORD */

                if (reset) {

                    const { error } =
                        await db.auth.updateUser({
                            password
                        });

                    if (error) throw error;

                    recovering = false;

                    location.href = "?page=account";

                }

                /* FORGOT PASSWORD */

                else if (forgot) {

                    const { error } =
                        await db.auth.resetPasswordForEmail(
                            email,
                            {
                                redirectTo:
                                    publicSite +
                                    "?page=reset-password"
                            }
                        );

                    if (error) throw error;

                    output.textContent =
                        "If your account exists, check your inbox for the reset link.";

                }

                /* CREATE ACCOUNT */

                else if (signup) {

                    const { error } =
                        await db.auth.signUp({

                            email,

                            password,

                            options: {

                                emailRedirectTo:
                                    publicSite +
                                    "?page=account"

                            }

                        });

                    if (error) throw error;

                    output.textContent =
                        "Check your email and verify your account before signing in.";

                }

                /* SIGN IN */

                else {

                    const { error } =
                        await db.auth.signInWithPassword({

                            email,

                            password

                        });

                    if (error) throw error;

                    await loadAccount();

                    if (!authUser) {

                        throw new Error(
                            "Could not confirm your session. Please try again."
                        );

                    }

                    if (
                        typeof returnAfterLogin ===
                        "function"
                    ) {

                        returnAfterLogin();

                    } else {

                        location.href = isOwner()
                            ? "?page=admin"
                            : "?page=account";

                    }

                }

            } catch (error) {

                const message = String(
                    error?.message ||
                    "Unable to complete your request."
                );

                output.textContent =
                    /failed to fetch|network|timeout/i.test(message)

                    ? "We couldn't reach the account service. Check your connection and try again."

                    : message;

            } finally {

                if (input) {

                    input.value = "";

                }

                busy = false;

                if (form.isConnected) {

                    form.removeAttribute(
                        "aria-busy"
                    );

                    submit.disabled = false;

                    submit.textContent = label;

                }

            }

        };

    };


    /* =====================================
       ADMIN PRODUCT FORM
    ===================================== */

    const originalSetup = setupAdminForms;

    setupAdminForms = function () {

        originalSetup();

        const form =
            document.getElementById("product-form");

        const file =
            document.getElementById("product-upload");

        if (!form || !file) return;

        const submit = form.querySelector(
            "button[type=submit], button:not([type])"
        );

        const originalSubmit = form.onsubmit;

        if (submit && originalSubmit) {

            let saving = false;

            form.onsubmit = async event => {

                event.preventDefault();

                if (
                    saving ||
                    !form.reportValidity()
                ) return;

                saving = true;

                const previous =
                    submit.textContent;

                submit.disabled = true;

                submit.textContent =
                    "Saving product...";

                try {

                    await originalSubmit.call(
                        form,
                        event
                    );

                } catch (error) {

                    toast(
                        error?.message ||
                        "Could not save product."
                    );

                } finally {

                    saving = false;

                    submit.disabled = false;

                    submit.textContent = previous;

                }

            };

        }


        /* PRODUCT IMAGE PREVIEW */

        file.addEventListener("change", () => {

            form.querySelector(
                "#iyara-photo-preview"
            )?.remove();

            const selected = file.files[0];

            if (!selected) return;

            const figure =
                document.createElement("figure");

            figure.id = "iyara-photo-preview";

            const img =
                document.createElement("img");

            const caption =
                document.createElement("figcaption");

            const url =
                URL.createObjectURL(selected);

            img.alt =
                "Selected product photograph";

            img.onload =
                img.onerror =
                    () => URL.revokeObjectURL(url);

            img.src = url;

            caption.textContent =
                "Photo preview - save product to upload.";

            figure.append(img, caption);

            file.closest("label")?.after(figure);

        });

        form.addEventListener("reset", () => {

            form.querySelector(
                "#iyara-photo-preview"
            )?.remove();

        });

    };


    /* =====================================
       CLEAR PHOTO WHEN EDITING ANOTHER ITEM
    ===================================== */

    if (typeof editProduct === "function") {

        const originalEdit = editProduct;

        editProduct = function (id) {

            if (isOwner()) {

                const input =
                    document.getElementById(
                        "product-upload"
                    );

                if (input) {

                    input.value = "";

                }

                document.getElementById(
                    "iyara-photo-preview"
                )?.remove();

            }

            return originalEdit(id);

        };

    }


    /* =====================================
       CONNECT INSTAGRAM ACROSS THE WEBSITE
    ===================================== */

    const originalRender = renderCurrentPage;

    renderCurrentPage = function () {

        originalRender();

        document.querySelectorAll(
            'a[href*="instagram.com"]'
        ).forEach(link => {

            link.href = instagram;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

        });

    };

})();