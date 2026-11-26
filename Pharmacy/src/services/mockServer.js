import {
  INITIAL_USERS,
  INITIAL_STORES,
  INITIAL_WAREHOUSES,
  INITIAL_MEDICINES,
  generateStoreInventories,
  generateWarehouseInventories,
  INITIAL_SALES,
  INITIAL_REFILL_JOBS,
  INITIAL_REFILL_DECISIONS,
  INITIAL_NOTIFICATIONS
} from './mockData.js';

// LocalStorage Keys
const KEYS = {
  USERS: 'pharma_users_v1',
  STORES: 'pharma_stores_v1',
  WAREHOUSES: 'pharma_warehouses_v1',
  MEDICINES: 'pharma_medicines_v1',
  STORE_INVENTORY: 'pharma_store_inventory_v1',
  WH_INVENTORY: 'pharma_wh_inventory_v1',
  SALES: 'pharma_sales_v1',
  REFILL_JOBS: 'pharma_refill_jobs_v1',
  REFILL_DECISIONS: 'pharma_refill_decisions_v1',
  NOTIFICATIONS: 'pharma_notifications_v1',
  AUTH: 'pharma_auth_session_v1'
};

// Safe JSON loader with fallback
const load = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error(`Error loading ${key}:`, e);
    return fallback;
  }
};

const save = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error(`Error saving ${key}:`, e);
  }
};

