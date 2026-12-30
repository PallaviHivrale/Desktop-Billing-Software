const API_URL = "http://localhost:8081/api/categories";
const SUBCATEGORY_URL = "http://localhost:8081/api/subcategories";
const PRODUCT_URL = "http://localhost:8081/api/products";

let cachedCategoryData = [];
let offlineMode = false;
let nextLocalId = 100;

const SAMPLE_DATA = [
    {
        category: { id: 1, name: "Clothing & Fashion" },
        subcategories: [
            { id: 11, name: "Footwear", categoryId: 1 },
            { id: 12, name: "Kids Wear", categoryId: 1 }
        ]
    },
    {
        category: { id: 2, name: "Electronics" },
        subcategories: [
            { id: 21, name: "Audio & Headphones", categoryId: 2 }
        ]
    }
];

function initCategoryManager() {
    bindUIEvents();
    loadCategories();
    loadTotalProductsCount();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCategoryManager);
} else {
    initCategoryManager();
}

function bindUIEvents() {
    document.getElementById("openAddCategoryBtn")?.addEventListener("click", function (e) {
        e.preventDefault();
        openCategoryForm();
    });

    document.getElementById("saveCategoryBtn")?.addEventListener("click", function (e) {
        e.preventDefault();
        saveCategory();
    });

    document.getElementById("cancelCategoryBtn")?.addEventListener("click", function (e) {
        e.preventDefault();
        closeCategoryForm();
    });

    document.getElementById("topCloseModalBtn")?.addEventListener("click", function (e) {
        e.preventDefault();
        closeCategoryModal();
    });

    document.getElementById("footerCloseModalBtn")?.addEventListener("click", function (e) {
        e.preventDefault();
        closeCategoryModal();
    });

    document.getElementById("clearSearchBtn")?.addEventListener("click", function (e) {
        e.preventDefault();
        clearCategorySearch();
    });

    const searchInput = document.getElementById("categorySearch");
    if (searchInput) {
        searchInput.addEventListener("input", function () {
            syncClearButton();
            filterCategories();
        });
    }

    const nameInput = document.getElementById("categoryName");
    if (nameInput) {
        nameInput.addEventListener("keydown", function (e) {
            if (e.key === "Enter") {
                e.preventDefault();
                saveCategory();
            } else if (e.key === "Escape") {
                e.preventDefault();
                closeCategoryForm();
            }
        });
    }
}

function syncClearButton() {
    const input = document.getElementById("categorySearch");
    const clearBtn = document.getElementById("clearSearchBtn");
    if (!input || !clearBtn) return;

    if (input.value.trim().length > 0) {
        clearBtn.classList.remove("hidden");
        clearBtn.classList.add("inline-flex");
    } else {
        clearBtn.classList.add("hidden");
        clearBtn.classList.remove("inline-flex");
    }
}

function openCategoryModal() {
    const modal = document.getElementById("categoryModal");
    if (modal) modal.style.display = "flex";
}

function closeCategoryModal() {
    const modal = document.getElementById("categoryModal");
    if (modal) modal.style.display = "none";
}

function openCategoryForm() {
    const form = document.getElementById("categoryForm");
    if (!form) return;

    form.classList.remove("hidden");
    form.style.display = "block";

    const title = document.getElementById("formTitle");
    const idInput = document.getElementById("categoryId");
    const nameInput = document.getElementById("categoryName");

    if (title) title.textContent = "Add Category";
    if (idInput) idInput.value = "";
    if (nameInput) {
        nameInput.value = "";
        nameInput.focus();
    }
}

function closeCategoryForm() {
    const form = document.getElementById("categoryForm");
    if (!form) return;

    form.classList.add("hidden");
    form.style.display = "none";
}

function handleSearchInput() {
    syncClearButton();
    filterCategories();
}

function clearCategorySearch() {
    const input = document.getElementById("categorySearch");
    if (input) {
        input.value = "";
        input.focus();
    }
    syncClearButton();
    filterCategories();
}

