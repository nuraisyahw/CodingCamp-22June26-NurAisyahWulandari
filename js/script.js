/**
 * Expense & Budget Visualizer
 * js/script.js — Main application script
 *
 * Architecture: unidirectional data-flow
 *   User Action → Validator → Storage → Render
 *
 * All persistent state lives in localStorage under three fixed keys:
 *   "ebv_transactions"   — JSON array of Transaction objects
 *   "ebv_spending_limit" — integer string
 *   "ebv_theme"          — "light" | "dark"
 */

'use strict';

/* =============================================================
   MODULE-LEVEL STATE
   ============================================================= */

/** @type {Transaction[]} All stored transactions loaded from localStorage */
let transactions = [];

/** @type {number|null} Active spending limit, or null if not set */
let spendingLimit = null;

/** @type {"newest"|"highest"|"lowest"|"category"} Current sort mode */
let currentSort = 'newest';

/** @type {"light"|"dark"} Current UI theme */
let currentTheme = 'light';

/** @type {import('chart.js').Chart|null} Chart.js pie chart instance */
let pieChartInstance = null;

/* =============================================================
   STORAGE LAYER
   ============================================================= */

/**
 * Loads all persisted state from localStorage.
 * Falls back to safe defaults if storage is unavailable or data is malformed.
 * @returns {{ transactions: Transaction[], spendingLimit: number|null, theme: string }}
 */
function loadData() {
  let loadedTransactions = [];
  let loadedSpendingLimit = null;
  let loadedTheme = 'light';

  try {
    const rawTransactions = localStorage.getItem('ebv_transactions');
    if (rawTransactions) {
      const parsed = JSON.parse(rawTransactions);
      if (Array.isArray(parsed)) {
        loadedTransactions = parsed;
      }
    }
  } catch (e) {
    loadedTransactions = [];
  }

  try {
    const rawLimit = localStorage.getItem('ebv_spending_limit');
    if (rawLimit) {
      const parsed = parseInt(rawLimit, 10);
      if (!isNaN(parsed) && parsed > 0) {
        loadedSpendingLimit = parsed;
      }
    }
  } catch (e) {
    loadedSpendingLimit = null;
  }

  try {
    const rawTheme = localStorage.getItem('ebv_theme');
    if (rawTheme === 'dark' || rawTheme === 'light') {
      loadedTheme = rawTheme;
    }
  } catch (e) {
    loadedTheme = 'light';
  }

  return {
    transactions: loadedTransactions,
    spendingLimit: loadedSpendingLimit,
    theme: loadedTheme,
  };
}

/**
 * Persists the transactions array to localStorage.
 * @param {Transaction[]} txns
 */
function saveTransactions(txns) {
  try {
    localStorage.setItem('ebv_transactions', JSON.stringify(txns));
  } catch (e) { /* storage write failed — silently ignore */ }
}

/**
 * Persists the spending limit value to localStorage.
 * Removes the key when value is null (clears the limit).
 * @param {number|null} value
 */
function saveSpendingLimit(value) {
  try {
    if (value === null) {
      localStorage.removeItem('ebv_spending_limit');
    } else {
      localStorage.setItem('ebv_spending_limit', String(value));
    }
  } catch (e) { /* storage write failed — silently ignore */ }
}

/**
 * Persists the theme preference to localStorage.
 * @param {"light"|"dark"} theme
 */
function saveTheme(theme) {
  try {
    localStorage.setItem('ebv_theme', theme);
  } catch (e) { /* storage write failed — silently ignore */ }
}

/* =============================================================
   FORMATTER MODULE
   ============================================================= */

/**
 * Formats an integer as Indonesian Rupiah.
 * Example: formatRupiah(1500000) → "Rp1.500.000"
 * @param {number} amount - non-negative integer
 * @returns {string}
 */
