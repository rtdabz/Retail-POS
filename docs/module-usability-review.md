# Retail POS usability review

13 December 2026 · Current working tree · Owner and Cashier workflows

## Implementation status

All 13 [registered screens](../src/modules/moduleRegistry.ts) received changes. The original findings below describe the pre-change behavior and serve as regression scenarios.

- **Purchases and inventory** now preview deliveries and adjustments before posting. Enter the number of packs actually received for each order line. Zero leaves a line open. The server rejects stale counts, excessive deductions and over-receiving. Restart the register server and reload clients together when deploying this change.
- **Reports and sales history** separate paid and outstanding amounts. Report tables and charts follow the selected period. Current stock and today's goal appear separately. The selling value estimate uses wholesale prices.
- **Checkout and accounts** now offer shift opening during cash entry, zero initial credit, fresh customer and supplier forms, and confirmation before cashier deactivation.
- **Navigation and forms** now include SKU links from stock alerts, filter recovery, keyboard-accessible record buttons, grouped product editing, deactivation undo, settings validation across tabs and an unsaved-changes warning for module navigation.
- **Assistant** includes a conversation history dialog for small screens and Undo for the most recent clear while the assistant stays open.

### Verification

Run `npm test` and `npm run build`. The 13 automated tests include partial deliveries, stale counts, stock limits, period breakdowns and inactive SKUs. A separate simulated DOM walkthrough with sample data rendered all 13 screens. It checked adjustment entry, canceling a receipt of stock, fresh order fields, credit visibility, staff deactivation cancellation, cross-tab error focus, conversation history and undo, F4 payment, shift cancellation with tender preserved, and cashier stock lookup. The walkthrough used a mock service. Browser layout, zoom, accessibility technology and touch interaction still need hands-on verification.

## Original findings and acceptance checks

### High priority

### Purchases · Redesign receiving and clean up order entry

