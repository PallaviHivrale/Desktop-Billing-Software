document.addEventListener("DOMContentLoaded", () => {
const CUSTOMER_API = "/api/customers";
const INVOICE_API = "/api/invoices";
const PRODUCT_ENDPOINTS = ["/api/products", "/products"];

let customers = [];
let topCustomerId = null;
let selectedCustomerId = "";

let allProducts = [];
let selectedItems = [];
let userEditedPaidAmount = false;

let savedDraftsCache = [];
let invoiceHistoryCache = [];
let activePreviewRecord = null;
let activePreviewIsDraft = false;

// Customer Elements
const customerSelect = document.getElementById("billingCustomerSelect");
const searchInput = document.getElementById("customerSearchInput");
const customerDropdownList = document.getElementById("customerDropdownList");
const invoiceDateInput = document.getElementById("invoiceDateInput");

const detailsBox = document.getElementById("selectedCustomerDetails");
const custDetailName = document.getElementById("custDetailName");
const custDetailMobile = document.getElementById("custDetailMobile");
const custDetailEmail = document.getElementById("custDetailEmail");
const custDetailGst = document.getElementById("custDetailGst");
const custDetailAddress = document.getElementById("custDetailAddress");

// Register Customer Modal Elements
const openModalBtn = document.getElementById("openRegisterCustomerBtn");
const modal = document.getElementById("registerCustomerModal");
const closeModalBtn = document.getElementById("closeRegisterModalBtn");
const cancelModalBtn = document.getElementById("cancelRegisterModalBtn");
const registerForm = document.getElementById("registerCustomerForm");
const modalAlert = document.getElementById("registerModalAlert");
const saveBtn = document.getElementById("saveRegisterCustomerBtn");

// Product Selection & Selector Modal Elements
const selectedProductsTbody = document.getElementById("selectedProductsTableBody");
const productEmptyStateBox = document.getElementById("productEmptyStateBox");
const addMoreProductBtn = document.getElementById("addMoreProductBtn");
const openProductSelectorBtn = document.getElementById("openProductSelectorBtn");
const productSelectorModal = document.getElementById("productSelectorModal");
const closeProductModalBtn = document.getElementById("closeProductModalBtn");
const doneProductModalBtn = document.getElementById("doneProductModalBtn");
const modalProductSearchInput = document.getElementById("modalProductSearchInput");
const modalCategoryFilter = document.getElementById("modalCategoryFilter");
const modalProductListBody = document.getElementById("modalProductListBody");

// Bill Summary & Payment Elements
const summarySubtotalEl = document.getElementById("summarySubtotal");
const summaryTotalGstEl = document.getElementById("summaryTotalGst");
const discountPercentInput = document.getElementById("discountPercentInput");
const summaryDiscountAmountEl = document.getElementById("summaryDiscountAmount");
const summaryFinalPayableEl = document.getElementById("summaryFinalPayable");
const paymentModeSelect = document.getElementById("paymentModeSelect");
const paidAmountInput = document.getElementById("paidAmountInput");
const paymentStatusBadge = document.getElementById("paymentStatusBadge");
const saveAsDraftBtn = document.getElementById("saveAsDraftBtn");
const generateInvoiceBtn = document.getElementById("generateInvoiceBtn");
const savedDraftsBtn = document.getElementById("savedDraftsBtn");
const savedDraftsCountEl = document.getElementById("savedDraftsCount");
const invoiceHistoryBtn = document.getElementById("invoiceHistoryBtn");

// Drafts, History & Invoice Preview Modal Elements
const savedDraftsModal = document.getElementById("savedDraftsModal");
const closeDraftsModalBtn = document.getElementById("closeDraftsModalBtn");
const savedDraftsTableBody = document.getElementById("savedDraftsTableBody");

const draftPreviewModal = document.getElementById("draftInvoicePreviewModal");
const closeDraftPreviewModalBtn = document.getElementById("closeDraftPreviewModalBtn");
const prevCloseBtn = document.getElementById("prevCloseBtn");
const prevEditDraftBtn = document.getElementById("prevEditDraftBtn");
const prevPrintBtn = document.getElementById("prevPrintBtn");
const prevSavedBadgeBtn = document.getElementById("prevSavedBadgeBtn");

const invoiceHistoryModal = document.getElementById("invoiceHistoryModal");
const closeHistoryModalBtn = document.getElementById("closeHistoryModalBtn");
const historySearchInput = document.getElementById("historySearchInput");
const invoiceHistoryTableBody = document.getElementById("invoiceHistoryTableBody");

const toastEl = document.getElementById("billingToast");
let toastTimer = null;

setTodayDate();
ensureBackToBillingButtonInHistory();
loadCustomers();
loadProducts();
loadDraftsCount();
renderSelectedProductsTable();
updateBillSummary();

// Searchable Customer Combobox Functions (ID & Name only)
function getFilteredCustomers(query = "") {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return customers;

    return customers.filter(c =>
        String(c.name || "").toLowerCase().includes(q) ||
        String(c.id || "").toLowerCase().includes(q)
    );
}

function applySelectedCustomer(customer, updateInputText = true, closeMenu = true) {
    if (!customer) {
        selectedCustomerId = "";
        if (customerSelect) customerSelect.value = "";
        if (updateInputText && searchInput) searchInput.value = "";
        hideCustomerDetails();
        if (closeMenu && customerDropdownList) {
            customerDropdownList.style.display = "none";
        }
        return;
    }

    selectedCustomerId = String(customer.id);
    if (customerSelect) customerSelect.value = String(customer.id);
    if (updateInputText && searchInput) {
        searchInput.value = `${customer.id} - ${customer.name || "Unnamed"}`;
    }
    showCustomerDetails(customer);

    if (closeMenu && customerDropdownList) {
        customerDropdownList.style.display = "none";
    }
}

function renderDropdown(query = "", showMenu = true, preferredSelectId = "") {
    if (!customerDropdownList) return;

    if (preferredSelectId) {
        const matchedPref = customers.find(c => String(c.id) === String(preferredSelectId));
        if (matchedPref) {
            applySelectedCustomer(matchedPref, true, !showMenu);
        }
    } else if (selectedCustomerId && !customers.some(c => String(c.id) === String(selectedCustomerId))) {
        applySelectedCustomer(null, false, false);
    }

    const filtered = getFilteredCustomers(query);
    customerDropdownList.innerHTML = "";

    if (!filtered.length) {
        const emptyLi = document.createElement("li");
        emptyLi.className = "customer-dropdown-item";
        emptyLi.textContent = "No matching customer found";
        customerDropdownList.appendChild(emptyLi);
    } else {
        filtered.forEach(c => {
            const li = document.createElement("li");
            li.className = "customer-dropdown-item";
            if (String(c.id) === String(selectedCustomerId)) {
                li.classList.add("active");
            }
            li.textContent = `${c.id} - ${c.name || "Unnamed"}${c.mobile ? ` (${c.mobile})` : ""}`;

            li.addEventListener("mousedown", (e) => {
                e.preventDefault();
                applySelectedCustomer(c, true, true);
            });

            customerDropdownList.appendChild(li);
        });
    }

    customerDropdownList.style.display = showMenu ? "block" : "none";
}

if (searchInput) {
    searchInput.addEventListener("focus", () => {
        const currentText = searchInput.value.trim();
        const isAlreadySelectedLabel = customers.some(
            c => `${c.id} - ${c.name || "Unnamed"}` === currentText
        );
        renderDropdown(isAlreadySelectedLabel ? "" : currentText, true);
    });

    searchInput.addEventListener("input", () => {
        const q = searchInput.value.trim().toLowerCase();
        const matches = getFilteredCustomers(q);

        if (!q) {
            applySelectedCustomer(null, false, false);
            renderDropdown("", true);
            return;
        }

        if (matches.length === 1) {
            applySelectedCustomer(matches[0], false, false);
        } else {
            selectedCustomerId = "";
            if (customerSelect) customerSelect.value = "";
            hideCustomerDetails();
        }

        renderDropdown(q, true);
    });
}

document.addEventListener("click", (e) => {
    if (customerDropdownList && !e.target.closest("#customerCombobox")) {
        customerDropdownList.style.display = "none";
    }
});

// Customer Events
if (customerSelect) {
    customerSelect.addEventListener("change", () => {
        const selected = customers.find(c => String(c.id) === String(customerSelect.value));
        if (selected) {
            applySelectedCustomer(selected, true, true);
        } else {
            applySelectedCustomer(null, false, true);
        }
    });
}

openModalBtn.addEventListener("click", () => {
    registerForm.reset();
    modalAlert.textContent = "";
    modalAlert.classList.remove("show-error");
    modal.classList.add("active");
});

closeModalBtn.addEventListener("click", () => modal.classList.remove("active"));
cancelModalBtn.addEventListener("click", () => modal.classList.remove("active"));

modal.addEventListener("click", (e) => {
    if (e.target === modal) {
        modal.classList.remove("active");
    }
});

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    modalAlert.textContent = "";
    modalAlert.classList.remove("show-error");

    const name = document.getElementById("regCustomerName").value.trim();
    const mobile = document.getElementById("regCustomerMobile").value.trim();
    const email = document.getElementById("regCustomerEmail").value.trim();
    const gstNumber = document.getElementById("regCustomerGst").value.trim().toUpperCase();
    const address = document.getElementById("regCustomerAddress").value.trim();

    if (!name || !/^\d{10}$/.test(mobile) || !address) {
        modalAlert.textContent = "Please enter valid Name, 10-digit Mobile, and Address.";
        modalAlert.classList.add("show-error");
        return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
        const res = await fetch(CUSTOMER_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name,
                mobile,
                email: email || null,
                gstNumber: gstNumber || null,
                address
            })
        });

        if (!res.ok) {
            throw new Error(await res.text() || "Failed to save customer");
        }

        const saved = await res.json();
        const created = saved.data || saved;
        topCustomerId = created.id || null;

        if (searchInput) searchInput.value = "";
        await loadCustomers(topCustomerId);

        modal.classList.remove("active");
        showToast("Customer registered successfully.");
    } catch (err) {
        modalAlert.textContent = err.message || "Could not save customer.";
        modalAlert.classList.add("show-error");
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save & Select Customer";
    }
});