function toggleCategorySection(categoryId) {
    const listEl = document.getElementById(`subcategories-${categoryId}`);
    const chevronEl = document.getElementById(`chevron-${categoryId}`);
    if (listEl) listEl.classList.toggle("collapsed");
    if (chevronEl) chevronEl.classList.toggle("collapsed");
}

async function loadTotalProductsCount() {
    const prodEl = document.getElementById("totalProductsCount");
    if (!prodEl) return;

    try {
        const response = await fetch(PRODUCT_URL);
        if (!response.ok) throw new Error("Product API unavailable");
        const products = await response.json();
        if (Array.isArray(products)) {
            prodEl.textContent = products.length;
        }
    } catch (_) {
        prodEl.textContent = offlineMode ? "84" : "0";
    }
}

async function loadCategories() {
    const container = document.getElementById("categoryCardsContainer");
    if (!container) return;

    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error("Unable to load categories");
        }

        offlineMode = false;
        const categories = await response.json();

        if (!Array.isArray(categories) || categories.length === 0) {
            cachedCategoryData = [];
            updateCounts(0, 0);
            container.innerHTML = `<div class="py-8 text-center text-sm text-slate-500">No categories found. Click "+ Add Category" to create one.</div>`;
            return;
        }

        const items = [];
        let totalSubcategories = 0;

        for (const category of categories) {
            const subResponse = await fetch(`${SUBCATEGORY_URL}/category/${category.id}`);
            const subcategories = subResponse.ok ? await subResponse.json() : [];
            const safeSubs = Array.isArray(subcategories) ? subcategories : [];
            totalSubcategories += safeSubs.length;

            items.push({ category, subcategories: safeSubs });
        }

        cachedCategoryData = items;
        updateCounts(categories.length, totalSubcategories);
        renderCategoryCards(items);

    } catch (error) {
        console.warn("Backend unreachable, running in local preview/test mode:", error.message);
        offlineMode = true;
        if (cachedCategoryData.length === 0) {
            cachedCategoryData = JSON.parse(JSON.stringify(SAMPLE_DATA));
        }
        const totalSubs = cachedCategoryData.reduce((sum, item) => sum + item.subcategories.length, 0);
        updateCounts(cachedCategoryData.length, totalSubs);
        loadTotalProductsCount();
        renderCategoryCards(cachedCategoryData);
    }
}

function updateCounts(categoryCount, subcategoryCount) {
    const catEl = document.getElementById("categoryCount");
    const subEl = document.getElementById("subcategoryCount");
    if (catEl) catEl.textContent = categoryCount;
    if (subEl) subEl.textContent = subcategoryCount;
}

function filterCategories() {
    const query = (document.getElementById("categorySearch")?.value || "").trim().toLowerCase();

    if (!query) {
        renderCategoryCards(cachedCategoryData);
        return;
    }

    const filtered = cachedCategoryData
        .map(({ category, subcategories }) => {
            const catMatches = (category.name || "").toLowerCase().includes(query);
            const matchingSubs = subcategories.filter(sub =>
                (sub.name || "").toLowerCase().includes(query)
            );

            if (catMatches) return { category, subcategories };
            if (matchingSubs.length > 0) return { category, subcategories: matchingSubs };
            return null;
        })
        .filter(Boolean);

    renderCategoryCards(filtered, true);
}

