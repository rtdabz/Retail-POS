# Register accounts and permissions

## Start

Use Node 24. The local server uses the built-in SQLite module, which may print an experimental warning. For development run `npm run dev`. To serve the built application, stop the development server, run `npm run build` and then `npm start`. Open [the register](http://localhost:5173/#/login). Static hosting alone cannot run the API.

The regular login page accepts existing accounts only. Only the Owner can create employee accounts.

On a machine with an existing seeded preview database, set `POS_TEST_STORE=1` in the project’s untracked `.env.local` to use it for desktop and web launches. Look for “Test store” on sign-in. Remove that setting and restart before using a live register. An explicit `POS_DATA_DIR` overrides the local preference. The dedicated `npm run desktop:test` command always selects the separate preview store.

For a new store, keep the register server running and run `npm run setup:owner` in a second terminal in the project directory on the register computer. Use the same POS_DATA_DIR and PORT if customized. Open the private link in the original browser profile within 30 minutes. Generating a new link invalidates the previous one. After the first Owner is created, setup is disabled. Restrict terminal and database access to trusted administrators. Choose a unique password of at least 12 characters and a separate six-digit approval PIN. Keep them private. There is no default login or unattended Owner password reset.

If existing browser records are found, choose between moving those records and starting empty. Moving imports existing transactions, products, customers, purchase history and settings including any demo records. It archives the original data in SQLite and removes the migrated browser store after the server confirms success. Starting empty leaves old records in the browser. This import is available during first setup only. Historical receipts without cashier IDs remain visible to the Owner only. Recreate staff logins individually under Settings → Staff & permissions → Add staff. Give each cashier their assigned email and password privately. Cashiers sign in directly and can change their own password using the key icon.

## Archiving and restoring records

As Owner, open Products, Customers, Suppliers or Staff & permissions. Choose **Archive** on the row, check the details and confirm. Select **Archived** in that same list to search by name, SKU, barcode or contact details. Choose **Restore** and confirm to bring a record back. Archive and restore events appear in the activity log.

- **Deactivate** keeps a product or cashier in the regular list. **Archive** removes a record from everyday selection. Receipt, purchase and movement history stays available.
- Products keep their stock and prior activation status. Inventory shows a separate summary for archived stock. Refunding a past sale can return stock to an archived product. Restore it before adjusting or selling it. Archived SKUs and barcodes remain reserved.
- Finish outstanding deliveries before archiving a supplier or a product with packs still due. Existing supplier links remain attached. Settle unpaid customer credit first.
- Close a cashier's open shift before archiving. Archiving ends their sessions. Restoring leaves the account inactive until the Owner chooses **Activate**.
- The Owner and the default walk-in account are protected. Cashiers cannot archive or restore records.

## Daily operations

See [role and branch access](rbac.md) before changing existing accounts.

- In **Stock Lookup**, press **F2** to select the search field. Scan a barcode or type a product name or SKU. Press **Enter** to select the text for the next scan or **Esc** to clear the search and filters. An exact barcode or SKU followed by Enter clears conflicting filters.
- **Price check** shows an item subtotal before discounts and tax. Choose retail or wholesale and enter a quantity to check availability. Switching units resets the quantity to one. No stock is reserved and the current sale stays unchanged.

- The Owner can sell directly through Point of Sale. No second account is required.
- Add products under Inventory → Products, manage suppliers under Purchases → Suppliers and create staff accounts under Settings → Staff & permissions. Use the profile menu for the assistant.
- Cashiers have Point of Sale, Sales History, Stock Lookup and Customers. Each cashier sees their own receipts. They can register customers but cannot set credit limits. Set a positive credit limit in a customer's profile to enable credit sales.
- The Owner enters their PIN for Cashier and Branch Manager discounts, credit sales, refunds and credit settlement. Do not share the PIN. Five failed attempts temporarily block that verification for five minutes.
- Open a cash shift from the wallet control before taking cash. One operator at a time can hold a drawer. Count the drawer and close the shift at handover. The Owner can close an unattended shift in Reports → Cash closing & activity.
- Shift cash includes cash sales less cash refunds while open. Card, transfers and credit settlements are excluded. Record credit settlement only after independently verifying payment. Cash outside shifts is listed separately. Daily sales reporting uses the original sale date for paid receipts and excludes refunded sales.
- On desktop, **Sign out and close** ends the session, closes Retail POS and stops its local server. Finish active and held orders first. Use **Lock register** to switch operators while keeping the app open and preserving drafts. In a browser, signing out returns to the login screen. Close the cash shift separately.
- The key button changes your password. The Owner can also rotate the approval PIN and reset staff passwords. Server restarts invalidate sessions. A tab's active and held orders are stored in session storage per operator, branch and register. Closing the tab may discard drafts.
- Use one browser profile for one signed-in operator at a time. This is a local computer deployment. It does not sync different computers. Concurrent writes use a version check. If a save conflicts, review the refreshed data before resubmitting. After a connection failure check sales history before repeating checkout.

## Backup and recovery

By default the server stores `store.sqlite` and snapshots in `%USERPROFILE%\.retail-pos`. Keep this directory outside the project. The first successful saved change each day creates a snapshot. Use Settings → Data & backup → Create backup now after daily closing. Store protected copies on another drive. Snapshots contain business data, credential hashes and any legacy archive. Protect the Windows account and file permissions. SQLite files are not encrypted by this app.

Stop the register server before recovery. Use a new, non-existing destination directory. In PowerShell, substitute your actual backup path and chosen destination.

```powershell
npm run recover -- "$HOME\.retail-pos\backup-2026-12-13.sqlite" "$HOME\.retail-pos-restored"
$env:POS_DATA_DIR = "$HOME\.retail-pos-restored"
npm start
```

Recovery checks SQLite integrity and the Owner record, then creates a separate database. It leaves the original untouched. Use the Owner password valid at the time of the snapshot. Verify receipt counts, totals and stock. Keep the same POS_DATA_DIR on future launches to use the restored store. Without it, the server opens the default directory.

## Verification

Run `npm test` for the isolated register and access tests and `npm run build` for TypeScript and production bundling. Test the actual receipt printer, scanner, display and cash drawer before going live.
