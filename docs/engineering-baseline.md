# Vendor portal engineering baseline

Reviewed 12 December 2026 at `4c63ace`. This repository has the Laravel application and its Vue 3 SPA in `src`, plus Docker configuration at the root. There is no project CI workflow or prior engineering review in this checkout. The npm scripts cover Vite development and build, with no frontend lint, format or test script.

## Sign-in

The router initializes the account from `/vendor/auth/me`. The login page calls `resources/ts/composables/useVendorAuth.ts`, which gets the Sanctum CSRF cookie before posting to `/vendor/auth/login`. Laravel's `VendorAuthController::login` validates the login and remember flag, authenticates by email or `User_Id` with the vendor guard, regenerates the session and rejects inactive vendors. The router gates protected routes and sends unapproved users to their profile. The only password change route in `routes/web.php` requires authentication and the current password.

At baseline `resources/ts/pages/auth/LoginPage.vue` blocked usernames, showed a broken brand mark and had an inert recovery button. Login failures could expose technical exception messages. A failed CSRF request was cached for the page lifetime. The shared theme module registered a mount hook outside component setup, overwriting the saved theme.

## Checks before editing

An isolated copy without environment files passed `npm run build`. Cached Vue type checking with TypeScript 6 and `--ignoreDeprecations 6.0` found one pre-existing implicit-any error at `VendorTopbar.vue:42`. Pest could not start with the installed PHP 8.2 and the bundled PHPUnit telemetry code. The HTTP feature suite uses a shared SQL Server database, so it was excluded from isolated checks. No real vendor sessions, emails or external services were used.

## Sign-in checks after editing

The isolated Vite build and `git diff --check` passed. The Vue type output was identical to baseline. The Browser plugin was unavailable, so the browser test used the existing Playwright installation and Chromium. The test serves the local built assets and intercepts all API requests. To rerun, build the frontend, make Playwright and Chromium available to Node, then run `node --test tests/browser/vendor-login.cjs` from `src`. For an isolated build, set `VENDOR_TEST_BUILD` to its `public/build` directory.

The test passed at 320×568, 390×844 and 1440×900. It checked the title, layout, theme persistence, password visibility, administrator reset instructions, email and username submission, remember flag, repeated submission, CSRF retries, error feedback and successful navigation. The checks used synthetic responses. They did not exercise live authentication, password changes, persistence of real session cookies or delivery of emails.
