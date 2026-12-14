# Windows desktop installer

Sign in as Owner in the register browser and open **Settings → Desktop installer → Download installer (.exe)**. Run the wizard under the Windows account that will operate the register. Close the browser register before launching Retail POS from the Start menu.

The desktop app uses the live SQLite store in `%USERPROFILE%\.retail-pos` by default. A custom `POS_DATA_DIR` must be available to both processes to reuse the same store. On an empty register, choose **Set up a new business** only for a new independent business. Restart the app if the setup link expires after 30 minutes. Test-store settings from the source checkout are excluded from the package.

The installer contains no store database. Browser-only data such as held order drafts stays in that browser. Finish pending sales and make a backup before switching.

## Connect a cashier computer

1. Choose one host for the business. Keep that register running and awake. Sign in as Owner and confirm the correct store, products and branches are visible. A code generated in the test store connects to test data.
2. Create a cashier account and assign it to the intended branch. Under **Settings → Devices**, enable connections. Sharing is off by default. Once enabled, the host starts its device listener again after restart.
3. Enter the device name and branch. For the same Wi-Fi, use the host computer’s stable LAN IPv4 address. For another location, use the host’s VPN address or a hostname reachable through the private network. Allow TCP 5443 from trusted cashier devices only. Leave ports 5173 and 5174 local. A code alone cannot establish network routing.
4. Generate a private one-use code. Within ten minutes, install Retail POS on an unconfigured Windows account, choose **Connect to existing business**, paste the entire code and sign in with the branch cashier account. Each additional register needs its own code. An existing independent business cannot be replaced through pairing.
5. Use **Refresh** to see when the device last contacted the host. **Pause connections** blocks all device requests until resumed. **Revoke** removes one invitation or device. The next request from a revoked device is denied and prompts for a new code. To change branches, revoke and pair again.

Only cashier accounts can use paired registers. Each request goes to the host over TLS. The activation code contains a certificate fingerprint, host, port and one-time secret. Keep codes private and accept them only from your owner. The Windows app encrypts its saved credential with Electron safeStorage. Keep the host's register-tls.json private and preserve its identity and address. If the host is unreachable, sales cannot be processed. There is no offline sales queue. Review recent transactions before retrying a sale after an interruption.

## Dedicated host or migration

The owner's laptop can host both local and remote cashiers. For service while the laptop is off, run a single instance on an always-on computer or private cloud VM. With Node 24, install dependencies, run `npm run build`, set `POS_TEST_STORE=0` and `POS_DATA_DIR` to the intended store directory, and run `npm start`. Use the local browser or a private tunnel to localhost port 5173 for owner administration. For an empty server, run `npm run setup:owner` there first. Keep the installer in the host account's release directory if serving it from this server.

To move an existing business, stop sales and create a final snapshot from **Settings → Data & backup**. Transfer it privately to the new host. Run `npm run recover -- "<snapshot.sqlite>" "<new-directory>"` and point `POS_DATA_DIR` to that new directory. Verify users, branch balances and receipts before opening for sales. Recovery retains business accounts and clears device access. Enable connections and issue new codes. Keep the previous host offline to avoid divergent records. Never share the SQLite file directly across computers.

## Building a release

On Windows x64 with Node.js 24, run `npm ci` and then `npm run desktop:installer`. Run the build as the Windows user who hosts the browser register. Repeat after application changes. The build stages files under `%USERPROFILE%\.retail-pos-installers\build` and replaces `%USERPROFILE%\.retail-pos-installers\Retail-POS-Setup-x64.exe` when complete. The packaged register listens on loopback port 5174 by default.

The download uses the existing local API with an active Owner session and tab binding. Keep the installer outside public web directories. Protect the Windows account and any downloaded copies separately. Anyone with access to the file can run or redistribute it. Configure code signing before distributing to other machines. Unsigned builds may trigger a Windows warning.
