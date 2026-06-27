# Design Document — Expense & Budget Visualizer

## Overview

Expense & Budget Visualizer is a fully client-side, single-page web application for recording and visualising daily expenses. There is no backend, no database, and no build step — the entire application runs in a modern browser using three static files: `index.html`, `css/style.css`, and `js/script.js`.

**Technology choices:**
- **HTML5** — semantic markup, accessible form elements
- **CSS3** — custom properties (variables) for theming, Flexbox for layout, media queries for responsiveness
- **Vanilla JavaScript ES6** — modules pattern via IIFEs/functions, `localStorage` API, `Date` API
- **Chart.js (CDN)** — only external dependency; used exclusively for the pie chart

**Key constraints:**
- All persistent state lives in `window.localStorage` under three fixed keys: `ebv_transactions`, `ebv_spending_limit`, `ebv_theme`
- No page reload should ever be required to reflect a data change
- The application must be fully usable without a mouse (keyboard navigation + screen reader)

---

## Architecture

The application follows a simple **unidirectional data-flow** pattern without a framework:

```
User Action
    │
    ▼
Event Handler (js/script.js)
    │
    ├─► Validator (validateTransaction / validateSpendingLimit)
    │       │ invalid → show inline error, abort
    │       │ valid   ↓
    ├─► Storage Layer (loadData / saveTransactions / saveSpendingLimit / saveTheme)
    │       │ reads/writes window.localStorage
    │       ↓
    └─► Render Layer (renderAll)
            ├─ renderTransactionList()
            ├─ renderTotalCard()
            ├─ renderPieChart()
            └─ renderSpendingLimitCard()
```

**Design principles:**
1. **Single source of truth** — in-memory arrays (`transactions`, `spendingLimit`) are always loaded from `localStorage` on startup and kept in sync on every mutation.
2. **Re-render on every mutation** — after any add/delete/limit-save/theme-toggle, a full `renderAll()` is called. Because the DOM updates are cheap (few dozen items at most), this keeps state management trivial.
3. **No global mutable variables beyond state** — only `transactions` (array), `spendingLimit` (number|null), `currentSort` (string), and `currentTheme` (string) are module-level state.
4. **Fail-safe storage** — every `localStorage` read is wrapped in a `try/catch`; malformed data falls back to safe defaults.

---

## Components and Interfaces

### 1. Validator Module

Responsible for all input validation before any storage write.

```js
/**
 * Validates the transaction form fields.
 * @param {string} itemName  - raw value from Item Name input
 * @param {string} amountStr - raw value from Amount input
 * @param {string} category  - selected value from Category dropdown
 * @returns {{ valid: boolean, errors: { itemName?: string, amount?: string, category?: string } }}
 */
function validateTransaction(itemName, amountStr, category) { ... }

/**
 * Validates a spending limit input value.
 * @param {string} limitStr - raw value from Spending Limit input
 * @returns {{ valid: boolean, cleared: boolean, value: number|null, error?: string }}
 *   cleared=true when the input is empty (means "remove limit")
 */
function validateSpendingLimit(limitStr) { ... }
```

**Validation rules for `validateTransaction`:**
- `itemName.trim()` must be non-empty → error: `"Item Name wajib diisi."`
- `amount` must be a positive integer ≥ 1 and ≤ 999,999,999 → error: `"Amount harus berupa angka lebih dari 0."`
- `category` must be one of `["Food", "Transport", "Fun"]` (not the placeholder) → error: `"Category wajib dipilih."`
- All errors are returned together so all inline error messages can be shown at once.

**Validation rules for `validateSpendingLimit`:**
- Empty string → `{ valid: true, cleared: true }` (user wants to remove the limit)
- Non-numeric, zero, or negative → `{ valid: false, error: "..." }`
- Valid positive integer → `{ valid: true, cleared: false, value: n }`

### 2. Storage Layer

Thin wrappers over `localStorage` with error handling.

