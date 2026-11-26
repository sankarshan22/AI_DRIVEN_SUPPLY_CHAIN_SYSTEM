# Pharmacy Inventory and Refill Management

The React/Vite application uses a FastAPI API backed by the existing SQLite database at `supply-chain code/pharmacy_inventory.db`. The API does not fall back to simulated data when unavailable.

## Run locally

The backend loads `supply-chain code/.env` automatically. Keep `PHARMACY_AUTH_SECRET` stable across restarts; changing it invalidates existing login tokens. The local `.env` is git-ignored. For deployment, provide the value through the hosting platform's secret/environment configuration.

```powershell
Set-Location 'supply-chain code'
python -m pip install -r requirements.txt
$env:PHARMACY_SEED_MANAGER_PASSWORD = 'manager@123'
$env:PHARMACY_SEED_STORE_PASSWORD_SUFFIX = '@123'
$env:PHARMACY_SEED_WAREHOUSE_PASSWORD = 'warehouse@123'
python -m backend.seed_default_accounts --reset-manager-password
Remove-Item Env:\PHARMACY_SEED_MANAGER_PASSWORD, Env:\PHARMACY_SEED_STORE_PASSWORD_SUFFIX, Env:\PHARMACY_SEED_WAREHOUSE_PASSWORD
python -m uvicorn backend.main:app --reload --port 8000
```

The one-time seed command creates `manager`, `s1` through the store IDs found in inventory/sales, and `warehouse` in the existing `app_users` table. It stores salted PBKDF2 hashes, never plaintext. The `--reset-manager-password` option is for this initial setup only; omit it on any later seed run so an existing manager password is never reset. The API does not create accounts at startup, and seeded accounts persist in SQLite. The starter passwords are intentionally simple and should be changed in Settings before using real pharmacy data. Do not commit signing keys or bootstrap credentials. `PHARMACY_DB_PATH` can point the API at another SQLite file. The frontend defaults to `http://localhost:8000/api`; set `VITE_API_BASE_URL` when the API is hosted elsewhere.

Starter logins:

| Role | Username | Starter password |
|---|---|---|
| Manager | `manager` | `manager@123` |
| Store | `s1` through `s10` (based on existing store IDs) | matching username plus `@123` (for example, `s1@123`) |
| Warehouse | `warehouse` | `warehouse@123` |

The existing interactive `python -m backend.bootstrap_admin` command remains available for manually creating an additional manager account.

In a second terminal:

```powershell
Set-Location Pharmacy
npm install
npm run dev
```

The frontend is served at `http://localhost:5173`. Configure `PHARMACY_CORS_ORIGINS` for the deployed frontend origin. Running the refill workflow also requires the existing workflow dependencies and `GROQ_API_KEY`; API authentication and database endpoints do not require that key.

## Authentication and authorization

- Login: `POST /api/auth/login` returns an eight-hour signed bearer token. Protected requests reload the active account and its role/scope from SQLite; role and facility claims are not trusted from the browser.
- Initial manager, store, and warehouse accounts are seeded once with `python -m backend.seed_default_accounts`; managers can provision additional users in the User Management page.
- `MANAGER` can access manager APIs and all existing store records.
- `STORE` requests are constrained to the authenticated user's `store_id`; a different store ID in a URL or query is rejected.
- `WAREHOUSE` can access only inventory location `0`. The existing database does not contain separate warehouse IDs. Warehouse refill views omit store identifiers, store-agent decisions, and store-specific diagnostics.
- Passwords are PBKDF2-HMAC-SHA256 hashes; set `PHARMACY_AUTH_SECRET` to a random value of at least 32 characters.

## API structure

```text
supply-chain code/backend/
├── main.py
├── database.py
├── security.py
├── schemas.py
├── bootstrap_admin.py
├── seed_default_accounts.py
├── routers/
│   ├── auth.py
│   ├── admin.py
│   ├── catalog.py
│   ├── inventory.py
│   ├── sales.py
│   ├── refill_jobs.py
│   ├── human_in_the_loop.py
│   └── dashboard.py
└── tests/
    └── test_api.py
```