// Product Selector Modal Events
if (openProductSelectorBtn) {
    openProductSelectorBtn.addEventListener("click", async () => {
        if (modalProductSearchInput) modalProductSearchInput.value = "";
        if (modalCategoryFilter) modalCategoryFilter.value = "ALL";
        if (!allProducts.length) {
            await loadProducts();
        }
        populateCategoryFilter();
        renderModalProductList("");
        if (productSelectorModal) {
            productSelectorModal.classList.add("active");
        }
    });
}

if (addMoreProductBtn && openProductSelectorBtn) {
    addMoreProductBtn.addEventListener("click", () => {
        openProductSelectorBtn.click();
    });
}

if (closeProductModalBtn && productSelectorModal) {
    closeProductModalBtn.addEventListener("click", () => {
        productSelectorModal.classList.remove("active");
    });
}

if (doneProductModalBtn && productSelectorModal) {
    doneProductModalBtn.addEventListener("click", () => {
        productSelectorModal.classList.remove("active");
    });
}

if (productSelectorModal) {
    productSelectorModal.addEventListener("click", (e) => {
        if (e.target === productSelectorModal) {
            productSelectorModal.classList.remove("active");
        }
    });
}

if (modalProductSearchInput) {
    modalProductSearchInput.addEventListener("input", () => {
        renderModalProductList(modalProductSearchInput.value.trim().toLowerCase());
    });
}

if (modalCategoryFilter) {
    modalCategoryFilter.addEventListener("change", () => {
        renderModalProductList(modalProductSearchInput ? modalProductSearchInput.value.trim().toLowerCase() : "");
    });
}

// Bill Summary & Payment Events
if (discountPercentInput) {
    discountPercentInput.addEventListener("input", () => {
        userEditedPaidAmount = false;
        updateBillSummary();
    });
}

if (paidAmountInput) {
    paidAmountInput.addEventListener("input", () => {
        userEditedPaidAmount = true;
        updatePaymentStatusOnly();
    });
}

if (saveAsDraftBtn) {
    saveAsDraftBtn.addEventListener("click", () => submitInvoice("DRAFT"));
}

if (generateInvoiceBtn) {
    generateInvoiceBtn.addEventListener("click", () => submitInvoice("GENERATED"));
}

// Saved Drafts Modal Events
if (savedDraftsBtn && savedDraftsModal) {
    savedDraftsBtn.addEventListener("click", async () => {
        savedDraftsModal.classList.add("active");
        await openSavedDraftsList();
    });
}

if (closeDraftsModalBtn && savedDraftsModal) {
    closeDraftsModalBtn.addEventListener("click", () => savedDraftsModal.classList.remove("active"));
}

if (savedDraftsModal) {
    savedDraftsModal.addEventListener("click", (e) => {
        if (e.target === savedDraftsModal) savedDraftsModal.classList.remove("active");
    });
}

// Invoice History Modal Events
if (invoiceHistoryBtn && invoiceHistoryModal) {
    invoiceHistoryBtn.addEventListener("click", async () => {
        if (historySearchInput) historySearchInput.value = "";
        ensureBackToBillingButtonInHistory();
        invoiceHistoryModal.classList.add("active");
        await openInvoiceHistoryList();
    });
}

if (closeHistoryModalBtn && invoiceHistoryModal) {
    closeHistoryModalBtn.addEventListener("click", () => invoiceHistoryModal.classList.remove("active"));
}

if (invoiceHistoryModal) {
    invoiceHistoryModal.addEventListener("click", (e) => {
        if (e.target === invoiceHistoryModal) invoiceHistoryModal.classList.remove("active");
    });
}

if (historySearchInput) {
    historySearchInput.addEventListener("input", () => {
        renderInvoiceHistoryRows(historySearchInput.value.trim().toLowerCase());
    });
}

// Draft / Tax Invoice Preview Modal Events
if (closeDraftPreviewModalBtn && draftPreviewModal) {
    closeDraftPreviewModalBtn.addEventListener("click", () => draftPreviewModal.classList.remove("active"));
}

if (prevCloseBtn && draftPreviewModal) {
    prevCloseBtn.addEventListener("click", () => draftPreviewModal.classList.remove("active"));
}

if (draftPreviewModal) {
    draftPreviewModal.addEventListener("click", (e) => {
        if (e.target === draftPreviewModal) draftPreviewModal.classList.remove("active");
    });
}