function renderCategoryCards(items, expandAll = false) {
    const container = document.getElementById("categoryCardsContainer");
    if (!container) return;
    container.innerHTML = "";

    if (!items || items.length === 0) {
        container.innerHTML = `<div class="py-8 text-center text-sm text-slate-500">No matching categories or subcategories found.</div>`;
        return;
    }

    const editIconSvg = `
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
        </svg>
    `;

    const deleteIconSvg = `
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
        </svg>
    `;

    const folderIconSvg = `
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"></path>
        </svg>
    `;

    const chevronIconSvg = `
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
    `;

    items.forEach(({ category, subcategories }, index) => {
        const isExpanded = expandAll || index === 0;
        const card = document.createElement("div");
        card.className = "bg-white";

        const safeCatName = escapeHtml(category.name);
        const jsCatName = escapeJsString(category.name);

        const subHtml = subcategories.length > 0
            ? subcategories.map(sub => {
                const safeSubName = escapeHtml(sub.name);
                const jsSubName = escapeJsString(sub.name);
                return `
                    <div class="flex items-center justify-between py-2.5 px-3 border-t border-slate-100 text-sm text-slate-600 hover:bg-slate-50/70 hover:text-slate-900 rounded-md transition">
                        <span class="truncate pr-3" title="${safeSubName}">${safeSubName}</span>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" title="Edit Subcategory" aria-label="Edit Subcategory"
                                onclick="editSubcategory(${sub.id}, ${category.id}, '${jsSubName}')"
                                class="w-7 h-7 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 inline-flex items-center justify-center transition cursor-pointer">
                                ${editIconSvg}
                            </button>
                            <button type="button" title="Delete Subcategory" aria-label="Delete Subcategory"
                                onclick="deleteSubcategory(${sub.id})"
                                class="w-7 h-7 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition cursor-pointer">
                                ${deleteIconSvg}
                            </button>
                        </div>
                    </div>
                `;
            }).join("")
            : `<div class="py-2.5 px-3 border-t border-slate-100 text-xs text-slate-400 italic">No subcategories yet. Click "+ Add Subcategory" to add one.</div>`;

        card.innerHTML = `
            <div class="flex items-center justify-between gap-3 py-3 px-2 hover:bg-slate-50/60 transition">
                <div class="flex items-center gap-2.5 cursor-pointer select-none min-w-0" onclick="toggleCategorySection(${category.id})">
                    <span class="chevron-icon text-slate-400 inline-flex shrink-0 ${isExpanded ? "" : "collapsed"}" id="chevron-${category.id}">
                        ${chevronIconSvg}
                    </span>
                    <span class="text-slate-500 inline-flex shrink-0">
                        ${folderIconSvg}
                    </span>
                    <span class="text-sm font-semibold text-slate-800 truncate">${safeCatName}</span>
                    <span class="text-xs font-semibold text-blue-600 px-1.5 shrink-0">${subcategories.length}</span>
                </div>

                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="addSubcategory(${category.id})"
                            class="h-7 px-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-md inline-flex items-center gap-1 transition cursor-pointer">
                        + Add Subcategory
                    </button>
                    <button type="button" title="Edit Category" aria-label="Edit Category"
                            onclick="editCategory(${category.id}, '${jsCatName}')"
                            class="w-7 h-7 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 inline-flex items-center justify-center transition cursor-pointer">
                        ${editIconSvg}
                    </button>
                    <button type="button" title="Delete Category" aria-label="Delete Category"
                            onclick="deleteCategory(${category.id})"
                            class="w-7 h-7 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition cursor-pointer">
                        ${deleteIconSvg}
                    </button>
                </div>
            </div>

            <div class="subcategory-list pl-8 pr-1 pb-2 ${isExpanded ? "" : "collapsed"}" id="subcategories-${category.id}">
                ${subHtml}
            </div>
        `;

        container.appendChild(card);
    });
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char];
    });
}

function escapeJsString(value) {
    return String(value ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/\r?\n/g, " ");
}