[Receive Stock](../src/modules/PurchasesModule.tsx#L224) immediately [posts every remaining pack](../src/services/storeEngine.ts#L587). A user checking a short delivery can accidentally close the whole order. [New orders](../src/modules/PurchasesModule.tsx#L44) also start with the first supplier and product, 25 packs, a cost of 22 and a fixed November 2026 date. Saving leaves those fields populated for the next order.

First, open a review showing the supplier, PO number, remaining packs and equivalent base units. Label the final action **Receive all 8 packs** when eight remain. Allow cancellation without a stock movement. If partial deliveries are supported, accept actual quantities per line and leave the balance open. That requires changes to the receiving service as well as the form. Until then, state clearly that only full receipt is available.

Start each new PO with deliberate supplier and product selection, blank quantity and cost, a date picker and a calculated total. For an empty store, link directly to adding the missing supplier or product.

**Check** Open a PO for ten packs with two already received. Cancel review and verify no changes. Confirm all eight once and verify stock increases by eight packs. Reopen creation and check that prior notes and prices are gone.

### Inventory · Redesign the adjustment dialog

[Adjust Stock](../src/modules/InventoryModule.tsx#L121) defaults to the first product when launched globally, adds ten wholesale packs and supplies a reason. The preview shows an unsigned conversion for all modes. In Set Exact Count, clearing the quantity can become zero through numeric conversion. The [engine](../src/services/storeEngine.ts#L469) also silently limits an excessive deduction to the available balance.

Require a product when opened globally. Keep the selected SKU for row actions. Start with blank quantity and reason. Show **Current 24 bottles → Deduct 1 case (12 bottles) → Remaining 12 bottles**. Reject blank entries and excessive deductions. Allow an explicit zero for a physical count with a clear warning. Validate the stock limit again in the engine. Keep cashier lookup read-only.

**Check** Try blank, zero, one case and a deduction larger than stock in each mode. Verify the resulting count and movement match the preview. Changing products should clear stale input.

### Customers · Refine credit setup

The [owner form](../src/modules/CustomersModule.tsx#L58) starts at ₱1,500. [After saving](../src/modules/CustomersModule.tsx#L101), the previous limit and account type remain selected. A positive limit makes the customer eligible for credit under the [sale rules](../server/api.mjs#L207).

Default to zero and explain **Credit is off until you set a limit**. Require an explicit owner choice to enable credit. Reset the whole form after creation. Preserve the cashier restriction.

**Check** Create a credit customer followed by a cash-only customer. Verify the second account starts with zero credit. Repeat as a cashier and verify no credit controls appear.

### Reports · Redesign the date scope and correct the valuation label

The [period control](../src/modules/ReportsModule.tsx#L53) drives the trend, period revenue and CSV. Payments, top products and SKU details use [today's overview](../src/services/posStore.ts#L15). Some cards label today explicitly, while others leave the period unclear. The [inventory value](../src/modules/ReportsModule.tsx#L58) uses the wholesale selling price and describes it as cost basis.

Use one selected period for sales, payments, product rankings and export. Put the daily goal and current inventory in a separate section with explicit time labels. Rename the estimate **Stock at wholesale selling prices** and remove the cost claim. Keep cash closing separate.

**Check** Use a product sold yesterday only. It should appear in seven-day rankings and the CSV, then disappear from today's sales rankings. Changing periods should leave current stock unchanged.

## Medium priority

| Module | Finding and recommended refinement | Acceptance check |
| --- | --- | --- |
| [Point of Sale](../src/modules/PosModule.tsx#L1321) | A sale can be recorded outside a shift. The [wallet label](../src/components/layout/RegisterTools.tsx#L30) disappears on smaller screens. Show **No open shift** beside Cash, explain the effect on closing totals and offer **Open shift** without losing the order. Preserve the existing outside-shift option. | Open a shift from a populated order and return with the same items and customer. Check F2 and F4 still work. |
| [Sales History](../src/modules/SalesHistoryModule.tsx#L72) | Filtered Gross Total includes pending credit. Label it **Sales including unpaid credit** and show paid and outstanding amounts separately. Make the receipt number a keyboard-accessible button. | With ₱100 paid, ₱40 pending and ₱20 refunded, show ₱140 in sales, ₱100 paid and ₱40 outstanding. Open a receipt with Enter. |
| [Dashboard](../src/services/posStore.ts#L21) | Stock alerts include inactive products while [header notifications](../src/App.tsx#L72) filter them out. Use one active-product rule for actionable alerts. Pass the selected SKU into inventory when a user follows an alert. | Deactivate a sold-out SKU and verify it leaves both alert lists. Open a different alert and verify its product is selected. |
| [Add and edit product](../src/modules/ProductForm.tsx#L271) | A long form links base unit, pack capacity, two prices and opening stock. Keep presets and first-error focus. Group identity, packaging, pricing and stock. Show a live example of how a pack changes stock and the equivalent price per base unit. | Enter a 12-bottle case at ₱240. Verify the preview reads ₱20 per bottle and opening stock clearly names its unit. |
| [Settings](../src/modules/SettingsModule.tsx#L115) | Save validates all sections while only one is visible. The error at the bottom can refer to a hidden field. Switch to the failing section, focus the field and indicate unsaved changes before leaving. | Leave an invalid invoice field, switch to Alerts and save. Verify the invoice field is revealed and other edits survive. |
| [Staff and permissions](../src/modules/UsersModule.tsx#L214) | Deactivate immediately changes access. Add a confirmation naming the cashier and assigned terminal. Keep the existing protected Owner state. | Cancel deactivation and verify the account stays active. Confirm once and verify the updated badge. |

## Lower priority

| Module | Finding and recommended refinement | Acceptance check |
| --- | --- | --- |
| [Products](../src/modules/ProductsModule.tsx#L132) | The same message covers an empty catalog and an unsuccessful filter. Offer **Add first product** or **Clear filters** as appropriate. Explain that deactivation removes an item from checkout and offer Undo. | Clear a combined category, status and text filter in one action and return to page one. |
| [Suppliers](../src/modules/SuppliersModule.tsx#L74) | A blank address becomes “Regional Depot”. Specialty and lead time carry into the next entry. Leave unknown details empty, reset the form and make the supplier name a button. | Create two suppliers with different lead times. Verify the second has no inherited values or invented address. Open its profile by keyboard. |
| [AI Assistant](../src/modules/AiAssistantModule.tsx#L287) | The conversation list disappears below the large breakpoint, while New and Clear remain. Add a History drawer and offer Undo after clearing. | Start a second thread on a narrow screen, reopen the first and recover a cleared conversation. |

## Shared improvements and verification

Use a shared empty state for Customers, Suppliers, Staff and both Inventory tabs. Distinguish an empty store from zero search results. Offer a relevant action only when the role permits it. Apply the same native button pattern to customer names, supplier names, PO numbers and receipt numbers so keyboard users can reach details without relying on row clicks.

Test the owner and cashier flows at 1024 × 768 and 1366 × 768, then at 125% zoom and a narrow phone width. Use long product names, mixed pack sizes, an empty catalog and a failed save. Check that totals, errors and primary actions remain reachable, focus returns after closing a dialog, and retrying a failed save creates only one record.
