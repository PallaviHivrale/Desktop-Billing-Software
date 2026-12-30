const API_BASE_URL = "/api/customers";
const AVATAR_COLORS = ["#3b82f6", "#6366f1", "#e11d48", "#0d9488", "#d97706", "#7c3aed"];

let searchTimeout = null;
let customerIdToDelete = null;
let pageAlertTimeout = null;
let pageAlertClearTimeout = null;
let originalCustomerData = null;

document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    loadCustomers();
});

function bindEvents() {
    const searchInput = document.getElementById("searchInput");
    const openAddModalBtn = document.getElementById("openAddModalBtn");
    const closeModalBtn = document.getElementById("closeModalBtn");
    const cancelModalBtn = document.getElementById("cancelModalBtn");
    const customerForm = document.getElementById("customerForm");
    const customerModal = document.getElementById("customerModal");

    const closeViewModalBtn = document.getElementById("closeViewModalBtn");
    const closeViewModalFooterBtn = document.getElementById("closeViewModalFooterBtn");
    const viewModal = document.getElementById("viewModal");

    const closeDeleteModalBtn = document.getElementById("closeDeleteModalBtn");
    const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
    const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
    const deleteModal = document.getElementById("deleteModal");

    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            clearTimeout(searchTimeout);
            const value = e.target.value;
            searchTimeout = setTimeout(() => {
                loadCustomers(value);
            }, 250);
        });
    }

    if (openAddModalBtn) openAddModalBtn.addEventListener("click", openAddModal);
    if (closeModalBtn) closeModalBtn.addEventListener("click", closeCustomerModal);
    if (cancelModalBtn) cancelModalBtn.addEventListener("click", closeCustomerModal);
    if (customerForm) customerForm.addEventListener("submit", handleFormSubmit);

    if (closeViewModalBtn) closeViewModalBtn.addEventListener("click", closeViewModal);
    if (closeViewModalFooterBtn) closeViewModalFooterBtn.addEventListener("click", closeViewModal);

    if (closeDeleteModalBtn) closeDeleteModalBtn.addEventListener("click", closeDeleteModal);
    if (cancelDeleteBtn) cancelDeleteBtn.addEventListener("click", closeDeleteModal);
    if (confirmDeleteBtn) confirmDeleteBtn.addEventListener("click", confirmDeleteCustomer);

    [customerModal, viewModal, deleteModal].forEach((modal) => {
        if (modal) {
            modal.addEventListener("click", (e) => {
                if (e.target === modal) {
                    closeAllModals();
                }
            });
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeAllModals();
        }
    });
}

function closeAllModals() {
    closeCustomerModal();
    closeViewModal();
    closeDeleteModal();
}

async function parseResponseBody(response) {
    const rawText = await response.text();
    if (!rawText) return {};
    try {
        return JSON.parse(rawText);
    } catch {
        return { message: rawText };
    }
}

async function loadCustomers(search = "") {
    const tbody = document.getElementById("customersTableBody");
    tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">Loading customers...</td></tr>`;

    try {
        const trimmedSearch = (search || "").trim();
        const url = trimmedSearch
            ? `${API_BASE_URL}?search=${encodeURIComponent(trimmedSearch)}`
            : API_BASE_URL;

        const response = await fetch(url);
        const data = await parseResponseBody(response);

        if (!response.ok) {
            throw new Error(data.message || `Failed to fetch customers (HTTP ${response.status})`);
        }

        renderCustomersTable(Array.isArray(data) ? data : []);
    } catch (error) {
        console.error(error);
        tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">Could not load customers.</td></tr>`;
        updateCounters(0);
        showPageAlert(error.message || "Error loading customers.", "error");
    }
}

function updateCounters(count) {
    const badge = document.getElementById("totalCustomersBadge");
    const footerText = document.getElementById("showingCountText");
    if (badge) badge.textContent = `Total Customers: ${count}`;
    if (footerText) {
        footerText.textContent = `Showing ${count} ${count === 1 ? "customer" : "customers"}`;
    }
}