function formatRupiah(amount) {
  return 'Rp' + Math.floor(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Generates a unique transaction ID.
 * Uses crypto.randomUUID() when available, falls back to timestamp + random string.
 * @returns {string}
 */
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now() + '-' + Math.random().toString(36).slice(2);
}

/* =============================================================
   VALIDATOR MODULE
   ============================================================= */

/**
 * Validates all fields of the transaction form.
 * Collects all errors before returning so that every inline error can be shown at once.
 * @param {string} itemName  - raw value from Item Name input
 * @param {string} amountStr - raw value from Amount input
 * @param {string} category  - selected value from Category dropdown
 * @returns {{ valid: boolean, errors: { itemName?: string, amount?: string, category?: string } }}
 */
function validateTransaction(itemName, amountStr, category) {
  const errors = {};

  if (!itemName || itemName.trim() === '') {
    errors.itemName = 'Item Name wajib diisi.';
  }

  const amountNum = Number(amountStr);
  if (
    amountStr === '' ||
    amountStr === null ||
    amountStr === undefined ||
    !Number.isInteger(amountNum) ||
    amountNum <= 0 ||
    amountNum > 999999999
  ) {
    errors.amount = 'Amount harus berupa angka lebih dari 0.';
  }

  const validCategories = ['Food', 'Transport', 'Fun'];
  if (!category || !validCategories.includes(category)) {
    errors.category = 'Category wajib dipilih.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a spending limit input value.
 * @param {string} limitStr - raw value from Spending Limit input
 * @returns {{ valid: boolean, cleared: boolean, value: number|null, error?: string }}
 *   cleared=true means the user wants to remove the limit (empty input).
 */
function validateSpendingLimit(limitStr) {
  if (limitStr === '' || limitStr === null || limitStr === undefined) {
    return { valid: true, cleared: true, value: null };
  }

  const parsed = Number(limitStr);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return {
      valid: false,
      cleared: false,
      value: null,
      error: 'Spending Limit harus berupa angka bulat positif lebih dari 0.',
    };
  }

  return { valid: true, cleared: false, value: parsed };
}

/* =============================================================
   SORT MODULE
   ============================================================= */

/**
 * Returns a new sorted copy of the transactions array.
 * The original array is never mutated.
 * @param {Transaction[]} txns
 * @param {"newest"|"highest"|"lowest"|"category"} sortMode
 * @returns {Transaction[]}
 */
function sortTransactions(txns, sortMode) {
  // Work on a shallow copy to preserve the original order
  const copy = [...txns];

  switch (sortMode) {
    case 'newest':
      // Descending timestamp (ISO 8601 strings compare correctly lexicographically)
      copy.sort((a, b) => (b.timestamp > a.timestamp ? 1 : b.timestamp < a.timestamp ? -1 : 0));
      break;

    case 'highest':
      // Descending amount; tie-break: descending timestamp
      copy.sort((a, b) => {
        if (b.amount !== a.amount) return b.amount - a.amount;
        return b.timestamp > a.timestamp ? 1 : b.timestamp < a.timestamp ? -1 : 0;
      });
      break;

    case 'lowest':
      // Ascending amount; tie-break: descending timestamp
      copy.sort((a, b) => {
        if (a.amount !== b.amount) return a.amount - b.amount;
        return b.timestamp > a.timestamp ? 1 : b.timestamp < a.timestamp ? -1 : 0;
      });
      break;

    case 'category':
      // Ascending category (A–Z); tie-break: descending timestamp
      copy.sort((a, b) => {
        const catCompare = a.category.localeCompare(b.category);
        if (catCompare !== 0) return catCompare;
        return b.timestamp > a.timestamp ? 1 : b.timestamp < a.timestamp ? -1 : 0;
      });
      break;

    default:
      // Unknown sort mode — return as-is
      break;
  }

  return copy;
}

/* =============================================================
   RENDER LAYER
   ============================================================= */

/**
 * Renders the transaction list inside #transaction-list.
 * Applies current sort order before rendering.
 * @param {Transaction[]} txns
 * @param {string} sortMode
 */
function renderTransactionList(txns, sortMode) {
  const listEl = document.getElementById('transaction-list');
  if (!listEl) return;

  listEl.innerHTML = '';

  if (!txns || txns.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'empty-message';
    emptyLi.id = 'empty-message';
    emptyLi.textContent = 'Belum ada transaksi.';
    listEl.appendChild(emptyLi);
    return;
  }

  const sorted = sortTransactions(txns, sortMode);

  sorted.forEach((tx) => {
    const li = document.createElement('li');
    li.className = 'transaction-item';
    li.dataset.id = tx.id;

    // Badge class per category
    const badgeClass = 'badge-' + tx.category.toLowerCase();

    li.innerHTML = `
      <div class="transaction-info">
        <span class="transaction-name">${escapeHtml(tx.itemName)}</span>
        <span class="transaction-meta">
          <span class="badge ${badgeClass}">${escapeHtml(tx.category)}</span>
        </span>
      </div>
      <span class="transaction-amount">${formatRupiah(tx.amount)}</span>
      <button
        type="button"
        class="btn btn-danger"
        data-id="${escapeHtml(tx.id)}"
        aria-label="Hapus transaksi ${escapeHtml(tx.itemName)}"
      >Hapus</button>
    `;

    listEl.appendChild(li);
  });
}

/**
 * Updates #total-card with the sum of all transaction amounts.
 * Shows warning styling when total exceeds spendingLimit.
 * @param {Transaction[]} txns
 * @param {number|null} limit
 */
function renderTotalCard(txns, limit) {
  const totalCard  = document.getElementById('total-card');
  const totalAmountEl = document.getElementById('total-amount');
  const warningEl  = document.getElementById('total-warning');

  if (!totalCard || !totalAmountEl || !warningEl) return;

  const total = txns.reduce((sum, tx) => sum + tx.amount, 0);

  if (limit && limit > 0) {
    totalAmountEl.textContent = formatRupiah(total) + ' / ' + formatRupiah(limit);
  } else {
    totalAmountEl.textContent = formatRupiah(total);
  }

  // Apply warning state when total exceeds limit
  if (limit && limit > 0 && total > limit) {
    totalCard.classList.add('over-limit');
    warningEl.hidden = false;
  } else {
    totalCard.classList.remove('over-limit');
    warningEl.hidden = true;
  }
}

/**
 * Calculates pie chart data (per-category percentages).
 * Extracted as a pure helper for testability.
 * @param {Transaction[]} txns
 * @returns {{ labels: string[], values: number[], colors: string[] }}
 */
function calculatePieChartData(txns) {
  const categories = ['Food', 'Transport', 'Fun'];
  const colors     = ['#f59e0b', '#3b82f6', '#10b981'];

  const totalAmount = txns.reduce((s, t) => s + t.amount, 0);

  const values = categories.map((cat) => {
    const catSum = txns
      .filter((t) => t.category === cat)
      .reduce((s, t) => s + t.amount, 0);
    if (totalAmount === 0) return 0;
    return Math.round((catSum / totalAmount) * 1000) / 10; // 1 decimal place
  });

  return { labels: categories, values, colors };
}

/**
 * Renders or updates the Chart.js pie chart.
 * Creates the Chart instance on first call; calls chart.update() on subsequent calls.
 * Hides the canvas and shows a placeholder when no transactions exist.
 * @param {Transaction[]} txns
 */
function renderPieChart(txns) {
  // Guard: Chart.js may not be loaded (CDN failure)
  if (typeof Chart === 'undefined') return;

  const canvas      = document.getElementById('pie-chart');
  const placeholder = document.getElementById('chart-placeholder');

  if (!canvas || !placeholder) return;

  if (!txns || txns.length === 0) {
    canvas.hidden = true;
    placeholder.hidden = false;

    // Destroy existing chart instance to free memory
    if (pieChartInstance) {
      pieChartInstance.destroy();
      pieChartInstance = null;
    }
    return;
  }

  canvas.hidden = false;
  placeholder.hidden = true;

  const { labels, values, colors } = calculatePieChartData(txns);

  if (pieChartInstance) {
    // Update existing chart instance
    pieChartInstance.data.datasets[0].data = values;
    pieChartInstance.update();
  } else {
    // Create new chart instance
    pieChartInstance = new Chart(canvas, {
      type: 'pie',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: '#ffffff',
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${ctx.parsed.toFixed(1)}%`,
            },
          },
        },
      },
    });
  }
}

/**
 * Restores the spending limit input field from current state.
 * @param {number|null} limit
 */
function renderSpendingLimitCard(limit) {
  const input = document.getElementById('spending-limit-input');
  if (!input) return;
  input.value = limit !== null ? String(limit) : '';
}

/**
 * Master render function — calls all sub-renderers with current state.
 */
function renderAll() {
  renderTransactionList(transactions, currentSort);
  renderTotalCard(transactions, spendingLimit);
  renderPieChart(transactions);
  renderSpendingLimitCard(spendingLimit);
}

/* =============================================================
   THEME MODULE
   ============================================================= */

/**
 * Applies a theme by toggling the "dark" class on <body>.
 * Saves the preference to localStorage.
 * @param {"light"|"dark"} theme
 */
function applyTheme(theme) {
  const body = document.body;
  if (theme === 'dark') {
    body.classList.add('dark');
    document.documentElement.classList.add('dark');
  } else {
    body.classList.remove('dark');
    document.documentElement.classList.remove('dark');
  }

  // Update toggle button label
  const toggleBtn   = document.getElementById('theme-toggle');
  const iconEl      = toggleBtn ? toggleBtn.querySelector('.theme-icon') : null;
  const labelEl     = toggleBtn ? toggleBtn.querySelector('.theme-label') : null;

  if (theme === 'dark') {
    if (iconEl)  iconEl.textContent  = '☀️';
    if (labelEl) labelEl.textContent = 'Light Mode';
    if (toggleBtn) toggleBtn.setAttribute('aria-label', 'Beralih ke Light Mode');
  } else {
    if (iconEl)  iconEl.textContent  = '🌙';
    if (labelEl) labelEl.textContent = 'Dark Mode';
    if (toggleBtn) toggleBtn.setAttribute('aria-label', 'Beralih ke Dark Mode');
  }

  saveTheme(theme);
  currentTheme = theme;
}

/**
 * Flips between "light" and "dark" theme.
 * @returns {"light"|"dark"} The new theme after toggling
 */
function toggleTheme() {
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  applyTheme(newTheme);
  return newTheme;
}

/* =============================================================
   UTILITY
   ============================================================= */

/**
 * Escapes special HTML characters to prevent XSS when inserting
 * user-provided strings via innerHTML.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * Clears all inline validation error messages from the transaction form.
 */
function clearTransactionFormErrors() {
  const errorIds = ['item-name-error', 'amount-error', 'category-error'];
  errorIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
}

/**
 * Displays inline validation errors for the transaction form.
 * @param {{ itemName?: string, amount?: string, category?: string }} errors
 */
function showTransactionFormErrors(errors) {
  if (errors.itemName) {
    const el = document.getElementById('item-name-error');
    if (el) el.textContent = errors.itemName;
  }
  if (errors.amount) {
    const el = document.getElementById('amount-error');
    if (el) el.textContent = errors.amount;
  }
  if (errors.category) {
    const el = document.getElementById('category-error');
    if (el) el.textContent = errors.category;
  }
}

/* =============================================================
   EVENT HANDLER LAYER
   ============================================================= */

/**
 * Wires all DOM event listeners.
 * Called once after DOMContentLoaded.
 */
function initEventListeners() {
  // --- Transaction Form submit ---
  const transactionForm = document.getElementById('transaction-form');
  if (transactionForm) {
    transactionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearTransactionFormErrors();

      const itemName  = document.getElementById('item-name').value;
      const amountStr = document.getElementById('amount').value;
      const category  = document.getElementById('category').value;

      const { valid, errors } = validateTransaction(itemName, amountStr, category);

      if (!valid) {
        showTransactionFormErrors(errors);
        return;
      }

      /** @type {Transaction} */
      const newTransaction = {
        id:        generateId(),
        itemName:  itemName.trim().slice(0, 100),
        amount:    parseInt(amountStr, 10),
        category,
        timestamp: new Date().toISOString(),
      };

      transactions.push(newTransaction);
      saveTransactions(transactions);
      renderAll();

      // Reset form fields to initial state
      transactionForm.reset();
    });
  }

  // --- Delete via event delegation on #transaction-list ---
  const transactionList = document.getElementById('transaction-list');
  if (transactionList) {
    transactionList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;

      const idToDelete = btn.dataset.id;
      transactions = transactions.filter((tx) => tx.id !== idToDelete);
      saveTransactions(transactions);
      renderAll();
    });
  }

  // --- Spending Limit Form submit ---
  const spendingLimitForm = document.getElementById('spending-limit-form');
  if (spendingLimitForm) {
    spendingLimitForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const limitStr = document.getElementById('spending-limit-input').value;
      const result   = validateSpendingLimit(limitStr);

      const errorEl = document.getElementById('spending-limit-error');
      if (!result.valid) {
        if (errorEl) errorEl.textContent = result.error;
        return;
      }

      if (errorEl) errorEl.textContent = '';

      if (result.cleared) {
        spendingLimit = null;
      } else {
        spendingLimit = result.value;
      }

      saveSpendingLimit(spendingLimit);
      renderAll();
    });
  }

  // --- Sort Dropdown change ---
  const sortDropdown = document.getElementById('sort-dropdown');
  if (sortDropdown) {
    sortDropdown.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderAll();
    });
  }

  // --- Theme Toggle click ---
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      toggleTheme();
    });
  }
}

/* =============================================================
   APP INITIALISATION
   ============================================================= */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Load persisted state
  const data    = loadData();
  transactions  = data.transactions;
  spendingLimit = data.spendingLimit;
  currentTheme  = data.theme;

  // 2. Apply theme FIRST to prevent flash of unstyled content (FOUC)
  applyTheme(currentTheme);

  // 3. Render the initial UI
  renderAll();

  // 4. Wire up event listeners
  initEventListeners();
});

/* =============================================================
   JSDoc Typedef (for IDE support — no runtime effect)
   ============================================================= */

/**
 * @typedef {Object} Transaction
 * @property {string} id        - Unique identifier
 * @property {string} itemName  - Trimmed item name, max 100 chars
 * @property {number} amount    - Positive integer 1–999,999,999
 * @property {string} category  - "Food" | "Transport" | "Fun"
 * @property {string} timestamp - ISO 8601 date string
 */
