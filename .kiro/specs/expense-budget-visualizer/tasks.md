# Implementation Plan: Expense & Budget Visualizer

## Overview

Build a fully client-side, single-page expense tracking app using HTML5, CSS3, and Vanilla JavaScript (ES6) with Chart.js for pie chart visualization. All persistent state lives in `localStorage`. Implementation follows a unidirectional data-flow pattern: user action → validation → storage → render.

The three output files are: `index.html`, `css/style.css`, and `js/script.js`.

## Tasks

- [x] 1. Set up project structure, HTML skeleton, and base CSS
  - Create `index.html` with semantic elements: `<header>`, `<main>`, `<form>`, `<ul>`, `<button>`
  - Add Chart.js CDN `<script>` tag in `index.html`
  - Create `css/style.css` with CSS custom properties (variables) for Light Mode color palette
  - Create `js/script.js` with module-level state variables: `transactions`, `spendingLimit`, `currentSort`, `currentTheme`, `pieChartInstance`
  - Structure the DOM in the correct vertical order: Header → Theme_Toggle → Total_Card → Spending_Limit_Card → Transaction_Form → Sort_Dropdown → Transaction_List → Pie_Chart
  - _Requirements: 10.3, 11.1, 12.5_

- [x] 2. Implement the Storage Layer
  - [x] 2.1 Implement `loadData()`, `saveTransactions()`, `saveSpendingLimit()`, and `saveTheme()`
    - Wrap all `localStorage` reads in `try/catch`; fall back to `[]`, `null`, `"light"` on error
    - Use the three fixed keys: `"ebv_transactions"`, `"ebv_spending_limit"`, `"ebv_theme"`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [ ]* 2.2 Write unit tests for the Storage Layer
    - Test: invalid JSON in `localStorage` → `loadData()` returns safe defaults
    - Test: `saveTransactions([])` then `loadData()` → `transactions` is `[]`
    - Test: `saveSpendingLimit(null)` → key `"ebv_spending_limit"` is removed
    - _Requirements: 9.4, 9.7_

- [x] 3. Implement the Formatter and ID Generator
  - [x] 3.1 Implement `formatRupiah(amount)` and `generateId()`
    - `formatRupiah`: return `"Rp"` + integer with dot thousands separators, no decimal point
    - `generateId`: use `crypto.randomUUID()` with `Date.now()`-based fallback
    - _Requirements: 4.1, 1.7_

  - [~] 3.2 Write property test for `formatRupiah` (Property 3)
    - **Property 3: Rupiah formatting invariant**
    - **Validates: Requirements 4.1**
    - Use fast-check: for any integer `n` in `[0, 999_999_999]`, assert result starts with `"Rp"`, uses dot separators, no comma, and numeric value equals `n`

- [ ] 4. Implement the Validator Module
  - [-] 4.1 Implement `validateTransaction(itemName, amountStr, category)`
    - Return `{ valid, errors }` — collect all field errors before returning
    - Rules: trimmed itemName non-empty; amount positive integer 1–999,999,999; category in `["Food","Transport","Fun"]`
    - _Requirements: 1.3, 1.4, 1.5, 1.6_

  - [ ]* 4.2 Write property test for `validateTransaction` — incomplete submissions (Property 1)
    - **Property 1: Validation rejects any incomplete submission**
    - **Validates: Requirements 1.3, 1.4, 1.5, 1.6**
    - Use fast-check: generate whitespace-only or empty itemName strings; assert `valid === false` and `errors.itemName` is defined

  - [ ]* 4.3 Write property test for `validateTransaction` — whitespace-only names (Property 11)
    - **Property 11: Whitespace-only item names are always invalid**
    - **Validates: Requirements 1.4**
    - Use fast-check: generate strings with only spaces/tabs/newlines; assert rejection with error `"Item Name wajib diisi."`

  - [-] 4.4 Implement `validateSpendingLimit(limitStr)`
    - Empty string → `{ valid: true, cleared: true }`
    - Non-numeric / zero / negative → `{ valid: false, error: "..." }`
    - Valid positive integer → `{ valid: true, cleared: false, value: n }`
    - _Requirements: 6.2, 6.3, 6.7_

  - [ ]* 4.5 Write unit tests for `validateSpendingLimit`
    - Test empty string, zero, negative value, non-numeric string, and valid positive integer cases
    - _Requirements: 6.2, 6.3_