```js
/** Loads all persisted state. Returns { transactions, spendingLimit, theme }. */
function loadData() { ... }

/** Persists the current transactions array. */
function saveTransactions(transactions) { ... }

/** Persists the spending limit (number) or removes the key if null. */
function saveSpendingLimit(value) { ... }

/** Persists the theme preference ("light" | "dark"). */
function saveTheme(theme) { ... }
```

Keys used: `"ebv_transactions"` (JSON array), `"ebv_spending_limit"` (string of integer), `"ebv_theme"` (`"light"` | `"dark"`).

### 3. Formatter Module

Pure functions for display formatting.

```js
/**
 * Formats an integer as Indonesian Rupiah.
 * @param {number} amount - non-negative integer
 * @returns {string} e.g. "Rp1.500.000"
 */
function formatRupiah(amount) { ... }

/**
 * Generates a unique transaction ID.
 * @returns {string} - timestamp-based or crypto.randomUUID() with timestamp fallback
 */
function generateId() { ... }
```

### 4. Sort Module

```js
/**
 * Returns a sorted copy of the transactions array.
 * @param {Transaction[]} transactions
 * @param {"newest" | "highest" | "lowest" | "category"} sortMode
 * @returns {Transaction[]} new array, original untouched
 */
function sortTransactions(transactions, sortMode) { ... }
```

Sort comparators:
- `"newest"`: descending `timestamp` string comparison (ISO 8601 lexicographic order is correct)
- `"highest"`: descending `amount`, tie-break descending `timestamp`
- `"lowest"`: ascending `amount`, tie-break descending `timestamp`
- `"category"`: ascending `category` alphabetically, tie-break descending `timestamp`

### 5. Render Layer

```js
/** Master render — calls all sub-renderers. */
function renderAll() { ... }

/** Renders <li> items inside #transaction-list. */
function renderTransactionList(transactions, sortMode) { ... }

/** Updates #total-card content and warning state. */
function renderTotalCard(transactions, spendingLimit) { ... }

/**
 * Updates the Chart.js pie chart.
 * Creates instance on first call; calls chart.update() on subsequent calls.
 */
function renderPieChart(transactions) { ... }

/** Restores the spending limit input field from state. */
function renderSpendingLimitCard(spendingLimit) { ... }
```

### 6. Event Handler Layer

```js
/** Wires all DOM event listeners. Called once on DOMContentLoaded. */
function initEventListeners() { ... }
```

Handles:
- `transactionForm` submit → validate → add transaction → save → renderAll
- Delete buttons (event delegation on `#transaction-list`) → remove by id → save → renderAll
- `spendingLimitForm` submit → validate → save → renderAll
- `sortDropdown` change → update `currentSort` → renderAll
- `themeToggle` click → toggle theme → save → apply CSS class

### 7. Theme Module

```js
/** Applies theme class to <body> and saves to localStorage. */
function applyTheme(theme) { ... }

/** Toggles between "light" and "dark". */
function toggleTheme() { ... }
```

Theme class applied to `<body>`: `class="dark"` for dark mode, no class (or `class="light"`) for light mode. CSS custom properties switch automatically via the body class selector.

---

## Data Models

### Transaction Object

```js
/**
 * @typedef {Object} Transaction
 * @property {string}  id        - Unique ID (crypto.randomUUID() or timestamp-based fallback)
 * @property {string}  itemName  - Trimmed item name, max 100 characters
 * @property {number}  amount    - Positive integer, 1–999,999,999
 * @property {string}  category  - "Food" | "Transport" | "Fun"
 * @property {string}  timestamp - ISO 8601 string, e.g. "2024-01-15T10:30:00.000Z"
 */
```

**Storage format (key `"ebv_transactions"`):**
```json
[
  {
    "id": "1705312200000-a1b2c3",
    "itemName": "Nasi Goreng",
    "amount": 25000,
    "category": "Food",
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
]
```

### Spending Limit

Stored as a plain integer string under key `"ebv_spending_limit"`.