if (prevEditDraftBtn && draftPreviewModal) {
    prevEditDraftBtn.addEventListener("click", () => {
        if (!activePreviewRecord) return;
        loadRecordIntoBillingForm(activePreviewRecord);
        draftPreviewModal.classList.remove("active");
        showToast("Draft loaded into billing form for editing.");
    });
}

if (prevPrintBtn) {
    prevPrintBtn.addEventListener("click", () => {
        window.print();
    });
}

if (prevSavedBadgeBtn) {
    prevSavedBadgeBtn.addEventListener("click", async () => {
        await savePreviewDraft();
    });
}

// Back to Billing Navigation Helper
function ensureBackToBillingButtonInHistory() {
    if (!invoiceHistoryModal || document.getElementById("backToBillingBtn")) return;

    const header = closeHistoryModalBtn
        ? closeHistoryModalBtn.parentElement
        : invoiceHistoryModal.querySelector(".modal-header, header, .history-header");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "backToBillingBtn";
    btn.textContent = "Back to Billing";
    btn.style.cssText = `
        padding: 6px 12px;
        border-radius: 6px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        margin-right: 8px;
    `;

    btn.addEventListener("click", () => {
        invoiceHistoryModal.classList.remove("active");
        if (searchInput) searchInput.focus();
    });

    if (closeHistoryModalBtn && header) {
        header.insertBefore(btn, closeHistoryModalBtn);
    } else if (header) {
        header.appendChild(btn);
    }
}

// Invoice Backend Functions
async function loadDraftsCount() {
    try {
        const res = await fetch(`${INVOICE_API}/drafts`);
        if (!res.ok) return;
        const drafts = await res.json();
        const list = Array.isArray(drafts) ? drafts : (drafts.data || []);
        savedDraftsCache = list;
        if (savedDraftsCountEl) {
            savedDraftsCountEl.textContent = String(list.length);
        }
    } catch (err) {
        console.warn("Could not load drafts count:", err);
    }
}

async function savePreviewDraft() {
    if (!activePreviewRecord) return;

    const custId = Number(
        activePreviewRecord.customerId ??
        (activePreviewRecord.customer && activePreviewRecord.customer.id) ??
        selectedCustomerId ??
        (customerSelect && customerSelect.value) ??
        0
    );

    const rawItems = Array.isArray(activePreviewRecord.items) && activePreviewRecord.items.length
        ? activePreviewRecord.items
        : selectedItems;

    if (!custId) {
        showToast("Customer information is missing to save draft.", "error");
        return;
    }
    if (!rawItems.length) {
        showToast("At least one item is required to save draft.", "error");
        return;
    }

    const mappedItems = rawItems.map(item => {
        let pid = item.productId ?? (item.product && (item.product.id ?? item.product.productId));

        if (!pid) {
            const itemName = String(item.productName || item.name || "").trim().toLowerCase();
            const matchedProd = allProducts.find(
                p => String(getProductName(p)).trim().toLowerCase() === itemName
            );
            if (matchedProd) {
                pid = getProductId(matchedProd);
            }
        }

        return {
            productId: Number(pid),
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice ?? item.price ?? 0),
            gstRate: Number(item.gstRate ?? item.gst ?? 0)
        };
    });

    if (mappedItems.some(it => !it.productId || Number.isNaN(it.productId) || it.productId <= 0)) {
        showToast("Cannot save draft: product ID missing. Click Edit and re-select the product.", "error");
        return;
    }

    let calcSubtotal = 0;
    let calcGst = 0;
    mappedItems.forEach(it => {
        const base = it.unitPrice * it.quantity;
        calcSubtotal += base;
        calcGst += (base * it.gstRate) / 100;
    });

    const grossTotal = calcSubtotal + calcGst;
    const discountPct = Number(
        activePreviewRecord.discountPercent ??
        (discountPercentInput ? discountPercentInput.value : 0) ??
        0
    );
    const discountAmount = (grossTotal * discountPct) / 100;
    const finalPayable = Number(
        activePreviewRecord.finalPayable ??
        activePreviewRecord.totalPayable ??
        Math.max(0, grossTotal - discountAmount)
    );
    const paidAmount = Number(
        activePreviewRecord.paidAmount ??
        (paidAmountInput ? paidAmountInput.value : finalPayable) ??
        0
    );

    const payload = {
        customerId: custId,
        invoiceDate: activePreviewRecord.invoiceDate || (invoiceDateInput ? invoiceDateInput.value : ""),
        status: "DRAFT",
        paymentMode: activePreviewRecord.paymentMode || (paymentModeSelect && paymentModeSelect.value) || null,
        discountPercent: discountPct,
        paidAmount: paidAmount,
        items: mappedItems
    };

    const draftId = activePreviewRecord.id;
    const url = INVOICE_API;
    const method = "POST";

    if (draftId) {
        payload.id = draftId;
    }

    if (prevSavedBadgeBtn) {
        prevSavedBadgeBtn.disabled = true;
        prevSavedBadgeBtn.textContent = "Saving...";
    }

    try {
        const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const sentIds = payload.items.map(i => i.productId).join(",");
            throw new Error(`${data.message || data.error || "Failed to save invoice"} [sent: ${sentIds}]`);
        }

        const savedRecord = (data && typeof data === "object" && data.data && !data.invoiceNumber && !data.id)
            ? data.data
            : { ...payload, ...data, id: data.id ?? draftId };

        activePreviewRecord = savedRecord;
        activePreviewIsDraft = true;

        await loadDraftsCount();

        const footerMsg = document.getElementById("prevFooterMessage");
        if (footerMsg) {
            footerMsg.textContent = `Draft (${savedRecord.invoiceNumber || `DRAFT-${savedRecord.id || ""}`}) saved successfully.`;
        }

        if (prevSavedBadgeBtn) {
            prevSavedBadgeBtn.textContent = "Saved ✓";
            prevSavedBadgeBtn.classList.remove("is-dirty");
        }

        showToast("Draft saved successfully.", "success");
    } catch (err) {
        if (prevSavedBadgeBtn) {
            prevSavedBadgeBtn.textContent = "Save Draft";
            prevSavedBadgeBtn.classList.add("is-dirty");
        }
        showToast(err.message || "Could not save draft.", "error");
    } finally {
        if (prevSavedBadgeBtn) {
            prevSavedBadgeBtn.disabled = false;
        }
    }
}