- [ ] 5. Implement the Sort Module
  - [-] 5.1 Implement `sortTransactions(transactions, sortMode)`
    - Return a new sorted array; do not mutate the original
    - Sort modes: `"newest"` (desc timestamp), `"highest"` (desc amount, tie: desc timestamp), `"lowest"` (asc amount, tie: desc timestamp), `"category"` (asc alpha, tie: desc timestamp)
    - _Requirements: 7.3, 7.4, 7.5, 7.6, 7.7, 7.8_

  - [ ]* 5.2 Write property test for `sortTransactions` (Property 7)
    - **Property 7: Sorting produces a correct ordered copy without mutating storage**
    - **Validates: Requirements 7.3, 7.4, 7.5, 7.6, 7.7, 7.8**
    - Use fast-check: for any array of transactions and any sort mode, assert original is not mutated (`JSON.stringify` unchanged), result length equals input length, and result is a different reference

- [ ] 6. Implement the Render Layer
  - [~] 6.1 Implement `renderTransactionList(transactions, sortMode)`
    - Call `sortTransactions` to get display order; render `<li>` items with item name, amount in Rupiah format, category, and delete button (use `data-id` attribute for event delegation)
    - Show `"Belum ada transaksi."` when list is empty
    - _Requirements: 2.1, 2.2, 2.4, 3.2_

  - [~] 6.2 Implement `renderTotalCard(transactions, spendingLimit)`
    - Compute total as sum of all `amount` fields; display as `formatRupiah(total)`
    - When `spendingLimit` is set, display `"Rp[total] / Rp[limit]"` format
    - Apply red-background warning class + icon + message when `total > spendingLimit`
    - Remove warning when `total <= spendingLimit`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 6.5, 6.6_

  - [ ]* 6.3 Write property test for Total_Card sum invariant (Property 4)
    - **Property 4: Total equals sum of current transactions**
    - **Validates: Requirements 4.3, 3.3**
    - Use fast-check: for any array of transactions, assert computed total equals `transactions.reduce((s, t) => s + t.amount, 0)`

  - [ ]* 6.4 Write property test for budget warning logic (Property 5)
    - **Property 5: Budget warning fires exactly when total exceeds limit**
    - **Validates: Requirements 4.5, 6.5, 6.6**
    - Use fast-check: for any `(totalExpenditure, spendingLimit)` pair, assert warning state appears iff `total > spendingLimit`

  - [~] 6.5 Implement `renderPieChart(transactions)`
    - Calculate per-category percentage: `(categorySum / totalSum) * 100` rounded to one decimal
    - Create Chart.js instance on first call; call `chart.update()` on subsequent calls
    - Guard with `if (typeof Chart === 'undefined') return;`
    - Hide canvas and show `"Belum ada data transaksi."` placeholder when no transactions
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ]* 6.6 Write property test for pie chart percentage calculation (Property 6)
    - **Property 6: Pie chart percentages are mathematically correct**
    - **Validates: Requirements 5.1**
    - Use fast-check: for any non-empty transaction array, assert category values sum to approximately 100 (within ±0.2)

  - [~] 6.7 Implement `renderSpendingLimitCard(spendingLimit)`
    - Restore the spending limit input field value from state on load
    - _Requirements: 6.4_

  - [~] 6.8 Implement `renderAll()`
    - Call all four sub-renderers: `renderTransactionList`, `renderTotalCard`, `renderPieChart`, `renderSpendingLimitCard`
    - _Requirements: 4.3, 5.2_

- [~] 7. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement the Theme Module
  - [~] 8.1 Implement `applyTheme(theme)` and `toggleTheme()`
    - `applyTheme`: set/remove `class="dark"` on `<body>` and call `saveTheme(theme)`
    - `toggleTheme`: flip between `"light"` and `"dark"`, return the new theme
    - Read from `localStorage` before first render to prevent FOUC
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

  - [ ]* 8.2 Write property test for theme toggle involution (Property 8)
    - **Property 8: Theme toggle is an involution (round-trip)**
    - **Validates: Requirements 8.2, 8.3**
    - Use fast-check: for any start theme, assert `toggleTheme()` twice returns to original theme and `localStorage` reflects current theme after each toggle