async function saveCategory() {
    const id = document.getElementById("categoryId")?.value || "";
    const name = (document.getElementById("categoryName")?.value || "").trim();

    if (!name) {
        alert("Please enter category name");
        return;
    }

    if (offlineMode) {
        if (id) {
            const target = cachedCategoryData.find(x => String(x.category.id) === String(id));
            if (target) target.category.name = name;
            alert("Category updated (preview mode)");
        } else {
            cachedCategoryData.unshift({
                category: { id: ++nextLocalId, name },
                subcategories: []
            });
            alert("Category added (preview mode)");
        }
        closeCategoryForm();
        loadCategories();
        return;
    }

    try {
        const response = await fetch(id ? `${API_URL}/${id}` : API_URL, {
            method: id ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name })
        });

        if (!response.ok) {
            const message = await response.text();
            throw new Error(message || "Unable to save category");
        }

        alert(id ? "Category updated successfully" : "Category added successfully");
        closeCategoryForm();
        loadCategories();
    } catch (error) {
        alert(error.message);
    }
}

function editCategory(id, name) {
    const idInput = document.getElementById("categoryId");
    const nameInput = document.getElementById("categoryName");
    const title = document.getElementById("formTitle");
    const form = document.getElementById("categoryForm");

    if (idInput) idInput.value = id;
    if (nameInput) nameInput.value = name;
    if (title) title.textContent = "Edit Category";
    if (form) {
        form.classList.remove("hidden");
        form.style.display = "block";
    }
    if (nameInput) nameInput.focus();
}

async function deleteCategory(id) {
    if (!confirm("Are you sure you want to delete this category?")) return;

    if (offlineMode) {
        cachedCategoryData = cachedCategoryData.filter(x => String(x.category.id) !== String(id));
        loadCategories();
        return;
    }

    try {
        const response = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
        if (!response.ok) {
            const message = await response.text();
            throw new Error(message || "Unable to delete category.");
        }
        alert("Category deleted successfully");
        loadCategories();
    } catch (error) {
        alert(error.message);
    }
}

async function addSubcategory(categoryId) {
    const name = prompt("Enter subcategory name:");
    if (!name || !name.trim()) return;

    if (offlineMode) {
        const target = cachedCategoryData.find(x => String(x.category.id) === String(categoryId));
        if (target) {
            target.subcategories.push({ id: ++nextLocalId, name: name.trim(), categoryId });
        }
        loadCategories();
        return;
    }

    try {
        const response = await fetch(SUBCATEGORY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name.trim(), categoryId })
        });

        if (!response.ok) {
            const message = await response.text();
            throw new Error(message || "Unable to add subcategory");
        }
        alert("Subcategory added successfully");
        loadCategories();
    } catch (error) {
        alert(error.message);
    }
}

async function editSubcategory(subcategoryId, categoryId, currentName) {
    const updatedName = prompt("Update subcategory name:", currentName);
    if (!updatedName || !updatedName.trim()) return;

    if (offlineMode) {
        for (const item of cachedCategoryData) {
            const sub = item.subcategories.find(s => String(s.id) === String(subcategoryId));
            if (sub) {
                sub.name = updatedName.trim();
                break;
            }
        }
        loadCategories();
        return;
    }

    try {
        const response = await fetch(`${SUBCATEGORY_URL}/${subcategoryId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: updatedName.trim(), categoryId })
        });

        if (!response.ok) {
            const message = await response.text();
            throw new Error(message || "Unable to update subcategory");
        }
        alert("Subcategory updated successfully");
        loadCategories();
    } catch (error) {
        alert(error.message);
    }
}

async function deleteSubcategory(subcategoryId) {
    if (!confirm("Are you sure you want to delete this subcategory?")) return;

    if (offlineMode) {
        for (const item of cachedCategoryData) {
            item.subcategories = item.subcategories.filter(s => String(s.id) !== String(subcategoryId));
        }
        loadCategories();
        return;
    }

    try {
        const response = await fetch(`${SUBCATEGORY_URL}/${subcategoryId}`, { method: "DELETE" });
        if (!response.ok) {
            const message = await response.text();
            throw new Error(message || "Unable to delete subcategory");
        }
        alert("Subcategory deleted successfully");
        loadCategories();
    } catch (error) {
        alert(error.message);
    }
}