async function submitInvoice(status) {
    const isDraft = status === "DRAFT";
    const activeCustId = selectedCustomerId || (customerSelect ? customerSelect.value : "");

    if (!activeCustId) {
        showToast("Please select a customer first.", "error");
        return;
    }
    if (!selectedItems.length) {
        showToast("Please add at least one product to the bill.", "error");
        return;
    }

    const hasInvalidProduct = selectedItems.some(
        item => !item.productId || Number.isNaN(Number(item.productId)) || Number(item.productId) <= 0
    );
    if (hasInvalidProduct) {
        showToast("One or more items have an invalid product ID. Please re-select the product.", "error");
        return;
    }

    if (!isDraft && (!paymentModeSelect || !paymentModeSelect.value)) {
        showToast("Please select a payment mode.", "error");
        return;
    }

    const summary = getComputedSummary();
    const payload = {
        customerId: Number(activeCustId),
        invoiceDate: invoiceDateInput.value,
        status: isDraft ? "DRAFT" : "GENERATED",
        paymentMode: paymentModeSelect && paymentModeSelect.value ? paymentModeSelect.value : null,
        discountPercent: summary.discountPct,
        paidAmount: summary.paidAmount,
        items: selectedItems.map(item => ({
            productId: Number(item.productId),
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            gstRate: Number(item.gstRate)
        }))
    };

    const activeBtn = isDraft ? saveAsDraftBtn : generateInvoiceBtn;
    if (activeBtn) activeBtn.disabled = true;

    try {
        const res = await fetch(INVOICE_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.message || "Failed to save invoice");
        }

        if (isDraft) {
            await loadDraftsCount();
            openInvoicePreviewModal(data, true);
            showToast("Draft saved successfully.", "success");
        } else {
            selectedItems = [];
            userEditedPaidAmount = false;
            if (discountPercentInput) discountPercentInput.value = "0";
            if (paidAmountInput) paidAmountInput.value = "0.00";
            if (paymentModeSelect) paymentModeSelect.value = "";
            renderSelectedProductsTable();
            await loadProducts();
            openInvoicePreviewModal(data, false);
        }
    } catch (err) {
        showToast(err.message || "Error while processing invoice.", "error");
    } finally {
        if (activeBtn) activeBtn.disabled = false;
    }
}

async function openInvoiceHistoryList() {
    if (!invoiceHistoryTableBody) return;
    invoiceHistoryTableBody.innerHTML = `<tr><td colspan="9" class="empty-table-cell">Loading invoices...</td></tr>`;

    try {
        const res = await fetch(INVOICE_API);
        if (!res.ok) throw new Error("Failed to load invoice history");
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.content || data.data || []);
        invoiceHistoryCache = list;
        renderInvoiceHistoryRows(historySearchInput ? historySearchInput.value.trim().toLowerCase() : "");
    } catch (err) {
        invoiceHistoryTableBody.innerHTML = `<tr><td colspan="9" class="empty-table-cell">Unable to load invoice history.</td></tr>`;
    }
}

