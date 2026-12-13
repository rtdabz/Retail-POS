# Register access review and rollout

## Audit

Electron starts a loopback register in the main process. The sandboxed preload exposes a desktop flag only. There are no application IPC handlers. The React client sends JSON to the same register API used by Vite. Keep SQLite and authorization in this trusted service.

| Priority | Files | Finding and implementation |
| --- | --- | --- |
| 1 | `electron/main.mjs`, `electron/preload.cjs`, `server/register-server.mjs`, `server/api.mjs` | Keep the existing transport. Check action, session, branch membership, account status and resource ownership before returning data or accepting writes. |
| 1 | `server/branches.mjs`, `src/services/storeEngine.ts` | A Cashier could be designated as manager without receiving permissions. Validate contacts independently of access. Guard open shifts and invalidate sessions on account changes. |
| 2 | `src/types/pos.ts`, `src/services/authService.ts`, `src/services/workspace.ts`, sidebar, user and branch forms | Select one primary role and multiple assignments. Surface legacy conflicts for Owner review. |
| 2 | Inventory, reports, closing, sales history and checkout screens | Show local management tools and retain Owner PIN prompts. |
| 3 | `tests/access.test.mjs` | Exercise trusted requests with temporary SQLite databases, role transitions, stale sessions, branch isolation, transfers and legacy conflicts. |

The configured preview had four accounts and two branches. One active Cashier was also the recorded contact for Gusa. Sign-in history alone cannot establish management duties. Review each deployment separately.

## Permission boundaries

- **Owner** is the protected setup account. It manages all locations, accounts, shared catalog, pricing, settings, backups, consolidated inventory and unassigned history.
- **Branch Manager** includes POS, branch receipts, reporting, stock adjustments and transfers between assigned active locations. Managers can pause or resume an assigned Cashier at the current branch. Only the Owner changes credentials for other users, primary roles, global account status or membership.
- **Cashier** has POS, own receipts, customer registration without credit grants, own shifts and read-only stock lookup. Both employee roles require Owner approval for discounts, credit sales, reversals and credit settlement.

## Storage and rollout

SQLite stays at version 2. There are no role tables or DDL changes. One role lives in `store.body.users[].role`. Membership lives in `branches.employeeIds`. Optional `pausedBranchIds` on each user restricts those memberships. Missing means no pauses. The legacy `managerId` identifies a contact only. No startup task rewrites users, credentials, inventory or transactions.

1. Close shifts and take an Owner backup. Verify recovery in a separate data directory. Record branch membership, account status, sales counts, balances and outstanding transfers before deployment.
2. Deploy the main process and renderer together. In Staff & permissions, inspect every flagged Cashier. Confirm responsibilities for **all** assigned branches. The role applies equally across them. If responsibilities differ, leave access unchanged pending review.
3. Choose **Edit access**. For confirmed managers select **Branch Manager** and retain their assignments. For a confirmed Cashier, saving the Cashier role returns the legacy contact to the Owner. Removing an assigned contact or deactivating one also returns that contact to the Owner. Review paused branches separately. Promotion preserves pauses. An Owner can resume a paused manager at that location.
4. Have affected staff sign in again. Check allowed locations, roles, POS and reports. Compare the recorded balances, receipts and assignments. Run `npm test` and `npm run build` before release.
5. Prefer reverting reviewed access through the Owner UI. Older builds ignore pauses and do not understand Branch Manager. Before downgrading, stop register use and reconcile memberships, paused accounts and roles with the Owner. Test recovery on a copy. Restoring an old snapshot would discard later sales, so reconcile newer transactions before any restore.