- [ ] 9. Implement the Event Handler Layer and App Initialization
  - [~] 9.1 Implement `initEventListeners()`
    - Wire `transactionForm` submit → validate → build Transaction object → `saveTransactions` → `renderAll` → reset form
    - Wire delete button clicks via event delegation on `#transaction-list` → remove by id → `saveTransactions` → `renderAll`
    - Wire `spendingLimitForm` submit → `validateSpendingLimit` → `saveSpendingLimit` → `renderAll`
    - Wire `sortDropdown` change → update `currentSort` → `renderAll`
    - Wire `themeToggle` click → `toggleTheme`
    - _Requirements: 1.7, 1.8, 3.1, 6.2, 7.3, 8.2_

  - [~] 9.2 Implement app startup in `DOMContentLoaded` handler
    - Call `loadData()` → populate module-level state → `applyTheme` → `renderAll` → `initEventListeners`
    - Ensure theme is applied before visible render (FOUC prevention)
    - _Requirements: 2.1, 9.1, 8.4_

  - [ ]* 9.3 Write property test for transaction persistence round-trip (Property 2)
    - **Property 2: Valid transaction is persisted with all required fields**
    - **Validates: Requirements 1.7, 9.2**
    - Use fast-check: for any valid `(itemName, amount, category)` triple, assert that after save the stored transaction has non-empty `id`, trimmed `itemName`, correct `amount`, correct `category`, and a valid ISO 8601 `timestamp`

  - [ ]* 9.4 Write property test for spending limit persistence round-trip (Property 9)
    - **Property 9: Spending limit persistence round-trip**
    - **Validates: Requirements 6.2, 6.4, 9.1**
    - Use fast-check: for any valid positive integer `n`, assert `saveSpendingLimit(n)` then `loadData()` restores `spendingLimit === n`

  - [ ]* 9.5 Write property test for deletion (Property 10)
    - **Property 10: Deletion removes item from storage and updates all derived views**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
    - Use fast-check: for any non-empty transaction list, delete one transaction by id and assert: id absent in `localStorage`, absent in rendered list, total recalculated, pie chart recalculated

- [ ] 10. Implement responsive CSS layout and accessibility
  - [~] 10.1 Write CSS for responsive layout using Flexbox and media queries
    - Desktop (≥1024px) and tablet (≥768px): multi-column layout where applicable
    - Mobile (<768px): single-column vertical stack, no horizontal scroll
    - Vertical component order: Header → Theme_Toggle → Total_Card → Spending_Limit_Card → Transaction_Form → Sort_Dropdown → Transaction_List → Pie_Chart
    - Transaction_List with `overflow-y: auto` for scrollable list
    - _Requirements: 10.1, 10.2, 11.1_

  - [~] 10.2 Implement Dark Mode CSS and transitions
    - CSS custom properties switch via `body.dark` selector
    - Color `transition` ≤ 300ms on background, text, and card elements
    - Ensure WCAG AA contrast ratios (4.5:1 text, 3:1 large text) in both themes
    - _Requirements: 8.2, 8.6, 10.4_

  - [~] 10.3 Implement accessibility markup
    - Connect every `<input>` and `<select>` to its `<label>` via matching `for`/`id`
    - Add `aria-describedby` on inputs pointing to their inline error `<span>` elements
    - Apply `:hover` and `:focus` styles on all interactive elements (buttons, inputs, select, links)
    - _Requirements: 1.2, 10.5, 10.6_

- [~] 11. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 12. Integration and wiring verification
  - [~] 12.1 Verify end-to-end data flow: add → display → total update → pie chart update
    - Write integration tests covering: add one transaction → appears in list and total updates; delete last transaction → empty state shown; spending limit cleared → Total_Card reverts to normal format
    - _Requirements: 1.7, 3.5, 6.7_

  - [ ]* 12.2 Write integration tests for edge cases
    - Empty localStorage on load → Transaction_List shows "Belum ada transaksi.", Total_Card shows "Rp0", Pie_Chart shows placeholder
    - Sort default on load → "Transaksi Terbaru" selected in Sort_Dropdown
    - Theme default (no storage key) → Light Mode applied
    - _Requirements: 2.4, 4.2, 5.3, 7.2, 8.5_

- [~] 13. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Checkpoints at tasks 7, 11, and 13 ensure incremental validation
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) with `numRuns` ≥ 100; each test includes a comment tag in the format `// Feature: expense-budget-visualizer, Property N: <property_text>`
- Unit tests complement property tests by covering specific expected behaviors and edge cases
- No backend, build step, or bundler — all code runs directly in the browser; test files can use fast-check via CDN or npm
- The `renderPieChart` function must guard against Chart.js unavailability with `if (typeof Chart === 'undefined') return;`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["3.1", "4.1", "4.4", "5.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.2", "4.3", "4.5", "5.2"] },
    { "id": 3, "tasks": ["6.1", "6.2", "6.5", "6.7", "8.1"] },
    { "id": 4, "tasks": ["6.3", "6.4", "6.6", "6.8", "8.2"] },
    { "id": 5, "tasks": ["9.1", "9.2", "10.1", "10.2", "10.3"] },
    { "id": 6, "tasks": ["9.3", "9.4", "9.5"] },
    { "id": 7, "tasks": ["12.1"] },
    { "id": 8, "tasks": ["12.2"] }
  ]
}
```