function renderInvoiceHistoryRows(query = "") {
    if (!invoiceHistoryTableBody) return;
    const filtered = !query
        ? invoiceHistoryCache
        : invoiceHistoryCache.filter(inv => {
            const invNo = String(inv.invoiceNumber || inv.id || "").toLowerCase();
            const custName = String(inv.customerName || (inv.customer && inv.customer.name) || "").toLowerCase();
            return invNo.includes(query) || custName.includes(query);
        });

    if (!filtered.length) {
        invoiceHistoryTableBody.innerHTML = `<tr><td colspan="9" class="empty-table-cell">No matching invoices found.</td></tr>`;
        return;
    }

    invoiceHistoryTableBody.innerHTML = "";
    filtered.forEach(inv => {
        const custName = inv.customerName || (inv.customer && inv.customer.name) || `Customer #${inv.customerId || "-"}`;
        const payable = Number(inv.finalPayable ?? inv.totalPayable ?? inv.totalAmount ?? 0);
        const paid = Number(inv.paidAmount ?? 0);
        const balance = Math.max(0, +(payable - paid).toFixed(2));

        const paymentStatus = String(
            inv.paymentStatus ||
            (paid >= payable && payable > 0 ? "PAID" : (paid > 0 ? "PARTIAL" : "UNPAID"))
        ).toUpperCase();

        const badgeClass =
            paymentStatus === "PAID" ? "status-paid" :
            paymentStatus === "PARTIAL" ? "status-partial" : "status-unpaid";

        const isDraft = String(inv.status || "").toUpperCase() === "DRAFT";
        const canPayBalance = !isDraft && inv.id != null && balance > 0 && paymentStatus !== "PAID";

        const payBalanceBtnHtml = canPayBalance
            ? `<button type="button" class="inv-btn-sm-pay" style="background:#059669;color:#ffffff;border:none;padding:5px 10px;border-radius:5px;cursor:pointer;margin-right:6px;">Pay Balance</button>`
            : "";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${escapeHtml(inv.invoiceNumber || inv.id || "-")}</strong></td>
            <td>${escapeHtml(inv.invoiceDate || "-")}</td>
            <td>${escapeHtml(custName)}</td>
            <td>${escapeHtml(inv.paymentMode || "-")}</td>
            <td><strong>₹${formatCurrency(payable)}</strong></td>
            <td>₹${formatCurrency(paid)}</td>
            <td>₹${formatCurrency(balance)}</td>
            <td><span class="payment-status-badge ${badgeClass}">${escapeHtml(paymentStatus)}</span></td>
            <td style="text-align: right;">
                ${payBalanceBtnHtml}
                <button type="button" class="inv-btn-sm-open">View / Print</button>
            </td>
        `;

        const payBtn = tr.querySelector(".inv-btn-sm-pay");
        if (payBtn) {
            payBtn.addEventListener("click", () => openPayBalanceModal(inv));
        }

        tr.querySelector(".inv-btn-sm-open").addEventListener("click", () => {
            if (invoiceHistoryModal) invoiceHistoryModal.classList.remove("active");
            openInvoicePreviewModal(inv, isDraft);
        });

        invoiceHistoryTableBody.appendChild(tr);
    });
}

function openPayBalanceModal(inv) {
    const existing = document.getElementById("payBalanceModalBackdrop");
    if (existing) existing.remove();

    const payable = Number(inv.finalPayable ?? inv.totalPayable ?? inv.totalAmount ?? 0);
    const paid = Number(inv.paidAmount ?? 0);
    const balance = Math.max(0, +(payable - paid).toFixed(2));
    const customerName = inv.customerName || (inv.customer && inv.customer.name) || "Customer";
    const defaultMode = inv.paymentMode && inv.paymentMode !== "-" ? inv.paymentMode : "Cash";

    const backdrop = document.createElement("div");
    backdrop.id = "payBalanceModalBackdrop";
    backdrop.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        padding: 16px;
    `;

    backdrop.innerHTML = `
        <div style="background:#ffffff;color:#0f172a;width:100%;max-width:440px;border-radius:10px;padding:22px;box-shadow:0 20px 45px rgba(0,0,0,0.22);">
            <h3 style="margin:0 0 6px;font-size:18px;font-weight:600;">Record Remaining Payment</h3>
            <p style="margin:0 0 16px;font-size:13px;color:#475569;">
                Invoice <strong>${escapeHtml(inv.invoiceNumber || inv.id || "-")}</strong> • ${escapeHtml(customerName)}
            </p>

            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:16px;font-size:13px;">
                <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                    <span>Total Payable:</span><strong>₹${formatCurrency(payable)}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                    <span>Already Paid:</span><strong style="color:#059669;">₹${formatCurrency(paid)}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;border-top:1px dashed #cbd5e1;padding-top:6px;margin-top:6px;">
                    <span>Remaining Balance:</span><strong style="color:#dc2626;">₹${formatCurrency(balance)}</strong>
                </div>
            </div>

            <div style="margin-bottom:12px;">
                <label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px;">Payment Mode</label>
                <select id="balPaymentModeSelect" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                </select>
            </div>

            <div style="margin-bottom:18px;">
                <label style="display:block;font-size:13px;font-weight:500;margin-bottom:4px;">Amount Paying Now (₹)</label>
                <input type="number" id="balPayAmountInput" step="0.01" min="0.01" max="${balance}" value="${balance.toFixed(2)}"
                    style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-weight:600;" />
            </div>

            <div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="button" id="balCancelBtn" style="padding:8px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;cursor:pointer;">
                    Cancel
                </button>
                <button type="button" id="balConfirmBtn" style="padding:8px 16px;border-radius:6px;border:none;background:#059669;color:#ffffff;font-weight:600;cursor:pointer;">
                    Confirm Payment
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(backdrop);

    const modeSelect = backdrop.querySelector("#balPaymentModeSelect");
    if ([...modeSelect.options].some(o => o.value.toLowerCase() === String(defaultMode).toLowerCase())) {
        modeSelect.value = [...modeSelect.options].find(o => o.value.toLowerCase() === String(defaultMode).toLowerCase()).value;
    }

    backdrop.querySelector("#balCancelBtn").addEventListener("click", () => backdrop.remove());
    backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.remove();
    });

    const confirmBtn = backdrop.querySelector("#balConfirmBtn");
    confirmBtn.addEventListener("click", async () => {
        const amount = parseFloat(backdrop.querySelector("#balPayAmountInput").value);
        const paymentMode = modeSelect.value;

        if (!amount || Number.isNaN(amount) || amount <= 0 || amount > balance + 0.009) {
            showToast(`Please enter an amount between ₹0.01 and ₹${formatCurrency(balance)}.`, "error");
            return;
        }

        confirmBtn.disabled = true;
        confirmBtn.textContent = "Processing...";

        try {
            const res = await fetch(`${INVOICE_API}/${inv.id}/payment`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount, paymentMode })
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || `Failed to record payment (HTTP ${res.status})`);
            }

            backdrop.remove();
            showToast(`Payment of ₹${formatCurrency(amount)} recorded. Status: ${data.paymentStatus || "UPDATED"}`, "success");
            await openInvoiceHistoryList();
        } catch (err) {
            showToast(err.message || "Could not record payment.", "error");
        } finally {
            if (document.body.contains(confirmBtn)) {
                confirmBtn.disabled = false;
                confirmBtn.textContent = "Confirm Payment";
            }
        }
    });
}

function openInvoicePreviewModal(record, isDraft) {
    activePreviewRecord = record || {};
    activePreviewIsDraft = Boolean(isDraft);

    const fallbackCustId = selectedCustomerId || (customerSelect ? customerSelect.value : "");
    const selectedCust = customers.find(c => String(c.id) === String(record.customerId || fallbackCustId))
        || record.customer
        || {};

    const rawItems = Array.isArray(record.items) && record.items.length
        ? record.items
        : selectedItems.map(it => ({
            productName: it.name,
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            gstRate: it.gstRate
        }));

    const bannerTitle = document.getElementById("invBannerTitle");
    const bannerSubtitle = document.getElementById("invBannerSubtitle");
    const headerBadge = document.getElementById("invHeaderBadge");
    const statusPill = document.getElementById("prevDocStatusPill");
    const footerMsg = document.getElementById("prevFooterMessage");

    if (activePreviewIsDraft) {
        if (bannerTitle) bannerTitle.textContent = "Draft Invoice Preview";
        if (bannerSubtitle) bannerSubtitle.textContent = "Review draft details before finalizing and generating official invoice";
        if (headerBadge) {
            headerBadge.textContent = "DRAFT INVOICE";
            headerBadge.classList.add("is-draft");
        }
        if (statusPill) {
            statusPill.textContent = "DRAFT (Saved)";
            statusPill.classList.add("is-draft");
        }
        if (prevEditDraftBtn) prevEditDraftBtn.style.display = "inline-block";
        if (prevSavedBadgeBtn) {
            prevSavedBadgeBtn.style.display = "inline-block";
            prevSavedBadgeBtn.disabled = false;
            prevSavedBadgeBtn.textContent = "Saved ✓";
            prevSavedBadgeBtn.classList.remove("is-dirty");
        }
        if (footerMsg) {
            footerMsg.textContent = `Invoice ${record.invoiceNumber || "DRAFT"} is saved in Saved Drafts and recorded in system.`;
        }
    } else {
        if (bannerTitle) bannerTitle.textContent = "Tax Invoice Preview";
        if (bannerSubtitle) bannerSubtitle.textContent = "Official GST tax invoice recorded in system";
        if (headerBadge) {
            headerBadge.textContent = "OFFICIAL INVOICE";
            headerBadge.classList.remove("is-draft");
        }
        if (statusPill) {
            const pStatus = String(record.paymentStatus || "").toUpperCase();
            statusPill.textContent = pStatus ? `OFFICIAL (${pStatus})` : "OFFICIAL (Saved)";
            statusPill.classList.remove("is-draft");
        }
        if (prevEditDraftBtn) prevEditDraftBtn.style.display = "none";
        if (prevSavedBadgeBtn) {
            prevSavedBadgeBtn.style.display = "none";
        }
        if (footerMsg) {
            footerMsg.textContent = `Invoice ${record.invoiceNumber || ""} is saved in Invoice History and recorded in system.`;
        }
    }

    document.getElementById("prevInvoiceRef").textContent = record.invoiceNumber || (activePreviewIsDraft ? "DRAFT-NEW" : "-");
    document.getElementById("prevInvoiceDate").textContent = record.invoiceDate || invoiceDateInput.value || "-";
    document.getElementById("prevPaymentMode").textContent = record.paymentMode || (paymentModeSelect && paymentModeSelect.value) || "Due on Receipt";

    document.getElementById("prevCustName").textContent = record.customerName || selectedCust.name || "-";
    document.getElementById("prevCustMobile").textContent = record.customerMobile || selectedCust.mobile || "-";
    document.getElementById("prevCustAddress").textContent = record.customerAddress || selectedCust.address || "-";
    document.getElementById("prevCustGst").textContent = record.customerGst || selectedCust.gstNumber || "-";

    const tbody = document.getElementById("prevItemsTableBody");
    tbody.innerHTML = "";

    let calcSubtotal = 0;
    let calcGst = 0;
    let totalUnits = 0;

    rawItems.forEach((it, idx) => {
        const name = it.productName || it.name || "Item";
        const rate = Number(it.unitPrice ?? it.price ?? 0);
        const qty = Number(it.quantity ?? 1);
        const gstPct = Number(it.gstRate ?? it.gst ?? 0);
        const taxable = rate * qty;
        const gstAmt = (taxable * gstPct) / 100;
        const totalAmt = taxable + gstAmt;

        calcSubtotal += taxable;
        calcGst += gstAmt;
        totalUnits += qty;

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(name)}</strong></td>
            <td class="text-right">₹${formatCurrency(rate)}</td>
            <td class="text-center">${qty}</td>
            <td class="text-right">₹${formatCurrency(taxable)}</td>
            <td class="text-right">${gstPct.toFixed(2)}%</td>
            <td class="text-right"><strong>₹${formatCurrency(totalAmt)}</strong></td>
        `;
        tbody.appendChild(tr);
    });

    const subtotal = Number(record.subtotal ?? calcSubtotal);
    const gstTotal = Number(record.totalGst ?? record.gstAmount ?? calcGst);
    const grossTotal = subtotal + gstTotal;

    const discountAmount = record.discountAmount != null
        ? Number(record.discountAmount)
        : (grossTotal * Number(record.discountPercent ?? (discountPercentInput ? discountPercentInput.value : 0) ?? 0)) / 100;

    const finalPayable = Number(record.finalPayable ?? record.totalPayable ?? record.totalAmount ?? Math.max(0, grossTotal - discountAmount));

    const totalPaid = Number(record.paidAmount ?? record.totalPaid ?? 0);
    const balanceDue = Number(record.balanceDue ?? Math.max(0, finalPayable - totalPaid));
    const previousPayments = Number(record.previousPayments ?? Math.max(0, totalPaid - (record.recentPayment ?? 0)));
    const recentPayment = Number(record.recentPayment ?? totalPaid);
    const balanceBefore = Number(record.balanceBeforePayment ?? Math.max(0, finalPayable - previousPayments));

    document.getElementById("prevLineItemsCount").textContent = String(rawItems.length);
    document.getElementById("prevTotalUnits").textContent = String(totalUnits);

    document.getElementById("prevSubtotal").textContent = `₹${formatCurrency(subtotal)}`;
    document.getElementById("prevGstTotal").textContent = `₹${formatCurrency(gstTotal)}`;
    document.getElementById("prevDiscount").textContent = `- ₹${formatCurrency(discountAmount)}`;
    document.getElementById("prevFinalPayable").textContent = `₹${formatCurrency(finalPayable)}`;

    document.getElementById("prevPreviousPayments").textContent = `₹${formatCurrency(previousPayments)}`;
    document.getElementById("prevRecentPayment").textContent = `₹${formatCurrency(recentPayment)}`;
    document.getElementById("prevTotalPaid").textContent = `₹${formatCurrency(totalPaid)}`;
    document.getElementById("prevBalanceBefore").textContent = `₹${formatCurrency(balanceBefore)}`;
    document.getElementById("prevBalanceDue").textContent = `₹${formatCurrency(balanceDue)}`;

    document.getElementById("prevAmountInWords").textContent = convertNumberToIndianWords(finalPayable);

    if (draftPreviewModal) {
        draftPreviewModal.classList.add("active");
    }
}