// Initialize Mock Database
export const initializeMockDatabase = () => {
  load(KEYS.USERS, INITIAL_USERS);
  load(KEYS.STORES, INITIAL_STORES);
  load(KEYS.WAREHOUSES, INITIAL_WAREHOUSES);
  load(KEYS.MEDICINES, INITIAL_MEDICINES);
  load(KEYS.STORE_INVENTORY, generateStoreInventories());
  load(KEYS.WH_INVENTORY, generateWarehouseInventories());
  load(KEYS.SALES, INITIAL_SALES);
  load(KEYS.REFILL_JOBS, INITIAL_REFILL_JOBS);
  load(KEYS.REFILL_DECISIONS, INITIAL_REFILL_DECISIONS);
  load(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
};

// Reset Database to Fresh Initial Seed
export const resetMockDatabase = () => {
  localStorage.setItem(KEYS.USERS, JSON.stringify(INITIAL_USERS));
  localStorage.setItem(KEYS.STORES, JSON.stringify(INITIAL_STORES));
  localStorage.setItem(KEYS.WAREHOUSES, JSON.stringify(INITIAL_WAREHOUSES));
  localStorage.setItem(KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
  localStorage.setItem(KEYS.STORE_INVENTORY, JSON.stringify(generateStoreInventories()));
  localStorage.setItem(KEYS.WH_INVENTORY, JSON.stringify(generateWarehouseInventories()));
  localStorage.setItem(KEYS.SALES, JSON.stringify(INITIAL_SALES));
  localStorage.setItem(KEYS.REFILL_JOBS, JSON.stringify(INITIAL_REFILL_JOBS));
  localStorage.setItem(KEYS.REFILL_DECISIONS, JSON.stringify(INITIAL_REFILL_DECISIONS));
  localStorage.setItem(KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
};

// Asynchronous Event Listeners for Live Job Updates
const jobListeners = new Set();
export const subscribeToJobUpdates = (callback) => {
  jobListeners.add(callback);
  return () => jobListeners.delete(callback);
};

const notifyJobListeners = (job, decision) => {
  jobListeners.forEach(cb => {
    try {
      cb({ job, decision });
    } catch (e) {
      console.error("Job listener error:", e);
    }
  });
};

/* =========================================================
   AUTH SERVICE
========================================================= */
export const mockAuthService = {
  login: async (username, password) => {
    await new Promise(r => setTimeout(r, 400));
    initializeMockDatabase();
    const users = load(KEYS.USERS, INITIAL_USERS);

    // Validate standard credential format:
    // Manager: m1 / m1@123
    // Stores: s1..s10 / s1@123..s10@123
    // Warehouses: w1..w2 / w1@123..w2@123
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    const expectedPass = `${cleanUser}@123`;
    if (cleanPass !== expectedPass && cleanPass !== "admin123") {
      throw new Error("Invalid username or password. Check role format (e.g., s3 with s3@123, m1 with m1@123)");
    }

    const found = users.find(u => u.username.toLowerCase() === cleanUser);
    if (!found) {
      throw new Error(`User account "${username}" not found.`);
    }

    if (found.status === "INACTIVE") {
      throw new Error("This account is currently deactivated. Please contact the administrator.");
    }

    const token = `jwt-token-${found.role.toLowerCase()}-${found.username}-${Date.now()}`;
    const authData = {
      id: found.id,
      username: found.username,
      name: found.name,
      email: found.email,
      role: found.role,
      store_id: found.store_id,
      store_name: found.store_name,
      warehouse_id: found.warehouse_id,
      warehouse_name: found.warehouse_name,
      access_token: token,
      token_type: "bearer"
    };

    save(KEYS.AUTH, authData);
    return authData;
  },

  getCurrentSession: () => {
    try {
      const raw = localStorage.getItem(KEYS.AUTH);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  logout: async () => {
    localStorage.removeItem(KEYS.AUTH);
  }
};

/* =========================================================
   MEDICINES & INVENTORY
========================================================= */
export const mockMedicineService = {
  getMedicines: async (filters = {}) => {
    await new Promise(r => setTimeout(r, 200));
    const meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    let result = [...meds];

    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(m => 
        m.name.toLowerCase().includes(q) || 
        m.id.toLowerCase().includes(q) ||
        m.generic_name.toLowerCase().includes(q)
      );
    }
    if (filters.category && filters.category !== 'ALL') {
      result = result.filter(m => m.category === filters.category);
    }
    return result;
  },

  addMedicine: async (medData) => {
    await new Promise(r => setTimeout(r, 300));
    const meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    const newId = `MED-${String(meds.length + 1).padStart(3, '0')}`;
    const newMed = {
      id: newId,
      ...medData,
      created_at: new Date().toISOString()
    };
    meds.push(newMed);
    save(KEYS.MEDICINES, meds);

    // Also populate store inventory for all stores with initial zero stock
    const storeInvs = load(KEYS.STORE_INVENTORY, []);
    for (let sId = 1; sId <= 10; sId++) {
      storeInvs.push({
        id: storeInvs.length + 1,
        store_id: sId,
        medicine_id: newId,
        quantity: 30,
        min_stock_level: medData.reorder_level || 25,
        max_stock_level: (medData.reorder_level || 25) * 4,
        unit_price: medData.unit_price,
        status: "IN_STOCK",
        last_restocked_at: new Date().toISOString()
      });
    }
    save(KEYS.STORE_INVENTORY, storeInvs);

    // Also populate warehouses
    const whInvs = load(KEYS.WH_INVENTORY, []);
    [1, 2].forEach(whId => {
      whInvs.push({
        id: whInvs.length + 1,
        warehouse_id: whId,
        medicine_id: newId,
        quantity: 500,
        min_stock_level: 150,
        reserved_quantity: 0,
        status: "ADEQUATE",
        last_updated: new Date().toISOString()
      });
    });
    save(KEYS.WH_INVENTORY, whInvs);

    return newMed;
  },

  updateMedicine: async (id, data) => {
    await new Promise(r => setTimeout(r, 200));
    const meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    const index = meds.findIndex(m => m.id === id);
    if (index === -1) throw new Error("Medicine not found");
    meds[index] = { ...meds[index], ...data };
    save(KEYS.MEDICINES, meds);
    return meds[index];
  },

  deleteMedicine: async (id) => {
    await new Promise(r => setTimeout(r, 200));
    let meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    meds = meds.filter(m => m.id !== id);
    save(KEYS.MEDICINES, meds);
    return { success: true, id };
  }
};

/* =========================================================
   STORE INVENTORY (ROLE-SCOPED)
========================================================= */
export const mockStoreInventoryService = {
  getInventory: async (storeId, filters = {}) => {
    await new Promise(r => setTimeout(r, 250));
    const storeInvs = load(KEYS.STORE_INVENTORY, generateStoreInventories());
    const meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    const medMap = new Map(meds.map(m => [m.id, m]));

    let items = storeInvs
      .filter(inv => Number(inv.store_id) === Number(storeId))
      .map(inv => {
        const med = medMap.get(inv.medicine_id) || {};
        return {
          ...inv,
          medicine_name: med.name || inv.medicine_id,
          generic_name: med.generic_name || "",
          category: med.category || "General",
          manufacturer: med.manufacturer || "N/A",
          strength: med.strength || "",
          dosage_form: med.dosage_form || "Tablet",
          expiry_date: med.expiry_date || "2027-12-31"
        };
      });

    if (filters.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(i => 
        i.medicine_name.toLowerCase().includes(q) ||
        i.medicine_id.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    }

    if (filters.category && filters.category !== 'ALL') {
      items = items.filter(i => i.category === filters.category);
    }

    if (filters.status && filters.status !== 'ALL') {
      items = items.filter(i => i.status === filters.status);
    }

    return items;
  },

  updateStock: async (storeId, medicineId, quantityDelta) => {
    await new Promise(r => setTimeout(r, 200));
    const storeInvs = load(KEYS.STORE_INVENTORY, generateStoreInventories());
    const item = storeInvs.find(inv => Number(inv.store_id) === Number(storeId) && inv.medicine_id === medicineId);
    if (!item) throw new Error("Inventory item not found");

    item.quantity = Math.max(0, item.quantity + quantityDelta);
    if (item.quantity === 0) item.status = "OUT_OF_STOCK";
    else if (item.quantity <= item.min_stock_level) item.status = "LOW_STOCK";
    else item.status = "IN_STOCK";

    item.last_restocked_at = new Date().toISOString();
    save(KEYS.STORE_INVENTORY, storeInvs);
    return item;
  }
};

/* =========================================================
   WAREHOUSE INVENTORY (ROLE-SCOPED)
========================================================= */
export const mockWarehouseService = {
  getInventory: async (warehouseId, filters = {}) => {
    await new Promise(r => setTimeout(r, 250));
    const whInvs = load(KEYS.WH_INVENTORY, generateWarehouseInventories());
    const meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    const medMap = new Map(meds.map(m => [m.id, m]));

    let items = whInvs
      .filter(inv => !warehouseId || Number(inv.warehouse_id) === Number(warehouseId))
      .map(inv => {
        const med = medMap.get(inv.medicine_id) || {};
        return {
          ...inv,
          medicine_name: med.name || inv.medicine_id,
          generic_name: med.generic_name || "",
          category: med.category || "General",
          manufacturer: med.manufacturer || "N/A",
          unit_price: med.unit_price || 0,
          strength: med.strength || "",
          dosage_form: med.dosage_form || "Tablet",
          expiry_date: med.expiry_date || "2027-12-31"
        };
      });

    if (filters.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(i => 
        i.medicine_name.toLowerCase().includes(q) ||
        i.medicine_id.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    }

    if (filters.status && filters.status !== 'ALL') {
      items = items.filter(i => i.status === filters.status);
    }

    return items;
  },

  adjustStock: async (warehouseId, medicineId, amount, reason = "Manual Adjustment") => {
    await new Promise(r => setTimeout(r, 250));
    const whInvs = load(KEYS.WH_INVENTORY, generateWarehouseInventories());
    const item = whInvs.find(inv => Number(inv.warehouse_id) === Number(warehouseId) && inv.medicine_id === medicineId);
    if (!item) throw new Error("Warehouse inventory item not found");

    item.quantity = Math.max(0, item.quantity + amount);
    item.status = item.quantity < item.min_stock_level ? "LOW_STOCK" : "ADEQUATE";
    item.last_updated = new Date().toISOString();
    save(KEYS.WH_INVENTORY, whInvs);
    return item;
  }
};

/* =========================================================
   SALES & PENDING REFILL JOB CREATION
========================================================= */
export const mockSalesService = {
  getSales: async (filters = {}) => {
    await new Promise(r => setTimeout(r, 200));
    let sales = load(KEYS.SALES, INITIAL_SALES);

    if (filters.store_id) {
      sales = sales.filter(s => Number(s.store_id) === Number(filters.store_id));
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      sales = sales.filter(s => 
        s.id.toLowerCase().includes(q) ||
        s.medicine_name.toLowerCase().includes(q) ||
        (s.customer_name && s.customer_name.toLowerCase().includes(q))
      );
    }

    if (filters.date) {
      sales = sales.filter(s => s.sale_date.startsWith(filters.date));
    }

    return [...sales].sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date));
  },

  createSale: async (salePayload) => {
    // salePayload: { store_id, items: [{ medicine_id, quantity, unit_price }], customer_name, customer_phone, payment_method }
    await new Promise(r => setTimeout(r, 350));
    const { store_id, items, customer_name, customer_phone, payment_method } = salePayload;

    if (!store_id) throw new Error("Store ID is required for placing a sale.");
    if (!items || items.length === 0) throw new Error("Cart is empty.");

    const storeInvs = load(KEYS.STORE_INVENTORY, generateStoreInventories());
    const meds = load(KEYS.MEDICINES, INITIAL_MEDICINES);
    const medMap = new Map(meds.map(m => [m.id, m]));
    const stores = load(KEYS.STORES, INITIAL_STORES);
    const store = stores.find(s => Number(s.id) === Number(store_id)) || { name: `Store #${store_id}` };

    const salesList = load(KEYS.SALES, INITIAL_SALES);
    const refillJobs = load(KEYS.REFILL_JOBS, INITIAL_REFILL_JOBS);
    const notifications = load(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);

    const createdSales = [];
    const createdJobs = [];

    for (const item of items) {
      const med = medMap.get(item.medicine_id) || { name: item.medicine_id, unit_price: item.unit_price };
      const invRecord = storeInvs.find(inv => Number(inv.store_id) === Number(store_id) && inv.medicine_id === item.medicine_id);

      if (!invRecord || invRecord.quantity < item.quantity) {
        throw new Error(`Insufficient stock for ${med.name}. Available: ${invRecord ? invRecord.quantity : 0}`);
      }

      // 1. Deduct Store Inventory
      invRecord.quantity -= item.quantity;
      if (invRecord.quantity === 0) invRecord.status = "OUT_OF_STOCK";
      else if (invRecord.quantity <= invRecord.min_stock_level) invRecord.status = "LOW_STOCK";
      else invRecord.status = "IN_STOCK";

      // 2. Generate Sale Record
      const saleId = `SALE-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
      const jobId = `JOB-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;

      const saleRecord = {
        id: saleId,
        store_id: Number(store_id),
        store_name: store.name,
        medicine_id: item.medicine_id,
        medicine_name: med.name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_amount: item.quantity * item.unit_price,
        payment_method: payment_method || "CASH",
        customer_name: customer_name || "Walk-in Patient",
        customer_phone: customer_phone || "N/A",
        sale_date: new Date().toISOString(),
        refill_job_id: jobId
      };
      salesList.unshift(saleRecord);
      createdSales.push(saleRecord);

      // 3. Generate Refill Job with status = 'pending'
      const jobRecord = {
        id: jobId,
        sale_id: saleId,
        store_id: Number(store_id),
        store_name: store.name,
        medicine_id: item.medicine_id,
        medicine_name: med.name,
        quantity_sold: item.quantity,
        status: "pending",
        attempts: 1,
        error_message: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      refillJobs.unshift(jobRecord);
      createdJobs.push(jobRecord);

    }

    // Persist changes
    save(KEYS.STORE_INVENTORY, storeInvs);
    save(KEYS.SALES, salesList);
    save(KEYS.REFILL_JOBS, refillJobs);

    // Add immediate sale notification
    notifications.unshift({
      id: Date.now(),
      type: "NEW_REFILL",
      title: "Sale Processed",
      message: `Sale ${createdSales[0].id} processed. Created ${createdJobs.length} pending refill job(s).`,
      timestamp: "Just now",
      link: "/refills",
      is_read: false
    });
    save(KEYS.NOTIFICATIONS, notifications);

    return {
      success: true,
      sales: createdSales,
      jobs: createdJobs
    };
  }
};

/* =========================================================
   REFILL JOBS SERVICE & RETRY API
========================================================= */
export const mockRefillService = {
  getJobs: async (filters = {}) => {
    await new Promise(r => setTimeout(r, 200));
    let jobs = load(KEYS.REFILL_JOBS, INITIAL_REFILL_JOBS);
    const decisions = load(KEYS.REFILL_DECISIONS, INITIAL_REFILL_DECISIONS);

    if (filters.store_id) {
      jobs = jobs.filter(j => Number(j.store_id) === Number(filters.store_id));
    }

    if (filters.status && filters.status !== 'ALL') {
      jobs = jobs.filter(j => j.status === filters.status);
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      jobs = jobs.filter(j => 
        j.id.toLowerCase().includes(q) ||
        j.medicine_name.toLowerCase().includes(q) ||
        (j.store_name && j.store_name.toLowerCase().includes(q))
      );
    }

    // Attach decisions
    return jobs.map(j => ({
      ...j,
      decisions: decisions[j.id] || null
    }));
  },

  getJobById: async (jobId) => {
    await new Promise(r => setTimeout(r, 150));
    const jobs = load(KEYS.REFILL_JOBS, INITIAL_REFILL_JOBS);
    const decisions = load(KEYS.REFILL_DECISIONS, INITIAL_REFILL_DECISIONS);
    const job = jobs.find(j => j.id === jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    return {
      ...job,
      decisions: decisions[job.id] || null
    };
  },

  // Retry only returns the failed job to pending; it does not run agents.
  retryJob: async (jobId) => {
    await new Promise(r => setTimeout(r, 350));
    const jobs = load(KEYS.REFILL_JOBS, INITIAL_REFILL_JOBS);
    const job = jobs.find(j => j.id === jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    // Business Rules:
    // 1. Status changes to 'pending'
    // 2. Increments attempts
    // 3. Clear last error
    // 4. The user can later start evaluation from the recommendations page
    job.status = "pending";
    job.attempts = (job.attempts || 1) + 1;
    job.error_message = null;
    job.updated_at = new Date().toISOString();
    save(KEYS.REFILL_JOBS, jobs);

    notifyJobListeners(job, null);

    return {
      success: true,
      message: `Job ${jobId} returned to pending (Attempt #${job.attempts}).`,
      job
    };
  }
};

/* =========================================================
   USER & STORE MANAGEMENT (MANAGER ONLY)
========================================================= */
export const mockUserService = {
  getUsers: async () => {
    await new Promise(r => setTimeout(r, 200));
    return load(KEYS.USERS, INITIAL_USERS);
  },

  createUser: async (userData) => {
    await new Promise(r => setTimeout(r, 300));
    const users = load(KEYS.USERS, INITIAL_USERS);
    const exists = users.some(u => u.username.toLowerCase() === userData.username.trim().toLowerCase());
    if (exists) {
      throw new Error(`Username "${userData.username}" is already in use.`);
    }

    const newUser = {
      id: users.length + 1,
      ...userData,
      status: userData.status || "ACTIVE",
      created_at: new Date().toISOString()
    };
    users.push(newUser);
    save(KEYS.USERS, users);
    return newUser;
  },

  updateUser: async (id, data) => {
    await new Promise(r => setTimeout(r, 250));
    const users = load(KEYS.USERS, INITIAL_USERS);
    const idx = users.findIndex(u => u.id === Number(id));
    if (idx === -1) throw new Error("User not found");

    users[idx] = { ...users[idx], ...data };
    save(KEYS.USERS, users);
    return users[idx];
  },

  toggleUserStatus: async (id) => {
    await new Promise(r => setTimeout(r, 200));
    const users = load(KEYS.USERS, INITIAL_USERS);
    const user = users.find(u => u.id === Number(id));
    if (!user) throw new Error("User not found");

    user.status = user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    save(KEYS.USERS, users);
    return user;
  }
};

export const mockStoreService = {
  getStores: async () => {
    await new Promise(r => setTimeout(r, 200));
    return load(KEYS.STORES, INITIAL_STORES);
  },

  getStoreById: async (id) => {
    await new Promise(r => setTimeout(r, 150));
    const stores = load(KEYS.STORES, INITIAL_STORES);
    const store = stores.find(s => Number(s.id) === Number(id));
    if (!store) throw new Error("Store not found");
    return store;
  },

  updateStore: async (id, data) => {
    await new Promise(r => setTimeout(r, 250));
    const stores = load(KEYS.STORES, INITIAL_STORES);
    const idx = stores.findIndex(s => Number(s.id) === Number(id));
    if (idx === -1) throw new Error("Store not found");

    stores[idx] = { ...stores[idx], ...data };
    save(KEYS.STORES, stores);
    return stores[idx];
  }
};

/* =========================================================
   NOTIFICATIONS SERVICE
========================================================= */
export const mockNotificationService = {
  getNotifications: async () => {
    await new Promise(r => setTimeout(r, 150));
    return load(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
  },

  markAsRead: async (id) => {
    const notifs = load(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const target = notifs.find(n => n.id === id);
    if (target) {
      target.is_read = true;
      save(KEYS.NOTIFICATIONS, notifs);
    }
    return target;
  },

  markAllAsRead: async () => {
    const notifs = load(KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    notifs.forEach(n => n.is_read = true);
    save(KEYS.NOTIFICATIONS, notifs);
    return notifs;
  }
};