function getAvatarColor(id) {
    const index = Math.abs(Number(id) || 0) % AVATAR_COLORS.length;
    return AVATAR_COLORS[index];
}

function renderCustomersTable(customers) {
    const tbody = document.getElementById("customersTableBody");
    updateCounters(Array.isArray(customers) ? customers.length : 0);

    if (!Array.isArray(customers) || customers.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No customers found. Click "+ Add Customer" to create one.</td></tr>`;
        return;
    }

    tbody.innerHTML = customers.map((customer) => {
        const initial = customer.name ? customer.name.trim().charAt(0).toUpperCase() : "?";
        const avatarBg = getAvatarColor(customer.id);
        const createdTimestamp = customer.createdDate || customer.createdAt;

        return `
            <tr>
                <td><span class="id-badge">${escapeHtml(customer.id)}</span></td>
                <td>
                    <div class="customer-cell">
                        <div class="avatar-circle" style="background-color: ${avatarBg};">${escapeHtml(initial)}</div>
                        <div>
                            <div class="customer-name">${escapeHtml(customer.name)}</div>
                            <div class="customer-sub">Customer</div>
                        </div>
                    </div>
                </td>
                <td><strong>${escapeHtml(customer.mobile)}</strong></td>
                <td>${escapeHtml(customer.email || "-")}</td>
                <td>${escapeHtml(customer.gstNumber || "-")}</td>
                <td>${escapeHtml(customer.address || "-")}</td>
                <td>${formatDateTime(createdTimestamp)}</td>
                <td style="white-space: nowrap;">
                    <button type="button" class="btn btn-view btn-sm" onclick="openViewModal(${customer.id})">👁️ View</button>
                    <button type="button" class="btn btn-edit btn-sm" onclick="openEditModal(${customer.id})">✏️ Edit</button>
                    <button type="button" class="btn btn-delete btn-sm" onclick="openDeleteModal(${customer.id}, '${escapeJsString(customer.name)}')">🗑️ Delete</button>
                </td>
            </tr>
        `;
    }).join("");
}

function openAddModal() {
    clearModalAlert();
    originalCustomerData = null;
    document.getElementById("modalTitle").textContent = "Add Customer";
    document.getElementById("customerForm").reset();
    document.getElementById("customerId").value = "";

    const nameInput = document.getElementById("customerName");
    nameInput.readOnly = false;
    nameInput.classList.remove("bg-slate-100", "cursor-not-allowed");

    document.getElementById("customerModal").classList.add("active");
    nameInput.focus();
}

async function openEditModal(id) {
    clearModalAlert();
    try {
        const response = await fetch(`${API_BASE_URL}/${id}`);
        const data = await parseResponseBody(response);

        if (!response.ok) {
            throw new Error(data.message || "Failed to load customer details.");
        }

        document.getElementById("modalTitle").textContent = "Edit Customer";
        document.getElementById("customerId").value = data.id ?? "";

        const nameInput = document.getElementById("customerName");
        nameInput.value = data.name ?? "";
        nameInput.readOnly = true;
        nameInput.classList.add("bg-slate-100", "cursor-not-allowed");

        document.getElementById("customerMobile").value = data.mobile ?? "";
        document.getElementById("customerEmail").value = data.email ?? "";
        document.getElementById("customerGst").value = data.gstNumber ?? "";
        document.getElementById("customerAddress").value = data.address ?? "";

        originalCustomerData = {
            name: (data.name ?? "").trim().replace(/\s+/g, " "),
            mobile: (data.mobile ?? "").trim(),
            email: (data.email ?? "").trim() || null,
            gstNumber: (data.gstNumber ?? "").trim().toUpperCase() || null,
            address: (data.address ?? "").trim().replace(/\s+/g, " ") || null
        };

        document.getElementById("customerModal").classList.add("active");
        document.getElementById("customerMobile").focus();
    } catch (error) {
        showPageAlert(error.message || "Could not open edit modal.", "error");
    }
}

function closeCustomerModal() {
    document.getElementById("customerModal").classList.remove("active");
    clearModalAlert();
}

function validateCustomerPayload(payload) {
    const nameRegex = /^[A-Za-z]+(?: [A-Za-z]+)+$/;
    const mobileRegex = /^[6-9][0-9]{9}$/;
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    const addressRegex = /^[A-Za-z0-9 ,./#-]+$/;

    if (!payload.name) {
        return "Customer name and surname are required.";
    }
    if (!nameRegex.test(payload.name)) {
        return "Customer name must include first name and surname using only letters and spaces.";
    }

    if (!payload.mobile) {
        return "Mobile number is required.";
    }
    if (!mobileRegex.test(payload.mobile)) {
        return "Mobile number must be a valid 10-digit number starting with 6, 7, 8, or 9.";
    }

    if (payload.email && !emailRegex.test(payload.email)) {
        return "Please enter a valid email address.";
    }

    if (payload.gstNumber && (payload.gstNumber.length !== 15 || !gstRegex.test(payload.gstNumber))) {
        return "Please enter a valid 15-character GST number.";
    }

    if (!payload.address) {
        return "Address is required.";
    }
    if (!addressRegex.test(payload.address)) {
        return "Address can only contain letters, numbers, spaces, and , . / # - characters.";
    }

    return null;
}

async function handleFormSubmit(event) {
    event.preventDefault();
    clearModalAlert();

    const id = document.getElementById("customerId").value.trim();
    const payload = {
        name: document.getElementById("customerName").value.trim().replace(/\s+/g, " "),
        mobile: document.getElementById("customerMobile").value.trim(),
        email: document.getElementById("customerEmail").value.trim() || null,
        gstNumber: document.getElementById("customerGst").value.trim().toUpperCase() || null,
        address: document.getElementById("customerAddress").value.trim().replace(/\s+/g, " ") || null
    };

    const validationError = validateCustomerPayload(payload);
    if (validationError) {
        showModalAlert(validationError, "error");
        return;
    }

    const isEdit = Boolean(id);

    if (isEdit && originalCustomerData) {
        const hasChanges =
            payload.name !== originalCustomerData.name ||
            payload.mobile !== originalCustomerData.mobile ||
            payload.email !== originalCustomerData.email ||
            payload.gstNumber !== originalCustomerData.gstNumber ||
            payload.address !== originalCustomerData.address;

        if (!hasChanges) {
            closeCustomerModal();
            showPageAlert("No data has been updated.", "info");
            return;
        }
    }

    const url = isEdit ? `${API_BASE_URL}/${id}` : API_BASE_URL;
    const method = isEdit ? "PUT" : "POST";

    const saveBtn = document.getElementById("saveCustomerBtn");
    saveBtn.disabled = true;

    try {
        const response = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await parseResponseBody(response);
        if (!response.ok) {
            throw new Error(data.message || "Failed to save customer.");
        }

        closeCustomerModal();
        showPageAlert(
            isEdit ? "Customer updated successfully." : "Customer added successfully.",
            "success"
        );
        loadCustomers(document.getElementById("searchInput").value);
    } catch (error) {
        showModalAlert(error.message || "Error saving customer.", "error");
    } finally {
        saveBtn.disabled = false;
    }
}

async function openViewModal(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/${id}`);
        const data = await parseResponseBody(response);

        if (!response.ok) {
            throw new Error(data.message || "Failed to fetch customer details.");
        }

        const createdTimestamp = data.createdDate || data.createdAt;

        document.getElementById("viewModalContent").innerHTML = `
            <div class="view-label">ID:</div>
            <div class="view-value">${escapeHtml(data.id)}</div>

            <div class="view-label">Customer Name:</div>
            <div class="view-value">${escapeHtml(data.name)}</div>

            <div class="view-label">Mobile:</div>
            <div class="view-value">${escapeHtml(data.mobile)}</div>

            <div class="view-label">Email:</div>
            <div class="view-value">${escapeHtml(data.email || "-")}</div>

            <div class="view-label">GST Number:</div>
            <div class="view-value">${escapeHtml(data.gstNumber || "-")}</div>

            <div class="view-label">Address:</div>
            <div class="view-value">${escapeHtml(data.address || "-")}</div>

            <div class="view-label">Created Date:</div>
            <div class="view-value">${formatDateTime(createdTimestamp)}</div>
        `;

        document.getElementById("viewModal").classList.add("active");
    } catch (error) {
        showPageAlert(error.message || "Could not load customer details.", "error");
    }
}