function loadRecordIntoBillingForm(record) {
    if (!record) return;

    const custId = record.customerId || (record.customer && record.customer.id);
    if (custId) {
        const matchedCust = customers.find(c => String(c.id) === String(custId)) || record.customer;
        if (matchedCust) {
            applySelectedCustomer(matchedCust, true, true);
        } else {
            selectedCustomerId = String(custId);
            if (customerSelect) customerSelect.value = String(custId);
            if (searchInput) searchInput.value = String(custId);
        }
    }

    if (record.invoiceDate && invoiceDateInput) {
        invoiceDateInput.value = record.invoiceDate;
    }

    if (record.paymentMode && paymentModeSelect) {
        paymentModeSelect.value = record.paymentMode;
    }

    if (record.discountPercent != null && discountPercentInput) {
        discountPercentInput.value = String(record.discountPercent);
    }

    const items = Array.isArray(record.items) ? record.items : [];
    selectedItems = items
        .map(it => {
            let rawPid = it.productId ?? (it.product && (it.product.id ?? it.product.productId)) ?? "";
            if (!rawPid) {
                const itemName = String(it.productName || it.name || "").trim().toLowerCase();
                const matchedProd = allProducts.find(
                    p => String(getProductName(p)).trim().toLowerCase() === itemName
                );
                if (matchedProd) {
                    rawPid = getProductId(matchedProd);
                }
            }
            const pid = String(rawPid).trim();
            const catalogProd = allProducts.find(p => String(getProductId(p)) === pid);
            const totalStock = catalogProd
                ? getProductStock(catalogProd)
                : Number(it.totalStock ?? it.stock ?? it.quantity ?? 1);
            return {
                productId: pid,
                name: it.productName || it.name || (catalogProd ? getProductName(catalogProd) : "Item"),
                totalStock,
                quantity: Number(it.quantity ?? 1),
                unitPrice: Number(it.unitPrice ?? it.price ?? 0),
                gstRate: Number(it.gstRate ?? it.gst ?? 0)
            };
        })
        .filter(item => item.productId && Number(item.productId) > 0);

    userEditedPaidAmount = false;
    renderSelectedProductsTable();

    if (record.paidAmount != null && paidAmountInput) {
        paidAmountInput.value = Number(record.paidAmount).toFixed(2);
        userEditedPaidAmount = true;
        updatePaymentStatusOnly();
    }
}

