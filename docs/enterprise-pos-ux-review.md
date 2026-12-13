# Retail POS UI and UX review

13 December 2026 · Source review of the current working tree

The browser bridge was unavailable. Layout risks below are inferred from CSS. The scenarios are proposed acceptance tests, not completed browser tests.

## Implementation and verification

The findings below describe the original implementation. The register now keeps a working order and held orders in session storage per cashier, branch and register. These orders are local to the tab. New orders start with Walk-in, Retail and Cash. Payment entry is never restored. F2 focuses scanning, F4 opens payment, and Ctrl+K opens record search. Selecting a customer leaves the unit unchanged.

The dashboard uses paid transactions by original sale date in the local register timezone. Pending credit is displayed separately. Refunds are excluded. Product totals use line values before tax. Older receipts without a branch are matched by register ID. Business records now use a local SQLite service. See [Owner and Cashier setup](./owner-cashier.md).

Run `node --test tests/register.test.mjs` and `npm run build`. A separate simulated DOM walkthrough covered customer selection, hold and resume, undo, navigation recovery, payment review, completion, reset and role-filtered search. The physical viewport, keyboard scanner, touch and print scenarios still require device verification.

## High priority

### 1. Start each sale with deliberate defaults

In src/modules/PosModule.tsx (176–182, 608–613, 1044–1053, 1064–1071), successful checkout clears items and cash but retains the customer, payment method and selling mode. Selecting a registered account switches to wholesale. Returning to walk-in leaves wholesale selected. Clear also retains cash. The next scan can add a sack instead of a kilogram or leave a previous account selected for credit.

Use one reset routine for a new sale. Default to Walk-in, Retail and Cash with blank tender unless store policy explicitly sets different defaults. Keep the completed receipt independent of the new draft. Label the unit next to the scan field and make a change of unit explicit. Distinguish Clear items from Start new sale.

**Verify** Complete a farm account sale on credit in a test fixture. Start a walk-in sale and scan the same SKU. Verify customer, unit, price and payment. Check that cash from a cleared cart cannot satisfy a later order.

### 2. Keep the basket and payment reachable

In src/components/layout/AppShell.tsx (26–73) and src/modules/PosModule.tsx (643, 1035–1085, 1187–1289), the workspace clips overflow. Below the xl breakpoint the cart stacks under the catalog and is capped at 420 px. At 1024 × 768 it gets about 353 px. Its heading, customer and payment controls consume fixed space. Only the items area can scroll. Cash presets, VAT, change and errors add height.

Keep a two-pane layout where space permits, with a collapsible navigation rail and an order pane wide enough for currency. At narrow widths show a persistent View order button with count and total. Open a full-height order view with a scrollable body and a pinned payment action. Reuse the same cart state in both layouts.

**Verify** At 1024 × 768, 1280 × 720 and 1366 × 768, try ten lines, a long name, VAT, insufficient tender and change due. Repeat at 125% zoom. The last line, validation message and primary action must remain reachable without overlap.

### 3. Preserve work during lookup

The cart lives in PosModule (182). App.tsx (97–103, 130–133) switches module components on navigation. Header.tsx (205–211, 233–239) opens whole modules for search results. Looking up a receipt mid-sale can discard the draft. Clear removes every line immediately.

Start with a leave guard for nonempty carts and an Undo action for Clear. Prefer an in-place lookup panel for common tasks. If interrupted sales are routine, add Hold and Resume scoped to the cashier and register. Recheck prices and stock on resume.

**Verify** Look up a receipt while selling mixed units, return and verify quantities and account. A different cashier must never inherit a draft.

### 4. Make dashboard labels trustworthy

src/services/posStore.ts (970–976, 1087–1109) combines baseline figures with all non-refunded transactions without a business-day filter. src/services/dashboardService.ts returns a predefined chart series. OverviewTab.tsx (40, 83, 110–113) presents daily progress and Payment Mix Today. This can make demo data appear operational.

Label the demo clearly. For live use, derive the chart, target and breakdown from numeric records with a shared branch and business-day scope. Separate collections from unpaid credit. Show the active period and last successful refresh.

**Verify** Include yesterday, a refund, a pending credit sale and an empty day. Reconcile each displayed total to the corresponding filtered transactions.

## Medium priority

| Area | Finding | Recommended refinement |
| --- | --- | --- |
| Payment | PosModule.tsx 428, 514–537, 1214–1286 shows the total as a placeholder but treats blank cash as zero. Presets replace the amount, even when too small. | Show a blank or zero placeholder, Exact and rounded amounts at or above the total. Display Remaining or Change immediately. Explain credit eligibility beside the control. Label the first action Review sale and reserve Complete sale for confirmation. |
| Search | Header.tsx 98–121, 156, 205–248 matches customer names through transactions. Receipt results include names and amounts even for Warehouse, which lacks Sales History access in authService.ts 41–49. | Filter results by permission before rendering. Open the selected record by ID. Search customer records directly when permitted. Keep barcode entry visually dominant at the register. |
| Touch and keyboard | PosModule.tsx 160, 986–1003, 1150–1176 uses 24–28 px controls. Payment selection at 1191–1209 relies on color. | Offer 40–44 px frequent touch targets, a visible selected indicator and radio semantics. Restore scan focus after adding an item without interrupting quantity edits. Verify keyboard-only operation. |

## Visual direction

Keep the forest-green identity, neutral workspace, tabular amounts and grid/list choice. Use green for the primary action and selected controls. Reserve amber and red for exceptions with text labels. Use 14–16 px for operational text, 12 px for supporting details and 24–28 px for the amount due. Centralize these choices in src/index.css and shared controls.

Organize the register around three tasks. Place scan and selling unit together at the top. Give products and editable order lines most of the available height. Keep the amount and next action in a stable position. Move secondary help into the header during checkout. On the manager overview, place actionable stock exceptions alongside daily sales and let each count open its filtered list.

Test the first three checkout changes together before rolling shared styles across inventory and reporting. Track time to first scan, corrections per sale and lost drafts in a short cashier walkthrough.