function closeViewModal() {
    document.getElementById("viewModal").classList.remove("active");
}

function openDeleteModal(id, name) {
    customerIdToDelete = id;
    document.getElementById("deleteCustomerName").textContent = `${name} (ID: ${id})`;
    document.getElementById("deleteModal").classList.add("active");
}

function closeDeleteModal() {
    customerIdToDelete = null;
    document.getElementById("deleteModal").classList.remove("active");
}

async function confirmDeleteCustomer() {
    if (!customerIdToDelete) return;

    const confirmBtn = document.getElementById("confirmDeleteBtn");
    confirmBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/${customerIdToDelete}`, {
            method: "DELETE"
        });
        const data = await parseResponseBody(response);

        if (!response.ok) {
            throw new Error(data.message || "Failed to delete customer.");
        }

        closeDeleteModal();
        showPageAlert(data.message || "Customer deleted successfully.", "success");
        loadCustomers(document.getElementById("searchInput").value);
    } catch (error) {
        closeDeleteModal();
        showPageAlert(error.message || "Could not delete customer.", "error");
    } finally {
        confirmBtn.disabled = false;
    }
}

function clearPageAlert() {
    const alertBox = document.getElementById("pageAlert");
    if (!alertBox) return;

    if (pageAlertTimeout) {
        clearTimeout(pageAlertTimeout);
        pageAlertTimeout = null;
    }
    if (pageAlertClearTimeout) {
        clearTimeout(pageAlertClearTimeout);
        pageAlertClearTimeout = null;
    }

    alertBox.className = "alert-box";
    pageAlertClearTimeout = setTimeout(() => {
        if (
            !alertBox.classList.contains("show-success") &&
            !alertBox.classList.contains("show-error") &&
            !alertBox.classList.contains("show-info")
        ) {
            alertBox.innerHTML = "";
        }
    }, 260);
}

function showPageAlert(message, type = "success") {
    const alertBox = document.getElementById("pageAlert");
    if (!alertBox) return;

    if (pageAlertTimeout) {
        clearTimeout(pageAlertTimeout);
        pageAlertTimeout = null;
    }
    if (pageAlertClearTimeout) {
        clearTimeout(pageAlertClearTimeout);
        pageAlertClearTimeout = null;
    }

    let title = "Success";
    let icon = "✓";
    let statusClass = "show-success";

    if (type === "error") {
        title = "Error";
        icon = "!";
        statusClass = "show-error";
    } else if (type === "info") {
        title = "Info";
        icon = "i";
        statusClass = "show-info";
    }

    alertBox.className = "alert-box";
    alertBox.innerHTML = `
        <div class="toast-icon">${icon}</div>
        <div class="toast-body">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${escapeHtml(message)}</div>
        </div>
        <button type="button" class="toast-close" aria-label="Close" onclick="clearPageAlert()">&times;</button>
        <div class="toast-progress"></div>
    `;

    void alertBox.offsetWidth;
    alertBox.className = `alert-box ${statusClass}`;

    pageAlertTimeout = setTimeout(() => {
        clearPageAlert();
    }, 3500);
}

function showModalAlert(message, type) {
    const alertBox = document.getElementById("modalAlert");
    alertBox.textContent = message;
    alertBox.className = `alert-box ${type === "success" ? "show-success" : "show-error"}`;
}

function clearModalAlert() {
    const alertBox = document.getElementById("modalAlert");
    alertBox.textContent = "";
    alertBox.className = "alert-box";
}

function formatDateTime(dateValue) {
    if (!dateValue) return "-";
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) {
        return escapeHtml(String(dateValue));
    }
    return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).replace(",", "");
}

function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function escapeJsString(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'");
}