- `"150000"` → parsed as `150000`
- Key absent or empty string → no limit active (`spendingLimit = null` in memory)

### Theme Preference

Stored as `"light"` or `"dark"` under key `"ebv_theme"`.
Default when absent: `"light"`.

### In-Memory Application State

```js
let transactions  = [];           // Transaction[]
let spendingLimit = null;         // number | null
let currentSort   = "newest";     // "newest" | "highest" | "lowest" | "category"
let currentTheme  = "light";      // "light" | "dark"
let pieChartInstance = null;      // Chart.js instance | null
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

---

### Property 1: Validation rejects any incomplete submission

*For any* combination of Transaction_Form field values where at least one field is empty (after trimming), or the Amount is not a valid positive integer, or the Category is the placeholder value, the Validator SHALL reject the submission and leave `localStorage` unchanged.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

---

### Property 2: Valid transaction is persisted with all required fields

*For any* valid triple `(itemName, amount, category)`, submitting the form SHALL result in a new Transaction object stored in `localStorage` under `ebv_transactions` that contains: a non-empty `id` string, `itemName` equal to the trimmed input, `amount` equal to the numeric input, `category` equal to the selected category, and a valid ISO 8601 `timestamp`.

**Validates: Requirements 1.7, 9.2**

---

### Property 3: Rupiah formatting invariant

*For any* non-negative integer `n`, `formatRupiah(n)` SHALL return a string that starts with `"Rp"`, uses a dot as the thousands separator, contains no decimal point, and whose numeric value (removing `"Rp"` and dots) equals `n`.

**Validates: Requirements 4.1**

---

### Property 4: Total equals sum of current transactions

*For any* sequence of add and delete operations, the value displayed in Total_Card SHALL always equal the arithmetic sum of all `amount` fields across all currently stored transactions.

**Validates: Requirements 4.3, 3.3**

---

### Property 5: Budget warning fires exactly when total exceeds limit

*For any* pair `(totalExpenditure, spendingLimit)` where `spendingLimit > 0`, the Total_Card SHALL display the red-background warning state if and only if `totalExpenditure > spendingLimit`. When `totalExpenditure <= spendingLimit`, the Total_Card SHALL display in normal state without any warning indicator.

**Validates: Requirements 4.5, 6.5, 6.6**

---

### Property 6: Pie chart percentages are mathematically correct

*For any* non-empty list of transactions, the Chart.js dataset values passed to the pie chart SHALL satisfy: each category's value equals `(sum of amounts for that category / sum of all amounts) × 100` rounded to one decimal place, and the values for all three categories sum to approximately 100 (within floating-point rounding of ±0.1).

**Validates: Requirements 5.1**

---

### Property 7: Sorting produces a correct ordered copy without mutating storage

*For any* list of transactions and any sort mode (`"newest"`, `"highest"`, `"lowest"`, `"category"`), the result of `sortTransactions(transactions, sortMode)` SHALL be a new array (not the same reference) with the same elements reordered according to the sort comparator, and the original `localStorage` content SHALL remain byte-for-byte identical before and after the sort operation.

**Validates: Requirements 7.3, 7.4, 7.5, 7.6, 7.7, 7.8**

---

### Property 8: Theme toggle is an involution (round-trip)

*For any* current theme state, calling `toggleTheme()` twice SHALL return the application to the original theme, and after each toggle the string stored in `localStorage` under `"ebv_theme"` SHALL equal the currently active theme (`"light"` or `"dark"`).

**Validates: Requirements 8.2, 8.3**

---

### Property 9: Spending limit persistence round-trip

*For any* valid positive integer `n` saved as the spending limit, reloading the application (re-calling `loadData()`) SHALL restore `spendingLimit === n` and display `n` formatted as Rupiah in the Spending_Limit_Card input field.

**Validates: Requirements 6.2, 6.4, 9.1**

---

### Property 10: Deletion removes item from storage and updates all derived views

*For any* list of transactions containing at least one transaction with a given `id`, deleting that transaction SHALL result in: (a) the id not appearing in `localStorage` under `ebv_transactions`, (b) the transaction not appearing in the rendered Transaction_List, (c) Total_Card reflecting the new sum, and (d) Pie_Chart percentages recalculated without that transaction's amount.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

---

### Property 11: Whitespace-only item names are always invalid

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), submitting it as the Item Name SHALL be rejected by the Validator, no transaction SHALL be added, and the error message `"Item Name wajib diisi."` SHALL be displayed.

**Validates: Requirements 1.4**

---

## Error Handling

### 1. LocalStorage Access Failures

All `localStorage` reads are wrapped in `try/catch`. If parsing fails or the API throws (e.g., in private browsing with storage disabled):
- `transactions` defaults to `[]`
- `spendingLimit` defaults to `null`
- `currentTheme` defaults to `"light"`
- No error is shown to the user; the app simply starts fresh
- Transaction_List displays `"Belum ada transaksi."`

### 2. Form Validation Errors

Inline error messages are displayed directly below each offending field using a `<span class="error-message">` element associated with the input via `aria-describedby`. All errors are cleared on the next submit attempt (not on input focus change, to avoid distracting noise).

### 3. Chart.js Unavailable

If the Chart.js CDN fails to load, the `<canvas>` element will not render. The placeholder message `"Belum ada data transaksi."` is shown by default and will remain visible. This is an acceptable graceful degradation — no JavaScript error should propagate to the console from the render function. The `renderPieChart` function guards with `if (typeof Chart === 'undefined') return;`.

### 4. Duplicate IDs

ID generation uses `crypto.randomUUID()` when available, falling back to `Date.now() + '-' + Math.random().toString(36).slice(2)`. The chance of collision is negligible for the expected data volume (<10,000 transactions). No deduplication check is performed.

### 5. Amount Boundary Edge Cases

- `amount = 0` → rejected by Validator
- `amount = 1` → minimum valid value
- `amount = 999,999,999` → maximum valid value
- `amount = 1,000,000,000` → rejected by Validator
- Non-integer string (e.g. `"1.5"`, `"abc"`) → rejected

---

## Testing Strategy

### Overview

This feature is a browser-based UI app with pure JavaScript logic. The core logic functions (`validateTransaction`, `validateSpendingLimit`, `formatRupiah`, `sortTransactions`, pie chart percentage calculation, total calculation) are pure or near-pure and are excellent candidates for property-based testing. UI rendering and CSS behavior use smoke tests and example-based tests.

### Property-Based Testing

**Library:** [fast-check](https://github.com/dubzzz/fast-check) (JavaScript, runs in Node.js or browser without a build step via CDN/npm).

**Configuration:** Minimum 100 iterations per property test (`numRuns: 100` or higher).

Each property test references its design property with a comment tag in the format:
```
// Feature: expense-budget-visualizer, Property N: <property_text>
```

#### Property Tests

**Property 1 — Validation rejects incomplete submissions**
```js
// Feature: expense-budget-visualizer, Property 1: Validation rejects any incomplete submission
fc.assert(fc.property(
  fc.oneof(fc.constant(''), fc.string().filter(s => s.trim() === '')), // invalid itemName
  fc.integer({ min: 1, max: 999999999 }),
  fc.constantFrom('Food', 'Transport', 'Fun'),
  (itemName, amount, category) => {
    const result = validateTransaction(itemName, String(amount), category);
    return result.valid === false && result.errors.itemName !== undefined;
  }
), { numRuns: 200 });
```

**Property 3 — Rupiah formatting invariant**
```js
// Feature: expense-budget-visualizer, Property 3: Rupiah formatting invariant
fc.assert(fc.property(
  fc.integer({ min: 0, max: 999999999 }),
  (n) => {
    const formatted = formatRupiah(n);
    const numericPart = formatted.replace('Rp', '').replace(/\./g, '');
    return formatted.startsWith('Rp') &&
           !formatted.includes(',') &&
           parseInt(numericPart, 10) === n;
  }
), { numRuns: 500 });
```

**Property 6 — Pie chart percentages are mathematically correct**
```js
// Feature: expense-budget-visualizer, Property 6: Pie chart percentages are mathematically correct
fc.assert(fc.property(
  fc.array(transactionArbitrary(), { minLength: 1, maxLength: 50 }),
  (txns) => {
    const data = calculatePieChartData(txns);
    const total = txns.reduce((s, t) => s + t.amount, 0);
    const sum = data.values.reduce((s, v) => s + v, 0);
    return Math.abs(sum - 100) < 0.2; // within floating-point rounding tolerance
  }
), { numRuns: 200 });
```

**Property 7 — Sorting produces correct ordered copy without mutating storage**
```js
// Feature: expense-budget-visualizer, Property 7: Sorting produces a correct ordered copy
fc.assert(fc.property(
  fc.array(transactionArbitrary(), { minLength: 2, maxLength: 30 }),
  fc.constantFrom('newest', 'highest', 'lowest', 'category'),
  (txns, sortMode) => {
    const original = JSON.stringify(txns);
    const sorted = sortTransactions(txns, sortMode);
    return JSON.stringify(txns) === original &&  // original not mutated
           sorted.length === txns.length &&       // same count
           sorted !== txns;                       // different reference
  }
), { numRuns: 300 });
```

**Property 8 — Theme toggle is an involution**
```js
// Feature: expense-budget-visualizer, Property 8: Theme toggle is an involution
fc.assert(fc.property(
  fc.constantFrom('light', 'dark'),
  (startTheme) => {
    applyTheme(startTheme);
    const afterOne = toggleTheme();
    const afterTwo = toggleTheme();
    return afterTwo === startTheme;
  }
), { numRuns: 100 });
```

### Unit / Example-Based Tests

These complement the properties by covering specific expected behaviors and edge cases:

| Test | Covers |
|------|--------|
| Empty storage → Transaction_List shows "Belum ada transaksi." | Req 2.4 |
| Invalid JSON in localStorage → app uses fallback defaults | Req 2.5, 9.7 |
| Add one transaction → appears in list, total updated | Req 1.7, 4.3 |
| Delete last transaction → empty state shown in list and chart | Req 3.5 |
| Spending limit cleared (empty input saved) → limit key removed, format resets | Req 6.7 |
| Sort default on load → "Transaksi Terbaru" selected | Req 7.2 |
| Theme default (no storage key) → Light Mode applied | Req 8.5 |
| Category field at placeholder on submit → error shown | Req 1.6 |
| No transactions → Total_Card shows "Rp0" | Req 4.2 |
| Pie chart hidden when no transactions | Req 5.3 |

### Smoke / Accessibility Tests

| Check | Covers |
|-------|--------|
| Form fields have matching `for`/`id` label pairs | Req 1.2, 10.5 |
| Transaction list container has `overflow-y: auto` or `scroll` | Req 2.3 |
| Chart.js color constants are unique per category | Req 5.4 |
| localStorage uses exactly the three defined key names | Req 9.4 |
| `<header>`, `<main>`, `<form>`, `<ul>/<li>`, `<button>` present in DOM | Req 10.3 |
| CSS rules for `:hover` and `:focus` exist on interactive elements | Req 10.6 |
| DOM order of components matches defined sequence | Req 11.1 |
| Sort dropdown has exactly four options | Req 7.1 |
| Theme toggle button exists in header | Req 8.1 |

### Manual / Visual Tests

| Check | Covers |
|-------|--------|
| No horizontal scroll at 1024px, 768px, 375px viewport widths | Req 10.1 |
| Single-column layout at <768px | Req 10.2 |
| WCAG AA contrast ratio check (Light Mode and Dark Mode) | Req 10.4 |
| Dark Mode text is visually readable | Req 8.6 |
| CSS theme transition completes within 300ms | Req 8.2 |
| Theme applied to `<body>` before visible render (no FOUC) | Req 8.4 |
