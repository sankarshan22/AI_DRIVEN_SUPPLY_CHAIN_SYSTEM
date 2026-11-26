import os
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

import db
from backend.database import initialize_app_tables
from backend.main import app
from backend.security import hash_password, verify_password
from backend.seed_default_accounts import seed_default_accounts
from refill_workflow.worker_agent import fetch_pending_jobs


class PharmacyApiIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        db.DB_PATH = Path(self.temp_dir.name) / "pharmacy_test.db"
        os.environ["PHARMACY_AUTH_SECRET"] = "test-only-secret-with-at-least-32-characters"
        initialize_app_tables()
        self._create_business_tables()
        self._create_users()
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()
        self.tokens = {
            role: self._login(username)
            for role, username in (
                ("manager", "manager"),
                ("store1", "store1"),
                ("store2", "store2"),
                ("warehouse", "warehouse"),
            )
        }

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.temp_dir.cleanup()
        os.environ.pop("PHARMACY_AUTH_SECRET", None)

    def _create_business_tables(self):
        connection = sqlite3.connect(db.DB_PATH)
        try:
            connection.executescript(
                """
                CREATE TABLE medicines (
                    medicine_id INTEGER PRIMARY KEY,
                    medicine_name TEXT NOT NULL UNIQUE,
                    tablets_per_strip INTEGER NOT NULL DEFAULT 10,
                    unit_price REAL NOT NULL
                );
                CREATE TABLE inventory (
                    inventory_id INTEGER PRIMARY KEY,
                    store_id INTEGER NOT NULL,
                    medicine_id INTEGER NOT NULL,
                    batch_id TEXT NOT NULL DEFAULT 'B1',
                    quantity REAL NOT NULL,
                    expiry_date TEXT
                );
                CREATE TABLE sales (
                    sale_id INTEGER PRIMARY KEY,
                    store_id INTEGER NOT NULL,
                    medicine_id INTEGER NOT NULL,
                    quantity REAL NOT NULL,
                    unit_price REAL NOT NULL,
                    total_cost REAL NOT NULL,
                    sale_date TEXT NOT NULL
                );
                CREATE TABLE refill_jobs (
                    job_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    store_id INTEGER NOT NULL,
                    medicine_id INTEGER NOT NULL,
                    quantity INTEGER NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    attempts INTEGER NOT NULL DEFAULT 0,
                    locked_at TEXT,
                    last_error TEXT,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    next_retry_at TEXT
                );
                CREATE TABLE refill_decisions (
                    decision_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    job_id INTEGER NOT NULL,
                    agent_type TEXT NOT NULL,
                    refill_needed INTEGER NOT NULL,
                    replenishment_quantity INTEGER,
                    replenishment_message TEXT,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE orders (
                    order_id INTEGER PRIMARY KEY,
                    vendor_id INTEGER NOT NULL,
                    medicine_id INTEGER NOT NULL,
                    quantity REAL NOT NULL
                );
                INSERT INTO medicines (medicine_id, medicine_name, tablets_per_strip, unit_price)
                    VALUES (1, 'Example Medicine', 10, 2.5);
                INSERT INTO inventory (store_id, medicine_id, quantity, expiry_date)
                    VALUES (1, 1, 10, '2099-01-01'),
                           (2, 1, 20, '2099-01-01'),
                           (0, 1, 30, '2099-01-01');
                INSERT INTO orders (order_id, vendor_id, medicine_id, quantity)
                    VALUES (1, 7, 1, 99);
                INSERT INTO refill_jobs (store_id, medicine_id, quantity, last_error)
                    VALUES (1, 1, 1, 'store-specific diagnostic'),
                           (2, 1, 1, 'another store diagnostic');
                INSERT INTO refill_decisions
                    (job_id, agent_type, refill_needed, replenishment_quantity, replenishment_message)
                    VALUES (1, 'store', 1, 5, 'private store decision'),
                           (1, 'warehouse', 1, 4, 'private allocation explanation');
                """
            )
            connection.commit()
        finally:
            connection.close()

    def _create_users(self):
        connection = db.get_connection()
        try:
            for username, role, store_id, warehouse_id in (
                ("manager", "MANAGER", None, None),
                ("store1", "STORE", 1, None),
                ("store2", "STORE", 2, None),
                ("warehouse", "WAREHOUSE", None, 0),
            ):
                connection.execute(
                    """
                    INSERT INTO app_users
                        (username, name, email, role, store_id, warehouse_id, password_hash)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        username,
                        username,
                        f"{username}@example.test",
                        role,
                        store_id,
                        warehouse_id,
                        hash_password("test-password-123"),
                    ),
                )
            connection.commit()
        finally:
            connection.close()

    def _login(self, username):
        response = self.client.post(
            "/api/auth/login",
            json={"username": username, "password": "test-password-123"},
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["access_token"]

    def _headers(self, role):
        return {"Authorization": f"Bearer {self.tokens[role]}"}

    def test_database_connection_can_be_used_by_another_worker_thread(self):
        connection = db.get_connection()
        try:
            with ThreadPoolExecutor(max_workers=1) as executor:
                count = executor.submit(
                    lambda: connection.execute("SELECT COUNT(*) FROM medicines").fetchone()[0]
                ).result()
            self.assertEqual(count, 1)
        finally:
            connection.close()

    def test_default_account_seed_is_idempotent_and_preserves_existing_passwords(self):
        first = seed_default_accounts(
            "seed-manager-password",
            "-store-seed-password",
            "seed-warehouse-password",
            reset_manager_password=True,
        )
        self.assertEqual(first["created"], 2)
        self.assertEqual(first["manager_password_reset"], 1)

        connection = db.get_connection()
        try:
            manager_hash = connection.execute(
                "SELECT password_hash FROM app_users WHERE username = 'manager'"
            ).fetchone()["password_hash"]
            self.assertTrue(verify_password("seed-manager-password", manager_hash))
        finally:
            connection.close()

        second = seed_default_accounts(
            "different-manager-password",
            "-store-seed-password",
            "seed-warehouse-password",
        )
        self.assertEqual(second["created"], 0)
        self.assertEqual(second["manager_password_reset"], 0)

        connection = db.get_connection()
        try:
            manager_hash = connection.execute(
                "SELECT password_hash FROM app_users WHERE username = 'manager'"
            ).fetchone()["password_hash"]
            self.assertTrue(verify_password("seed-manager-password", manager_hash))
            self.assertFalse(verify_password("different-manager-password", manager_hash))
        finally:
            connection.close()

    def test_authentication_rejects_missing_invalid_and_expired_tokens(self):
        invalid_login = self.client.post(
            "/api/auth/login",
            json={"username": "manager", "password": "incorrect-password"},
        )
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertEqual(invalid_login.status_code, 401)
        self.assertEqual(
            self.client.get(
                "/api/auth/me",
                headers={"Authorization": "Bearer invalid-token"},
            ).status_code,
            401,
        )
        with patch("backend.security.time.time", return_value=0):
            expired = self.client.post(
                "/api/auth/login",
                json={"username": "manager", "password": "test-password-123"},
            ).json()["access_token"]
        response = self.client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {expired}"},
        )
        self.assertEqual(response.status_code, 401)

    def test_store_users_are_isolated_by_authenticated_store_scope(self):
        own = self.client.get(
            "/api/stores/1/inventory", headers=self._headers("store1")
        )
        store2_own = self.client.get(
            "/api/stores/2/inventory", headers=self._headers("store2")
        )
        other = self.client.get(
            "/api/stores/2/inventory", headers=self._headers("store1")
        )
        sales_bypass = self.client.get(
            "/api/sales?store_id=2", headers=self._headers("store1")
        )
        self.assertEqual(own.status_code, 200)
        self.assertEqual(own.json()[0]["quantity"], 10)
        self.assertEqual(store2_own.status_code, 200)
        self.assertEqual(store2_own.json()[0]["quantity"], 20)
        self.assertEqual(other.status_code, 403)
        self.assertEqual(sales_bypass.status_code, 403)

    def test_warehouse_users_only_access_location_zero_and_safe_job_projection(self):
        inventory = self.client.get(
            "/api/warehouses/0/inventory", headers=self._headers("warehouse")
        )
        other_warehouse = self.client.get(
            "/api/warehouses/1/inventory", headers=self._headers("warehouse")
        )
        sales = self.client.get("/api/sales", headers=self._headers("warehouse"))
        jobs = self.client.get("/api/refill-jobs", headers=self._headers("warehouse"))

        self.assertEqual(inventory.status_code, 200)
        self.assertEqual(inventory.json()[0]["quantity"], 30)
        self.assertEqual(other_warehouse.status_code, 403)
        self.assertEqual(sales.status_code, 403)
        self.assertEqual(jobs.status_code, 200)
        safe_job = next(job for job in jobs.json() if job["id"] == 1)
        self.assertNotIn("store_id", safe_job)
        self.assertNotIn("store_name", safe_job)
        self.assertNotIn("error_message", safe_job)
        self.assertNotIn("store_agent_decision", safe_job["decisions"])
        self.assertNotIn("reasoning", safe_job["decisions"]["warehouse_agent_decision"])

    def test_near_expiry_inventory_is_filtered_and_scoped_by_role(self):
        connection = db.get_connection()
        try:
            connection.executescript(
                """
                INSERT INTO inventory (store_id, medicine_id, batch_id, quantity, expiry_date)
                    VALUES (1, 1, 'STORE-NEAR', 8, date('now', '+5 days')),
                           (2, 1, 'OTHER-STORE-NEAR', 4, date('now', '+8 days')),
                           (0, 1, 'WAREHOUSE-NEAR', 12, date('now', '+10 days')),
                           (1, 1, 'EXPIRED', 3, date('now', '-1 day')),
                           (1, 1, 'TOO-FAR', 6, date('now', '+22 days'));
                """
            )
            connection.commit()
        finally:
            connection.close()

        store_rows = self.client.get(
            "/api/near-expiry", headers=self._headers("store1")
        )
        warehouse_rows = self.client.get(
            "/api/near-expiry", headers=self._headers("warehouse")
        )
        manager_rows = self.client.get(
            "/api/near-expiry", headers=self._headers("manager")
        )

        self.assertEqual(store_rows.status_code, 200)
        self.assertEqual([row["batch_id"] for row in store_rows.json()], ["STORE-NEAR"])
        self.assertEqual(
            [row["batch_id"] for row in warehouse_rows.json()], ["WAREHOUSE-NEAR"]
        )
        self.assertEqual(
            {row["batch_id"] for row in manager_rows.json()},
            {"STORE-NEAR", "OTHER-STORE-NEAR", "WAREHOUSE-NEAR"},
        )

    def test_near_expiry_removal_deletes_only_authorized_inventory_batch(self):
        connection = db.get_connection()
        try:
            connection.execute(
                """
                INSERT INTO inventory (store_id, medicine_id, batch_id, quantity, expiry_date)
                VALUES (1, 1, 'STORE-REMOVE', 8, date('now', '+5 days'))
                """
            )
            inventory_id = connection.execute(
                "SELECT inventory_id FROM inventory WHERE batch_id = 'STORE-REMOVE'"
            ).fetchone()["inventory_id"]
            connection.commit()
        finally:
            connection.close()

        removed = self.client.delete(
            f"/api/near-expiry/{inventory_id}", headers=self._headers("store1")
        )
        self.assertEqual(removed.status_code, 204)

        connection = db.get_connection()
        try:
            batch_count = connection.execute(
                "SELECT COUNT(*) FROM inventory WHERE inventory_id = ?",
                (inventory_id,),
            ).fetchone()[0]
            medicine_count = connection.execute(
                "SELECT COUNT(*) FROM medicines WHERE medicine_id = 1"
            ).fetchone()[0]
        finally:
            connection.close()
        self.assertEqual(batch_count, 0)
        self.assertEqual(medicine_count, 1)

        connection = db.get_connection()
        try:
            connection.execute(
                """
                INSERT INTO inventory (store_id, medicine_id, batch_id, quantity, expiry_date)
                VALUES (2, 1, 'OTHER-STORE-REMOVE', 5, date('now', '+5 days'))
                """
            )
            other_inventory_id = connection.execute(
                "SELECT inventory_id FROM inventory WHERE batch_id = 'OTHER-STORE-REMOVE'"
            ).fetchone()["inventory_id"]
            connection.commit()
        finally:
            connection.close()
        forbidden = self.client.delete(
            f"/api/near-expiry/{other_inventory_id}",
            headers=self._headers("store1"),
        )
        self.assertEqual(forbidden.status_code, 403)

    def test_manager_can_access_all_store_records(self):
        response = self.client.get("/api/stores", headers=self._headers("manager"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual([store["id"] for store in response.json()], [1, 2])

    def test_manager_user_store_and_medicine_crud(self):
        manager_headers = self._headers("manager")
        created_user = self.client.post(
            "/api/users",
            headers=manager_headers,
            json={
                "username": "new-store-user",
                "name": "New Store User",
                "email": "new-store-user@example.com",
                "password": "new-store-password-123",
                "role": "STORE",
                "store_id": 1,
            },
        )
        self.assertEqual(created_user.status_code, 201, created_user.text)
        user_id = created_user.json()["id"]
        updated_user = self.client.put(
            f"/api/users/{user_id}",
            headers=manager_headers,
            json={
                "name": "Updated Store User",
                "email": "new-store-user@example.com",
                "role": "STORE",
                "store_id": 1,
                "status": "ACTIVE",
            },
        )
        self.assertEqual(updated_user.status_code, 200)
        self.assertEqual(updated_user.json()["name"], "Updated Store User")
        self.assertEqual(
            self.client.patch(
                f"/api/users/{user_id}/status", headers=manager_headers
            ).json()["status"],
            "INACTIVE",
        )

        updated_store = self.client.put(
            "/api/stores/1",
            headers=manager_headers,
            json={
                "name": "Updated Store",
                "address": "1 Example Street",
                "phone": "555-0101",
                "manager_name": "Store Lead",
            },
        )
        self.assertEqual(updated_store.status_code, 200)
        self.assertEqual(updated_store.json()["name"], "Updated Store")
        self.assertEqual(
            self.client.put(
                "/api/stores/2",
                headers=self._headers("store1"),
                json={
                    "name": "Unauthorized",
                    "address": "",
                    "phone": "",
                    "manager_name": "",
                },
            ).status_code,
            403,
        )

        created_medicine = self.client.post(
            "/api/medicines",
            headers=manager_headers,
            json={"medicine_name": "New Example Medicine", "unit_price": 3.25},
        )
        self.assertEqual(created_medicine.status_code, 201)
        medicine_id = created_medicine.json()["id"]
        updated_medicine = self.client.put(
            f"/api/medicines/{medicine_id}",
            headers=manager_headers,
            json={"unit_price": 4.5},
        )
        self.assertEqual(updated_medicine.status_code, 200)
        self.assertEqual(updated_medicine.json()["unit_price"], 4.5)
        self.assertEqual(
            self.client.delete(
                f"/api/medicines/{medicine_id}", headers=manager_headers
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.delete("/api/medicines/1", headers=manager_headers).status_code,
            409,
        )
        self.assertEqual(
            self.client.post(
                "/api/medicines",
                headers=self._headers("store1"),
                json={"medicine_name": "Forbidden Medicine", "unit_price": 1},
            ).status_code,
            403,
        )

    def test_sales_pagination_dashboard_scope_and_report_aggregates(self):
        connection = db.get_connection()
        try:
            connection.executemany(
                """
                INSERT INTO sales (store_id, medicine_id, quantity, unit_price, total_cost, sale_date)
                VALUES (1, 1, ?, 2.5, ?, datetime('now'))
                """,
                ((quantity, quantity * 2.5) for quantity in (1, 2, 3)),
            )
            connection.commit()
        finally:
            connection.close()

        page = self.client.get(
            "/api/sales?search=Example&limit=2&offset=1",
            headers=self._headers("manager"),
        )
        self.assertEqual(page.status_code, 200)
        self.assertEqual(len(page.json()), 2)
        self.assertEqual(page.headers["X-Total-Count"], "3")
        self.assertEqual(page.headers["X-Offset"], "1")
        export = self.client.get(
            "/api/sales/export?store_id=1&search=Example",
            headers=self._headers("manager"),
        )
        self.assertEqual(export.status_code, 200)
        self.assertEqual(len(export.text.splitlines()), 4)
        self.assertEqual(
            self.client.get(
                "/api/sales/export?store_id=2",
                headers=self._headers("store1"),
            ).status_code,
            403,
        )

        manager_summary = self.client.get(
            "/api/dashboard/summary?store_id=1",
            headers=self._headers("manager"),
        )
        self.assertEqual(manager_summary.status_code, 200)
        self.assertEqual(manager_summary.json()["sales_count"], 3)
        store_bypass = self.client.get(
            "/api/dashboard/summary?store_id=2",
            headers=self._headers("store1"),
        )
        trend_bypass = self.client.get(
            "/api/dashboard/sales-trend?store_id=2",
            headers=self._headers("store1"),
        )
        self.assertEqual(store_bypass.status_code, 403)
        self.assertEqual(trend_bypass.status_code, 403)

        report = self.client.get(
            "/api/dashboard/reports?days=30",
            headers=self._headers("manager"),
        )
        self.assertEqual(report.status_code, 200)
        self.assertEqual(report.json()["sales"]["count"], 3)
        self.assertEqual(report.json()["sales"]["units"], 6)
        store_report = self.client.get(
            "/api/dashboard/reports?days=30",
            headers=self._headers("store1"),
        )
        self.assertEqual(store_report.status_code, 200)
        self.assertNotIn("store_sales", store_report.json())
        self.assertEqual(store_report.json()["sales"]["count"], 3)

    def test_sale_deducts_only_the_authenticated_store_inventory(self):
        with patch("backend.routers.refill_jobs.process_pending_refill_jobs") as run_workflow:
            response = self.client.post(
                "/api/sales",
                headers=self._headers("store1"),
                json={"items": [{"medicine_id": 1, "quantity": 2}]},
            )
        self.assertEqual(response.status_code, 201, response.text)
        run_workflow.assert_not_called()
        self.assertEqual(response.json()["jobs"][0]["status"], "pending")
        connection = db.get_connection()
        try:
            quantities = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, quantity FROM inventory ORDER BY store_id"
                )
            }
        finally:
            connection.close()
        self.assertEqual(quantities, {0: 30, 1: 8, 2: 20})

    def test_retry_only_accepts_failed_jobs_in_the_callers_store(self):
        connection = db.get_connection()
        try:
            connection.execute(
                "UPDATE refill_jobs SET status = 'failed' WHERE job_id IN (1, 2)"
            )
            connection.commit()
        finally:
            connection.close()

        with patch("backend.routers.refill_jobs.process_pending_refill_jobs") as run_workflow:
            cross_store = self.client.post(
                "/api/refill-jobs/2/retry", headers=self._headers("store1")
            )
            own_store = self.client.post(
                "/api/refill-jobs/1/retry", headers=self._headers("store1")
            )
        self.assertEqual(cross_store.status_code, 403)
        self.assertEqual(own_store.status_code, 200, own_store.text)
        self.assertEqual(own_store.json()["job"]["status"], "pending")
        run_workflow.assert_not_called()

    def test_manual_refill_run_is_authorized_and_scoped(self):
        with patch("backend.routers.refill_jobs.process_pending_refill_jobs") as run_workflow:
            manager_run = self.client.post(
                "/api/refill-jobs/run?store_id=2",
                headers=self._headers("manager"),
            )
            store_bypass = self.client.post(
                "/api/refill-jobs/run?store_id=2",
                headers=self._headers("store1"),
            )
            store_run = self.client.post(
                "/api/refill-jobs/run",
                headers=self._headers("store1"),
            )
            warehouse_run = self.client.post(
                "/api/refill-jobs/run",
                headers=self._headers("warehouse"),
            )

        self.assertEqual(manager_run.status_code, 202, manager_run.text)
        self.assertEqual(manager_run.json()["pending_jobs"], 1)
        self.assertEqual(store_bypass.status_code, 403)
        self.assertEqual(store_run.status_code, 202, store_run.text)
        self.assertEqual(store_run.json()["store_id"], 1)
        self.assertEqual(warehouse_run.status_code, 403)
        self.assertEqual([call.args for call in run_workflow.call_args_list], [(2,), (1,)])

    def test_refill_approval_migrates_schema_and_transfers_only_after_both_accept(self):
        connection = db.get_connection()
        try:
            columns = {
                row["name"]
                for row in connection.execute("PRAGMA table_info(refill_decisions)")
            }
            self.assertIn("human_decision", columns)
            before = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
            order_before = dict(
                connection.execute("SELECT * FROM orders WHERE order_id = 1").fetchone()
            )
        finally:
            connection.close()

        store_accept = self.client.post(
            "/api/refill-jobs/1/decisions/store/human-decision",
            headers=self._headers("store1"),
            json={"human_decision": "accept"},
        )
        self.assertEqual(store_accept.status_code, 200, store_accept.text)
        self.assertEqual(store_accept.json()["transfer"]["status"], "awaiting_other_approval")

        connection = db.get_connection()
        try:
            interim = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
        finally:
            connection.close()
        self.assertEqual(interim, before)

        warehouse_accept = self.client.post(
            "/api/refill-jobs/1/decisions/warehouse/human-decision",
            headers=self._headers("warehouse"),
            json={"human_decision": "accept"},
        )
        self.assertEqual(warehouse_accept.status_code, 200, warehouse_accept.text)
        self.assertEqual(warehouse_accept.json()["transfer"]["status"], "completed")
        self.assertEqual(warehouse_accept.json()["transfer"]["quantity"], 4)

        duplicate = self.client.post(
            "/api/refill-jobs/1/decisions/warehouse/human-decision",
            headers=self._headers("warehouse"),
            json={"human_decision": "accept"},
        )
        self.assertEqual(duplicate.status_code, 409)

        connection = db.get_connection()
        try:
            after = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
            human_decisions = {
                row["agent_type"]: row["human_decision"]
                for row in connection.execute(
                    "SELECT agent_type, human_decision FROM refill_decisions WHERE job_id = 1"
                )
            }
            order_after = dict(
                connection.execute("SELECT * FROM orders WHERE order_id = 1").fetchone()
            )
        finally:
            connection.close()
        self.assertEqual(after, {0: 26.0, 1: 14.0, 2: 20.0})
        self.assertEqual(human_decisions, {"store": "accept", "warehouse": "accept"})
        self.assertEqual(order_after, order_before)

    def test_refill_decisions_reject_without_transfer_and_enforce_role_scope(self):
        store_cross_scope = self.client.post(
            "/api/refill-jobs/2/decisions/store/human-decision",
            headers=self._headers("store1"),
            json={"human_decision": "reject"},
        )
        store_wrong_agent = self.client.post(
            "/api/refill-jobs/1/decisions/warehouse/human-decision",
            headers=self._headers("store1"),
            json={"human_decision": "reject"},
        )
        warehouse_wrong_agent = self.client.post(
            "/api/refill-jobs/1/decisions/store/human-decision",
            headers=self._headers("warehouse"),
            json={"human_decision": "reject"},
        )
        self.assertEqual(store_cross_scope.status_code, 403)
        self.assertEqual(store_wrong_agent.status_code, 403)
        self.assertEqual(warehouse_wrong_agent.status_code, 403)

        connection = db.get_connection()
        try:
            before = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
            order_before = dict(
                connection.execute("SELECT * FROM orders WHERE order_id = 1").fetchone()
            )
        finally:
            connection.close()

        rejected = self.client.post(
            "/api/refill-jobs/1/decisions/store/human-decision",
            headers=self._headers("store1"),
            json={"human_decision": "reject"},
        )
        self.assertEqual(rejected.status_code, 200, rejected.text)
        self.assertEqual(rejected.json()["transfer"]["status"], "not_performed")

        connection = db.get_connection()
        try:
            after = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
            saved_decision = connection.execute(
                "SELECT human_decision FROM refill_decisions WHERE job_id = 1 AND agent_type = 'store'"
            ).fetchone()["human_decision"]
            order_after = dict(
                connection.execute("SELECT * FROM orders WHERE order_id = 1").fetchone()
            )
        finally:
            connection.close()
        self.assertEqual(after, before)
        self.assertEqual(saved_decision, "reject")
        self.assertEqual(order_after, order_before)

    def test_manager_can_decide_store_and_warehouse_recommendations(self):
        manager_store_accept = self.client.post(
            "/api/refill-jobs/1/decisions/store/human-decision",
            headers=self._headers("manager"),
            json={"human_decision": "accept"},
        )
        manager_warehouse_accept = self.client.post(
            "/api/refill-jobs/1/decisions/warehouse/human-decision",
            headers=self._headers("manager"),
            json={"human_decision": "accept"},
        )
        self.assertEqual(manager_store_accept.status_code, 200, manager_store_accept.text)
        self.assertEqual(manager_warehouse_accept.status_code, 200, manager_warehouse_accept.text)
        self.assertEqual(manager_warehouse_accept.json()["transfer"]["status"], "completed")

        connection = db.get_connection()
        try:
            decisions = {
                row["agent_type"]: row["human_decision"]
                for row in connection.execute(
                    "SELECT agent_type, human_decision FROM refill_decisions WHERE job_id = 1"
                )
            }
            quantities = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
        finally:
            connection.close()
        self.assertEqual(decisions, {"store": "accept", "warehouse": "accept"})
        self.assertEqual(quantities, {0: 26.0, 1: 14.0, 2: 20.0})

    def test_insufficient_warehouse_stock_rolls_back_final_acceptance_and_transfer(self):
        connection = db.get_connection()
        try:
            connection.execute(
                "UPDATE inventory SET quantity = 1 WHERE store_id = 0 AND medicine_id = 1"
            )
            connection.commit()
        finally:
            connection.close()

        store_accept = self.client.post(
            "/api/refill-jobs/1/decisions/store/human-decision",
            headers=self._headers("store1"),
            json={"human_decision": "accept"},
        )
        warehouse_accept = self.client.post(
            "/api/refill-jobs/1/decisions/warehouse/human-decision",
            headers=self._headers("warehouse"),
            json={"human_decision": "accept"},
        )
        self.assertEqual(store_accept.status_code, 200, store_accept.text)
        self.assertEqual(warehouse_accept.status_code, 409, warehouse_accept.text)

        connection = db.get_connection()
        try:
            decisions = {
                row["agent_type"]: row["human_decision"]
                for row in connection.execute(
                    "SELECT agent_type, human_decision FROM refill_decisions WHERE job_id = 1"
                )
            }
            quantities = {
                row["store_id"]: row["quantity"]
                for row in connection.execute(
                    "SELECT store_id, SUM(quantity) AS quantity FROM inventory GROUP BY store_id"
                )
            }
        finally:
            connection.close()
        self.assertEqual(decisions, {"store": "accept", "warehouse": None})
        self.assertEqual(quantities, {0: 1.0, 1: 10.0, 2: 20.0})

    def test_workflow_pending_job_fetch_respects_requested_store_scope(self):
        store_jobs = fetch_pending_jobs({"store_id": 1})
        all_jobs = fetch_pending_jobs({})

        self.assertEqual([job["job_id"] for job in store_jobs["jobs"]], [1])
        self.assertEqual([job["job_id"] for job in all_jobs["jobs"]], [1, 2])


if __name__ == "__main__":
    unittest.main()
