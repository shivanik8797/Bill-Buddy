# BillBuddy backend installation

This archive contains backend/ and database/ only. No frontend is overwritten. Back up your repository and copy these directories into the existing BillBuddy root, merging directories and reviewing replacements. Use Node 22 LTS or newer compatible with better-sqlite3. From the root in PowerShell:

```powershell
cd backend
npm install
npm run setup
npm test
npm run dev
```

In a second terminal, run `cd frontend; npm run dev` from the root. Keep frontend/.env as `VITE_API_URL=/api` and the Vite proxy targeting localhost:5000. Health: http://localhost:5000/api/health. SQLite creates database/billbuddy.db automatically. No external API key is required. Do not commit .env or runtime databases. npm install generates package-lock.json; commit it after review. If native SQLite installation fails, use a supported Node LTS version and follow npm's native build prerequisites. No demo data is inserted.

## Compatibility and verification
The supplied earlier BillBuddy.zip is an empty scaffold, and the GitHub repository returned empty. This implementation is based on the previously specified frontend API contracts, not a verified copy of the latest local frontend. Four calculation tests and JS syntax checks passed in the generation environment. Dependency installation and full API/browser/PDF tests have not been verified there. The API test is included for local execution.

The backend supports all previously specified endpoint/method combinations (see routes.js), using `{success:true,data:...}` and JSON errors; PDF is binary. Money is paise, rates basis points, line-level calculations. SQLite stores validated flexible profile/item metadata as JSON with relational ownership, foreign keys and transactions. Issued invoices snapshot contact details. Payment idempotency is supported with Idempotency-Key, but the frontend must send a stable key for retry protection. Draft creation retries are not idempotent. Password change returns a replacement token and invalidates old tokens; Settings must store it. Product price cap follows builder cap. Four PDF variants share a layout with distinct colour treatments; exact preview parity and font rendering require visual testing. PDF_FONT_PATH may point to a locally installed Unicode font; without one the PDF uses INR instead of the rupee glyph. No fonts are distributed. GST calculation is not certified statutory compliance. SQLite requires persistent storage in deployment.

## Codex integration prompt
Read the actual frontend/src/api.js and all pages/components, then compare with backend/routes.js, controllers.js, calculations.js and database/models.js. Preserve existing design. Fix only confirmed integration mismatches: line-level preview vs older invoice-level preview, hsnSac naming, product units/rates/price cap, saved defaults, customerId preselection, password replacement token, stable payment retry keys, draft retry handling, and Settings/Payments request/response fields. Check all endpoints, run npm test and frontend npm run build, and perform browser smoke tests for registration, CRUD, invoice issue, payments and four PDF downloads. Do not claim success without executing tests. Do not push, reset databases or expose secrets. Report changes and remaining limitations.