| Endpoint | Use |
|---|---|
| `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/password` | Login, session verification, logout, and password change |
| `GET/POST /api/users`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status` | Manager user administration |
| `GET /api/stores`, `GET /api/stores/{id}`, `PUT /api/stores/{id}` | Manager store list/edit; a store user may read only their own store |
| `GET/POST /api/medicines`, `PUT/DELETE /api/medicines/{id}` | Formulary listing and manager CRUD |
| `GET /api/stores/{id}/inventory`, `GET /api/warehouses/inventory`, `GET /api/warehouses/{id}/inventory` | Store-scoped or warehouse-location-0 inventory |
| `GET/POST /api/sales`, `GET /api/sales/export` | Paginated sales history (`limit`, `offset`, `search`, `date`, and `store_id`), filtered CSV export, and transactional POS sale; list responses include `X-Total-Count` |
| `GET /api/refill-jobs`, `GET /api/refill-jobs/{id}`, `POST /api/refill-jobs/{id}/retry`, `POST /api/refill-jobs/run` | Refill history/details, queue a failed job for manual retry, and manually start scoped AI evaluation |
| `POST /api/refill-jobs/{id}/decisions/{store|warehouse}/human-decision` | Store, warehouse, or manager records an accept/reject decision; both agent recommendations must be accepted before one atomic inventory transfer |
| `GET /api/dashboard/summary`, `GET /api/dashboard/sales-trend`, `GET /api/dashboard/store-sales`, `GET /api/dashboard/reports` | Role-scoped dashboard and report aggregations; manager store filters are checked server-side |
| `GET /health` | Liveness check |

## Frontend page/API mapping

| Page | API calls |
|---|---|
| Login and session bootstrap | `/auth/login`, `/auth/me`, `/auth/logout` |
| Manager dashboard | `/dashboard/summary`, `/dashboard/sales-trend`, `/dashboard/store-sales`, `/refill-jobs`, `/stores`, `/medicines`, `/warehouses/0/inventory` |
| Store dashboard | `/dashboard/summary`, `/dashboard/sales-trend`, `/stores/{assignedStoreId}/inventory`, `/refill-jobs?store_id={assignedStoreId}` |
| Warehouse dashboard and inventory | `/warehouses/0/inventory`, `/refill-jobs` (warehouse-safe projection) |
| POS and sales history | `/stores/{selectedStoreId}/inventory`, paginated `/sales`, `/sales/export`, `/refill-jobs` |
| Medicine inventory | `/stores/{selectedStoreId}/inventory`, `/medicines` and manager-only medicine CRUD |
| Refill recommendations, history, failed jobs | `/refill-jobs`, `/refill-jobs/{id}`, authorized retry endpoint, `POST /refill-jobs/run`, and per-agent human accept/reject actions |
| Store management | `/stores`, `/stores/{id}`, `/stores/{id}/inventory`, paginated `/sales?store_id={id}`, `/refill-jobs?store_id={id}` |
| User management | `/users`, `/stores`, user create/update/status endpoints |
| Reports | `/dashboard/reports`, `/stores`, `/medicines` |
| Notifications | Refill outcomes from the authenticated `/refill-jobs` response; read markers are browser-local |
| Settings | `/auth/password`; polling interval is browser-local |

## Existing-schema boundaries

The API uses the existing medicine, inventory, sales, refill-job, and refill-decision tables. It creates only the approved minimal `app_users` table and `store_metadata` table on startup and adds the nullable `human_decision` column to the existing `refill_decisions` table when needed. It does not create separate warehouse facilities because the database represents warehouse stock only with `inventory.store_id = 0`.

Sales only create pending refill jobs; they do not execute the agents. Failed jobs can be returned to pending with Retry, then evaluated only after an authorized manager or store user selects **Run AI Refill Recommendations**. Managers may run all pending jobs or filter to one store; store users are always limited to their assigned store, and warehouse users cannot start the store/warehouse agent workflow.

Human approval is stored independently from each AI agent decision. A store user may decide only on their assigned store-agent recommendation, a warehouse user only on the warehouse-agent recommendation, and a manager can decide on either. Both decisions must be accepted before stock moves; the transfer uses the lesser of the store-requested and warehouse-allocated quantities and updates the warehouse/store inventory lots and both human decisions in one transaction. Rejection never changes inventory. The existing `orders` table has no refill-job mapping, so this workflow deliberately leaves it unchanged rather than fabricating a vendor or order association.

The database has no customer, payment-method, reorder-threshold, manufacturer/category, stock-adjustment audit, or notification-read fields. The UI therefore does not submit or fabricate those values. Notifications are derived from refill outcomes and their read state is local to the current browser. Expiry is shown only when an unexpired inventory batch has an expiry date recorded.

## Verification

Run the API integration tests from `supply-chain code`:

```powershell
python -m unittest discover -s backend\tests
```

Build the frontend from `Pharmacy`:

```powershell
npm run build
```