async function openSavedDraftsList() {
    if (!savedDraftsTableBody) return;
    savedDraftsTableBody.innerHTML = `<tr><td colspan="6" class="empty-table-cell">Loading drafts...</td></tr>`;

    try {
        const res = await fetch(`${INVOICE_API}/drafts`);
        if (!res.ok) throw new Error("Failed to load drafts");
        const data = await res.json();
        savedDraftsCache = Array.isArray(data) ? data : (data.data || []);
        if (savedDraftsCountEl) {
            savedDraftsCountEl.textContent = String(savedDraftsCache.length);
        }

        if (!savedDraftsCache.length) {
            savedDraftsTableBody.innerHTML = `<tr><td colspan="6" class="empty-table-cell">No saved drafts found.</td></tr>`;
            return;
        }

        savedDraftsTableBody.innerHTML = "";
        savedDraftsCache.forEach(draft => {
            const items = Array.isArray(draft.items) ? draft.items : [];
            const custName = draft.customerName || (draft.customer && draft.customer.name) || `Customer #${draft.customerId || "-"}`;
            const payable = Number(draft.finalPayable ?? draft.totalPayable ?? draft.totalAmount ?? 0);

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${escapeHtml(draft.invoiceNumber || `DRAFT-${draft.id || ""}`)}</strong></td>
                <td>${escapeHtml(custName)}</td>
                <td>${escapeHtml(draft.invoiceDate || "-")}</td>
                <td>${items.length}</td>
                <td><strong>₹${formatCurrency(payable)}</strong></td>
                <td style="text-align: right;">
                    <div class="inv-action-group">
                        <button type="button" class="inv-btn-sm-open">Preview</button>
                        ${draft.id ? `<button type="button" class="inv-btn-sm-del">Delete</button>` : ""}
                    </div>
                </td>
            `;

            tr.querySelector(".inv-btn-sm-open").addEventListener("click", () => {
                if (savedDraftsModal) savedDraftsModal.classList.remove("active");
                openInvoicePreviewModal(draft, true);
            });

            const delBtn = tr.querySelector(".inv-btn-sm-del");
            if (delBtn && draft.id) {
                delBtn.addEventListener("click", async () => {
                    try {
                        const delRes = await fetch(`${INVOICE_API}/${draft.id}`, { method: "DELETE" });
                        if (!delRes.ok) {
                            const errText = await delRes.text().catch(() => "");
                            throw new Error(errText || `HTTP ${delRes.status}`);
                        }
                        showToast("Draft deleted.");
                        await openSavedDraftsList();
                        await loadDraftsCount();
                    } catch (err) {
                        showToast(`Could not delete draft: ${err.message}`, "error");
                    }
                });
            }

            savedDraftsTableBody.appendChild(tr);
        });
    } catch (err) {
        savedDraftsTableBody.innerHTML = `<tr><td colspan="6" class="empty-table-cell">Unable to load drafts.</td></tr>`;
    }
}

function convertNumberToIndianWords(amount) {
    const num = Math.max(0, Number(amount || 0));
    const whole = Math.floor(num);
    const paise = Math.round((num - whole) * 100);

    if (whole === 0 && paise === 0) {
        return "Indian Rupees Zero Only";
    }

    const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
    const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

    function twoDigits(n) {
        if (n < 10) return ones[n];
        if (n < 20) return teens[n - 10];
        return `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`;
    }

    function threeDigits(n) {
        let out = "";
        if (n >= 100) {
            out += `${ones[Math.floor(n / 100)]} Hundred`;
            n %= 100;
            if (n > 0) out += " ";
        }
        if (n > 0) out += twoDigits(n);
        return out;
    }

    let n = whole;
    const parts = [];

    if (n >= 10000000) {
        parts.push(`${threeDigits(Math.floor(n / 10000000))} Crore`);
        n %= 10000000;
    }
    if (n >= 100000) {
        parts.push(`${twoDigits(Math.floor(n / 100000))} Lakh`);
        n %= 100000;
    }
    if (n >= 1000) {
        parts.push(`${twoDigits(Math.floor(n / 1000))} Thousand`);
        n %= 1000;
    }
    if (n > 0) {
        parts.push(threeDigits(n));
    }

    let result = `Indian Rupees ${parts.join(" ") || "Zero"}`;
    if (paise > 0) {
        result += ` and ${twoDigits(paise)} Paise`;
    }
    return `${result} Only`;
}

// Customer Functions
function setTodayDate() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    invoiceDateInput.value = `${dd}/${mm}/${yyyy}`;
}

async function loadCustomers(selectId = null) {
    try {
        const res = await fetch(CUSTOMER_API);
        if (!res.ok) {
            throw new Error("Failed to fetch customers");
        }

        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.content || data.data || []);

        list.sort((a, b) => Number(b.id) - Number(a.id));

        if (selectId) {
            const idx = list.findIndex(c => String(c.id) === String(selectId));
            if (idx > 0) {
                const [item] = list.splice(idx, 1);
                list.unshift(item);
            }
        }

        customers = list;
        const targetId = selectId || selectedCustomerId || (customerSelect ? customerSelect.value : "");
        renderDropdown(searchInput ? searchInput.value.trim() : "", false, targetId);
    } catch (err) {
        console.error(err);
        showToast("Unable to load customers.", "error");
    }
}

function showCustomerDetails(c) {
    custDetailName.textContent = c.name || "-";
    custDetailMobile.textContent = c.mobile || "-";
    custDetailEmail.textContent = c.email || "-";
    custDetailGst.textContent = c.gstNumber || "Not Provided";
    custDetailAddress.textContent = c.address || "-";
    detailsBox.classList.remove("hidden");
}

function hideCustomerDetails() {
    custDetailName.textContent = "-";
    custDetailMobile.textContent = "-";
    custDetailEmail.textContent = "-";
    custDetailGst.textContent = "-";
    custDetailAddress.textContent = "-";
    detailsBox.classList.add("hidden");
}

// Product Functions
function getProductId(p) {
    return p.id ?? p.productId ?? "";
}

function getProductName(p) {
    return p.name || p.productName || "Unnamed Product";
}

function getProductCategory(p) {
    if (typeof p.category === "string" && p.category.trim()) return p.category.trim();
    if (p.category && typeof p.category === "object" && p.category.name) return String(p.category.name).trim();
    if (p.categoryName) return String(p.categoryName).trim();
    return "General";
}

function getProductStock(p) {
    const val = Number(p.stock ?? p.quantity ?? p.availableStock ?? p.stockQuantity ?? 0);
    return Number.isNaN(val) ? 0 : Math.max(0, val);
}

function getProductUnitPrice(p) {
    const val = Number(
        p.basePrice ?? p.unitPrice ?? p.price ?? p.sellingPrice ?? p.rate ?? p.mrp ?? 0
    );
    return Number.isNaN(val) ? 0 : Math.max(0, val);
}

function getProductGst(p) {
    const val = Number(
        p.gst ?? p.gstRate ?? p.gstPercentage ?? p.gstPercent ?? p.taxRate ?? p.tax ?? 0
    );
    return Number.isNaN(val) ? 0 : Math.max(0, val);
}

function formatCurrency(num) {
    return Number(num || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

async function loadProducts() {
    for (const url of PRODUCT_ENDPOINTS) {
        try {
            const res = await fetch(url);
            if (!res.ok) continue;
            const data = await res.json();
            const list = Array.isArray(data)
                ? data
                : (data.content || data.data || data.products || []);
            allProducts = list;
            populateCategoryFilter();
            return;
        } catch (err) {
            console.warn(`Product endpoint failed (${url}):`, err);
        }
    }
    allProducts = [];
}

function populateCategoryFilter() {
    if (!modalCategoryFilter) return;
    const currentVal = modalCategoryFilter.value || "ALL";
    const categories = [...new Set(
        allProducts.map(p => getProductCategory(p)).filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));

    modalCategoryFilter.innerHTML = `<option value="ALL">All Categories</option>`;
    categories.forEach(cat => {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        modalCategoryFilter.appendChild(opt);
    });

    if ([...modalCategoryFilter.options].some(opt => opt.value === currentVal)) {
        modalCategoryFilter.value = currentVal;
    } else {
        modalCategoryFilter.value = "ALL";
    }
}

function renderModalProductList(query = "") {
    if (!modalProductListBody) return;

    const q = (query || "").trim().toLowerCase();
    const selectedCat = modalCategoryFilter ? modalCategoryFilter.value : "ALL";

    const filtered = allProducts.filter(p => {
        const nameMatch = !q ||
            String(getProductName(p)).toLowerCase().includes(q) ||
            String(getProductId(p)).toLowerCase().includes(q);
        const catMatch = selectedCat === "ALL" || getProductCategory(p) === selectedCat;
        return nameMatch && catMatch;
    });

    if (!filtered.length) {
        modalProductListBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-table-cell">No matching products found.</td>
            </tr>
        `;
        return;
    }

    modalProductListBody.innerHTML = "";

    filtered.forEach(p => {
        const pid = String(getProductId(p));
        const name = getProductName(p);
        const category = getProductCategory(p);
        const basePrice = getProductUnitPrice(p);
        const gst = getProductGst(p);
        const mrpWithTax = basePrice + (basePrice * gst) / 100;
        const totalStock = getProductStock(p);

        const inBillItem = selectedItems.find(item => String(item.productId) === pid);
        const inBillQty = inBillItem ? inBillItem.quantity : 0;
        const remainingStock = Math.max(0, totalStock - inBillQty);

        const stockClass = remainingStock <= 0 ? "zero-stock" : (remainingStock <= 5 ? "low-stock" : "");

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>
                <span class="psm-prod-name">${escapeHtml(name)}</span>
                ${inBillQty > 0 ? `<span class="psm-in-bill-badge">✓ ${inBillQty} in bill</span>` : ""}
            </td>
            <td>${escapeHtml(category)}</td>
            <td>₹${formatCurrency(basePrice)}</td>
            <td>${gst.toFixed(2)}%</td>
            <td>₹${formatCurrency(mrpWithTax)}</td>
            <td>
                <span class="psm-stock-val ${stockClass}">${remainingStock}</span>
            </td>
            <td class="psm-col-action">
                ${
                    totalStock <= 0
                        ? `<span class="psm-out-badge">Out of Stock</span>`
                        : `
                            <div class="psm-stepper">
                                <button type="button"
                                        class="psm-step-btn psm-minus-btn"
                                        ${inBillQty <= 0 ? "disabled" : ""}>−</button>
                                <span class="psm-step-qty">${inBillQty}</span>
                                <button type="button"
                                        class="psm-step-btn psm-plus-btn"
                                        ${remainingStock <= 0 ? "disabled" : ""}>+</button>
                            </div>
                          `
                }
            </td>
        `;

        const minusBtn = tr.querySelector(".psm-minus-btn");
        const plusBtn = tr.querySelector(".psm-plus-btn");

        if (minusBtn) {
            minusBtn.addEventListener("click", () => {
                const idx = selectedItems.findIndex(item => String(item.productId) === pid);
                if (idx !== -1) {
                    if (selectedItems[idx].quantity > 1) {
                        selectedItems[idx].quantity -= 1;
                    } else {
                        selectedItems.splice(idx, 1);
                    }
                    userEditedPaidAmount = false;
                    renderSelectedProductsTable();
                    renderModalProductList(modalProductSearchInput ? modalProductSearchInput.value : "");
                }
            });
        }

        if (plusBtn) {
            plusBtn.addEventListener("click", () => {
                addProductToSelection(p);
                renderModalProductList(modalProductSearchInput ? modalProductSearchInput.value : "");
            });
        }

        modalProductListBody.appendChild(tr);
    });
}

function addProductToSelection(product) {
    const pid = String(getProductId(product));
    const totalStock = getProductStock(product);
    const unitPrice = getProductUnitPrice(product);
    const gstRate = getProductGst(product);
    const name = getProductName(product);

    if (totalStock <= 0) {
        showToast(`${name} is out of stock.`, "error");
        return;
    }

    const existing = selectedItems.find(item => String(item.productId) === pid);
    if (existing) {
        if (existing.quantity + 1 > totalStock) {
            showToast(`Only ${totalStock} unit(s) available in stock for ${name}.`, "error");
            return;
        }
        existing.quantity += 1;
    } else {
        selectedItems.push({
            productId: pid,
            name,
            totalStock,
            quantity: 1,
            unitPrice,
            gstRate
        });
    }

    userEditedPaidAmount = false;
    renderSelectedProductsTable();
    showToast(`${name} added to invoice.`);
}

function renderSelectedProductsTable() {
    if (!selectedProductsTbody) return;

    if (!selectedItems.length) {
        selectedProductsTbody.innerHTML = "";
        if (productEmptyStateBox) productEmptyStateBox.classList.remove("hidden");
        updateBillSummary();
        return;
    }

    if (productEmptyStateBox) productEmptyStateBox.classList.add("hidden");
    selectedProductsTbody.innerHTML = "";

    selectedItems.forEach((item, index) => {
        const totalStock = Number(item.totalStock ?? item.stock ?? 0);
        const remainingStock = Math.max(0, totalStock - item.quantity);
        const baseAmount = item.unitPrice * item.quantity;
        const totalIncGst = baseAmount + (baseAmount * item.gstRate) / 100;

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${escapeHtml(item.name)}</td>
            <td>${remainingStock}</td>
            <td>
                <input type="number"
                       class="qty-input-control"
                       min="1"
                       max="${totalStock}"
                       value="${item.quantity}">
            </td>
            <td>₹${formatCurrency(item.unitPrice)}</td>
            <td>${item.gstRate}%</td>
            <td><strong>₹${formatCurrency(totalIncGst)}</strong></td>
        `;

        const qtyInput = tr.querySelector(".qty-input-control");
        qtyInput.addEventListener("change", () => {
            let nextQty = parseInt(qtyInput.value, 10);
            if (Number.isNaN(nextQty) || nextQty < 1) {
                nextQty = 1;
            } else if (nextQty > totalStock) {
                nextQty = totalStock;
                showToast(`Max available stock for ${item.name} is ${totalStock}.`, "error");
            }
            selectedItems[index].quantity = nextQty;
            userEditedPaidAmount = false;
            renderSelectedProductsTable();
        });

        selectedProductsTbody.appendChild(tr);
    });

    updateBillSummary();
}

// Bill Summary & Payment Functions
function getComputedSummary() {
    let subtotal = 0;
    let totalGst = 0;

    selectedItems.forEach(item => {
        const base = Number(item.unitPrice || 0) * Number(item.quantity || 0);
        const gstAmt = (base * Number(item.gstRate || 0)) / 100;
        subtotal += base;
        totalGst += gstAmt;
    });

    const grossTotal = subtotal + totalGst;

    let discountPct = Number(discountPercentInput ? discountPercentInput.value : 0);
    if (Number.isNaN(discountPct) || discountPct < 0) discountPct = 0;
    if (discountPct > 100) discountPct = 100;

    const discountAmount = (grossTotal * discountPct) / 100;
    const finalPayable = Math.max(0, grossTotal - discountAmount);

    if (!userEditedPaidAmount && paidAmountInput) {
        paidAmountInput.value = finalPayable.toFixed(2);
    }

    let paidAmount = Number(paidAmountInput ? paidAmountInput.value : 0);
    if (Number.isNaN(paidAmount) || paidAmount < 0) paidAmount = 0;

    let paymentStatus = "UNPAID";
    if (selectedItems.length > 0 && finalPayable === 0) {
        paymentStatus = "PAID";
    } else if (paidAmount >= finalPayable && finalPayable > 0) {
        paymentStatus = "PAID";
    } else if (paidAmount > 0 && paidAmount < finalPayable) {
        paymentStatus = "PARTIAL";
    }

    return {
        subtotal,
        totalGst,
        discountPct,
        discountAmount,
        finalPayable,
        paidAmount,
        paymentStatus
    };
}

function updatePaymentStatusOnly() {
    const s = getComputedSummary();
    if (!paymentStatusBadge) return;
    paymentStatusBadge.textContent = s.paymentStatus;
    paymentStatusBadge.className = "payment-status-badge";
    if (s.paymentStatus === "PAID") {
        paymentStatusBadge.classList.add("status-paid");
    } else if (s.paymentStatus === "PARTIAL") {
        paymentStatusBadge.classList.add("status-partial");
    } else {
        paymentStatusBadge.classList.add("status-unpaid");
    }
}

function updateBillSummary() {
    if (addMoreProductBtn) {
        if (selectedItems.length > 0) addMoreProductBtn.classList.remove("hidden");
        else addMoreProductBtn.classList.add("hidden");
    }

    const s = getComputedSummary();
    if (summarySubtotalEl) summarySubtotalEl.textContent = `₹${formatCurrency(s.subtotal)}`;
    if (summaryTotalGstEl) summaryTotalGstEl.textContent = `₹${formatCurrency(s.totalGst)}`;
    if (summaryDiscountAmountEl) summaryDiscountAmountEl.textContent = `- ₹${formatCurrency(s.discountAmount)}`;
    if (summaryFinalPayableEl) summaryFinalPayableEl.textContent = `₹${formatCurrency(s.finalPayable)}`;
    updatePaymentStatusOnly();
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function showToast(msg, type = "success") {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.className = "billing-toast";
    toastEl.classList.add(type === "error" ? "show-error" : "show-success");
    toastTimer = setTimeout(() => {
        toastEl.className = "billing-toast";
    }, 3000);
}
});