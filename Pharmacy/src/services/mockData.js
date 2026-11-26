// Initial Seed Data for Pharmacy Refill & Inventory System

export const INITIAL_USERS = [
  {
    id: 1,
    username: "m1",
    name: "Dr. Evelyn Reed (Chief Pharmacist)",
    email: "evelyn.reed@pharmarefill.com",
    role: "MANAGER",
    store_id: null,
    store_name: null,
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-10T08:00:00Z"
  },
  // 10 Store Accounts: s1 to s10
  {
    id: 2,
    username: "s1",
    name: "Alex Martinez (Store 1 Lead)",
    email: "store1@pharmarefill.com",
    role: "STORE",
    store_id: 1,
    store_name: "Metro Health Pharmacy #1 (Downtown)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 3,
    username: "s2",
    name: "Sarah Chen (Store 2 Lead)",
    email: "store2@pharmarefill.com",
    role: "STORE",
    store_id: 2,
    store_name: "Green Valley Pharmacy #2 (Westside)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 4,
    username: "s3",
    name: "David Kim (Store 3 Lead)",
    email: "store3@pharmarefill.com",
    role: "STORE",
    store_id: 3,
    store_name: "Apex Medical Pharmacy #3 (Uptown)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 5,
    username: "s4",
    name: "Rachel Patel (Store 4 Lead)",
    email: "store4@pharmarefill.com",
    role: "STORE",
    store_id: 4,
    store_name: "Sunrise Community Pharmacy #4 (Suburbs)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 6,
    username: "s5",
    name: "James Wilson (Store 5 Lead)",
    email: "store5@pharmarefill.com",
    role: "STORE",
    store_id: 5,
    store_name: "City Center Pharmacy #5 (Midtown)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 7,
    username: "s6",
    name: "Elena Rostova (Store 6 Lead)",
    email: "store6@pharmarefill.com",
    role: "STORE",
    store_id: 6,
    store_name: "Eastside Wellness Pharmacy #6 (East)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 8,
    username: "s7",
    name: "Marcus Vance (Store 7 Lead)",
    email: "store7@pharmarefill.com",
    role: "STORE",
    store_id: 7,
    store_name: "Oakridge Pharmacy #7 (North)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 9,
    username: "s8",
    name: "Priya Sharma (Store 8 Lead)",
    email: "store8@pharmarefill.com",
    role: "STORE",
    store_id: 8,
    store_name: "Bayside Health Pharmacy #8 (Marina)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 10,
    username: "s9",
    name: "Lucas Meyer (Store 9 Lead)",
    email: "store9@pharmarefill.com",
    role: "STORE",
    store_id: 9,
    store_name: "Highland Care Pharmacy #9 (Heights)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  {
    id: 11,
    username: "s10",
    name: "Chloe Dupont (Store 10 Lead)",
    email: "store10@pharmarefill.com",
    role: "STORE",
    store_id: 10,
    store_name: "Harbor Point Pharmacy #10 (Bay)",
    warehouse_id: null,
    warehouse_name: null,
    status: "ACTIVE",
    created_at: "2026-01-15T09:00:00Z"
  },
  // Warehouse Accounts: w1 and w2
  {
    id: 12,
    username: "w1",
    name: "Thomas Bailey (Warehouse 1 Supervisor)",
    email: "warehouse1@pharmarefill.com",
    role: "WAREHOUSE",
    store_id: null,
    store_name: null,
    warehouse_id: 1,
    warehouse_name: "Central Distribution Hub #1 (North Metro)",
    status: "ACTIVE",
    created_at: "2026-01-05T07:00:00Z"
  },
  {
    id: 13,
    username: "w2",
    name: "Grace Hopper (Warehouse 2 Supervisor)",
    email: "warehouse2@pharmarefill.com",
    role: "WAREHOUSE",
    store_id: null,
    store_name: null,
    warehouse_id: 2,
    warehouse_name: "Regional Logistics Depot #2 (South Valley)",
    status: "ACTIVE",
    created_at: "2026-01-05T07:00:00Z"
  }
];

export const INITIAL_STORES = [
  { id: 1, code: "S1", name: "Metro Health Pharmacy #1", address: "101 Grand Ave, Downtown", phone: "+1 (555) 101-0001", manager_name: "Alex Martinez", active_medicines: 24, daily_target: 2500 },
  { id: 2, code: "S2", name: "Green Valley Pharmacy #2", address: "450 West Blvd, Westside", phone: "+1 (555) 101-0002", manager_name: "Sarah Chen", active_medicines: 24, daily_target: 2200 },
  { id: 3, code: "S3", name: "Apex Medical Pharmacy #3", address: "789 High Street, Uptown", phone: "+1 (555) 101-0003", manager_name: "David Kim", active_medicines: 24, daily_target: 2800 },
  { id: 4, code: "S4", name: "Sunrise Community Pharmacy #4", address: "302 Meadow Lane, Suburbs", phone: "+1 (555) 101-0004", manager_name: "Rachel Patel", active_medicines: 24, daily_target: 1900 },
  { id: 5, code: "S5", name: "City Center Pharmacy #5", address: "555 Market Square, Midtown", phone: "+1 (555) 101-0005", manager_name: "James Wilson", active_medicines: 24, daily_target: 3100 },
  { id: 6, code: "S6", name: "Eastside Wellness Pharmacy #6", address: "214 Sunrise Way, Eastside", phone: "+1 (555) 101-0006", manager_name: "Elena Rostova", active_medicines: 24, daily_target: 2000 },
  { id: 7, code: "S7", name: "Oakridge Pharmacy #7", address: "89 Forest Rd, North District", phone: "+1 (555) 101-0007", manager_name: "Marcus Vance", active_medicines: 24, daily_target: 1800 },
  { id: 8, code: "S8", name: "Bayside Health Pharmacy #8", address: "12 Harbor View, Marina", phone: "+1 (555) 101-0008", manager_name: "Priya Sharma", active_medicines: 24, daily_target: 2400 },
  { id: 9, code: "S9", name: "Highland Care Pharmacy #9", address: "640 Peak Summit, Heights", phone: "+1 (555) 101-0009", manager_name: "Lucas Meyer", active_medicines: 24, daily_target: 2100 },
  { id: 10, code: "S10", name: "Harbor Point Pharmacy #10", address: "900 Ocean Blvd, Bay Area", phone: "+1 (555) 101-0010", manager_name: "Chloe Dupont", active_medicines: 24, daily_target: 2300 }
];

export const INITIAL_WAREHOUSES = [
  { id: 1, code: "W1", name: "Central Distribution Hub #1", address: "900 Industrial Parkway, North Metro", capacity_sqft: 75000, contact_phone: "+1 (555) 900-1111", supervisor_name: "Thomas Bailey", total_stock: 45200 },
  { id: 2, code: "W2", name: "Regional Logistics Depot #2", address: "140 Logistics Corridor, South Valley", capacity_sqft: 50000, contact_phone: "+1 (555) 900-2222", supervisor_name: "Grace Hopper", total_stock: 32800 }
];

export const INITIAL_MEDICINES = [
  { id: "MED-001", name: "Amoxicillin Trihydrate", generic_name: "Amoxicillin", category: "Antibiotics", manufacturer: "Pfizer Bioscience", dosage_form: "Capsule", strength: "500 mg", unit_price: 14.50, reorder_level: 30, expiry_date: "2027-08-15" },
  { id: "MED-002", name: "Azithromycin USP", generic_name: "Azithromycin", category: "Antibiotics", manufacturer: "Teva Pharma", dosage_form: "Tablet", strength: "250 mg", unit_price: 22.00, reorder_level: 25, expiry_date: "2027-11-20" },
  { id: "MED-003", name: "Atorvastatin Calcium", generic_name: "Atorvastatin", category: "Cardiovascular", manufacturer: "Viatris Labs", dosage_form: "Tablet", strength: "20 mg", unit_price: 18.75, reorder_level: 40, expiry_date: "2028-02-10" },
  { id: "MED-004", name: "Metformin Hydrochloride", generic_name: "Metformin", category: "Diabetes", manufacturer: "Merck Healthcare", dosage_form: "Tablet", strength: "850 mg", unit_price: 12.00, reorder_level: 50, expiry_date: "2028-04-12" },
  { id: "MED-005", name: "Lisinopril Dihydrate", generic_name: "Lisinopril", category: "Cardiovascular", manufacturer: "AstraZeneca", dosage_form: "Tablet", strength: "10 mg", unit_price: 15.20, reorder_level: 35, expiry_date: "2027-09-30" },
  { id: "MED-006", name: "Omeprazole Delayed-Release", generic_name: "Omeprazole", category: "Gastrointestinal", manufacturer: "Novartis AG", dosage_form: "Capsule", strength: "20 mg", unit_price: 16.80, reorder_level: 40, expiry_date: "2027-12-05" },
  { id: "MED-007", name: "Ibuprofen Extra Strength", generic_name: "Ibuprofen", category: "Analgesics", manufacturer: "Johnson & Johnson", dosage_form: "Tablet", strength: "400 mg", unit_price: 8.50, reorder_level: 60, expiry_date: "2028-05-18" },
  { id: "MED-008", name: "Paracetamol Infusion / Tab", generic_name: "Acetaminophen", category: "Analgesics", manufacturer: "GSK Healthcare", dosage_form: "Tablet", strength: "500 mg", unit_price: 6.25, reorder_level: 80, expiry_date: "2028-06-25" },
  { id: "MED-009", name: "Salbutamol Inhaler CFC-Free", generic_name: "Albuterol", category: "Respiratory", manufacturer: "GSK Respiratory", dosage_form: "Inhaler", strength: "100 mcg", unit_price: 35.00, reorder_level: 20, expiry_date: "2027-10-14" },
  { id: "MED-010", name: "Montelukast Sodium", generic_name: "Montelukast", category: "Respiratory", manufacturer: "Organon & Co", dosage_form: "Tablet", strength: "10 mg", unit_price: 24.50, reorder_level: 25, expiry_date: "2027-07-22" },
  { id: "MED-011", name: "Sertraline Hydrochloride", generic_name: "Sertraline", category: "Neurology", manufacturer: "Pfizer Bioscience", dosage_form: "Tablet", strength: "50 mg", unit_price: 29.00, reorder_level: 30, expiry_date: "2028-01-19" },
  { id: "MED-012", name: "Escitalopram Oxalate", generic_name: "Escitalopram", category: "Neurology", manufacturer: "Lundbeck Pharma", dosage_form: "Tablet", strength: "10 mg", unit_price: 26.50, reorder_level: 25, expiry_date: "2027-10-08" },
  { id: "MED-013", name: "Hydrocortisone Topical Cream", generic_name: "Hydrocortisone", category: "Dermatology", manufacturer: "Bayer AG", dosage_form: "Ointment", strength: "1% w/w", unit_price: 11.40, reorder_level: 35, expiry_date: "2027-06-15" },
  { id: "MED-014", name: "Clotrimazole Topical Sol.", generic_name: "Clotrimazole", category: "Dermatology", manufacturer: "Bayer Healthcare", dosage_form: "Ointment", strength: "1% w/w", unit_price: 9.80, reorder_level: 30, expiry_date: "2027-09-01" },
  { id: "MED-015", name: "Ciprofloxacin Eye Drops", generic_name: "Ciprofloxacin", category: "Antibiotics", manufacturer: "Alcon Laboratories", dosage_form: "Drops", strength: "0.3% w/v", unit_price: 19.50, reorder_level: 20, expiry_date: "2027-04-10" },
  { id: "MED-016", name: "Gliclazide Modified Release", generic_name: "Gliclazide", category: "Diabetes", manufacturer: "Servier Labs", dosage_form: "Tablet", strength: "60 mg", unit_price: 21.30, reorder_level: 30, expiry_date: "2027-12-18" },
  { id: "MED-017", name: "Pantoprazole Sodium Gastro", generic_name: "Pantoprazole", category: "Gastrointestinal", manufacturer: "Takeda Pharma", dosage_form: "Tablet", strength: "40 mg", unit_price: 17.00, reorder_level: 35, expiry_date: "2028-03-30" },
  { id: "MED-018", name: "Amlodipine Besylate", generic_name: "Amlodipine", category: "Cardiovascular", manufacturer: "Norvasc / Pfizer", dosage_form: "Tablet", strength: "5 mg", unit_price: 13.90, reorder_level: 45, expiry_date: "2028-05-02" },
  { id: "MED-019", name: "Cetirizine Hydrochloride", generic_name: "Cetirizine", category: "Respiratory", manufacturer: "UCB Pharma", dosage_form: "Tablet", strength: "10 mg", unit_price: 10.50, reorder_level: 50, expiry_date: "2028-07-15" },
  { id: "MED-020", name: "Tramadol Hydrochloride", generic_name: "Tramadol", category: "Analgesics", manufacturer: "Grünenthal", dosage_form: "Capsule", strength: "50 mg", unit_price: 32.00, reorder_level: 15, expiry_date: "2027-05-12" }
];

// Helper to seed store inventories for each of the 10 stores
export const generateStoreInventories = () => {
  const storeInventories = [];
  let idCounter = 1;

  for (let storeId = 1; storeId <= 10; storeId++) {
    INITIAL_MEDICINES.forEach((med, index) => {
      // Create interesting variance: some stores have low stock on specific medicines
      const isStore3 = storeId === 3;
      const isStore1 = storeId === 1;
      let qty = 45 + ((storeId * 7 + index * 11) % 55);
      
      // Make certain items deliberately low to demonstrate refill triggers & alerts
      if (isStore3 && (med.id === "MED-001" || med.id === "MED-004" || med.id === "MED-007")) {
        qty = 8; // Low stock!
      } else if (isStore1 && (med.id === "MED-003" || med.id === "MED-009")) {
        qty = 6; // Low stock!
      } else if (storeId === 5 && med.id === "MED-002") {
        qty = 0; // Out of stock!
      }

      let status = "IN_STOCK";
      if (qty <= 0) {
        status = "OUT_OF_STOCK";
      } else if (qty <= med.reorder_level) {
        status = "LOW_STOCK";
      }

      storeInventories.push({
        id: idCounter++,
        store_id: storeId,
        medicine_id: med.id,
        quantity: qty,
        min_stock_level: med.reorder_level,
        max_stock_level: med.reorder_level * 4,
        unit_price: med.unit_price,
        status: status,
        last_restocked_at: "2026-02-01T10:00:00Z"
      });
    });
  }
  return storeInventories;
};

// Helper to seed warehouse inventories (warehouses 1 and 2)
export const generateWarehouseInventories = () => {
  const whInventories = [];
  let idCounter = 1;

  [1, 2].forEach(whId => {
    INITIAL_MEDICINES.forEach((med, index) => {
      let qty = whId === 1 ? 1200 + index * 85 : 850 + index * 60;
      // Let's have MED-020 have tight stock in warehouse 2 for decision illustration
      if (whId === 2 && med.id === "MED-020") {
        qty = 15;
      }
      whInventories.push({
        id: idCounter++,
        warehouse_id: whId,
        medicine_id: med.id,
        quantity: qty,
        min_stock_level: 200,
        reserved_quantity: 40,
        status: qty < 200 ? "LOW_STOCK" : "ADEQUATE",
        last_updated: "2026-02-14T08:30:00Z"
      });
    });
  });

  return whInventories;
};

export const INITIAL_SALES = [
  {
    id: "SALE-1001",
    store_id: 3,
    medicine_id: "MED-001",
    medicine_name: "Amoxicillin Trihydrate",
    quantity: 12,
    unit_price: 14.50,
    total_amount: 174.00,
    payment_method: "CARD",
    customer_name: "Robert Downey",
    customer_phone: "+1 555-0192",
    sale_date: "2026-02-20T10:15:00Z",
    refill_job_id: "JOB-501"
  },
  {
    id: "SALE-1002",
    store_id: 3,
    medicine_id: "MED-004",
    medicine_name: "Metformin Hydrochloride",
    quantity: 25,
    unit_price: 12.00,
    total_amount: 300.00,
    payment_method: "INSURANCE",
    customer_name: "Maria Gonzales",
    customer_phone: "+1 555-0284",
    sale_date: "2026-02-21T11:45:00Z",
    refill_job_id: "JOB-502"
  },
  {
    id: "SALE-1003",
    store_id: 1,
    medicine_id: "MED-003",
    medicine_name: "Atorvastatin Calcium",
    quantity: 15,
    unit_price: 18.75,
    total_amount: 281.25,
    payment_method: "CASH",
    customer_name: "Alan Turing",
    customer_phone: "+1 555-0371",
    sale_date: "2026-02-22T09:30:00Z",
    refill_job_id: "JOB-503"
  },
  {
    id: "SALE-1004",
    store_id: 2,
    medicine_id: "MED-007",
    medicine_name: "Ibuprofen Extra Strength",
    quantity: 10,
    unit_price: 8.50,
    total_amount: 85.00,
    payment_method: "UPI",
    customer_name: "John Krasinski",
    customer_phone: "+1 555-0482",
    sale_date: "2026-02-23T14:20:00Z",
    refill_job_id: "JOB-504"
  },
  {
    id: "SALE-1005",
    store_id: 3,
    medicine_id: "MED-020",
    medicine_name: "Tramadol Hydrochloride",
    quantity: 5,
    unit_price: 32.00,
    total_amount: 160.00,
    payment_method: "CARD",
    customer_name: "Emma Watson",
    customer_phone: "+1 555-0593",
    sale_date: "2026-02-24T16:05:00Z",
    refill_job_id: "JOB-505"
  }
];

export const INITIAL_REFILL_JOBS = [
  {
    id: "JOB-501",
    sale_id: "SALE-1001",
    store_id: 3,
    store_name: "Apex Medical Pharmacy #3",
    medicine_id: "MED-001",
    medicine_name: "Amoxicillin Trihydrate",
    quantity_sold: 12,
    status: "success",
    attempts: 1,
    error_message: null,
    created_at: "2026-02-20T10:15:02Z",
    updated_at: "2026-02-20T10:15:06Z"
  },
  {
    id: "JOB-502",
    sale_id: "SALE-1002",
    store_id: 3,
    store_name: "Apex Medical Pharmacy #3",
    medicine_id: "MED-004",
    medicine_name: "Metformin Hydrochloride",
    quantity_sold: 25,
    status: "success",
    attempts: 1,
    error_message: null,
    created_at: "2026-02-21T11:45:02Z",
    updated_at: "2026-02-21T11:45:07Z"
  },
  {
    id: "JOB-503",
    sale_id: "SALE-1003",
    store_id: 1,
    store_name: "Metro Health Pharmacy #1",
    medicine_id: "MED-003",
    medicine_name: "Atorvastatin Calcium",
    quantity_sold: 15,
    status: "success",
    attempts: 1,
    error_message: null,
    created_at: "2026-02-22T09:30:03Z",
    updated_at: "2026-02-22T09:30:08Z"
  },
  {
    id: "JOB-504",
    sale_id: "SALE-1004",
    store_id: 2,
    store_name: "Green Valley Pharmacy #2",
    medicine_id: "MED-007",
    medicine_name: "Ibuprofen Extra Strength",
    quantity_sold: 10,
    status: "success",
    attempts: 1,
    error_message: null,
    created_at: "2026-02-23T14:20:02Z",
    updated_at: "2026-02-23T14:20:07Z"
  },
  {
    id: "JOB-505",
    sale_id: "SALE-1005",
    store_id: 3,
    store_name: "Apex Medical Pharmacy #3",
    medicine_id: "MED-020",
    medicine_name: "Tramadol Hydrochloride",
    quantity_sold: 5,
    status: "failed",
    attempts: 2,
    error_message: "Warehouse Agent MCP error: Regional Logistics Depot #2 reported insufficient unreserved stock (available: 8, required: 25). Timed out on alternative route dispatch.",
    created_at: "2026-02-24T16:05:03Z",
    updated_at: "2026-02-24T16:05:12Z"
  }
];

export const INITIAL_REFILL_DECISIONS = {
  "JOB-501": {
    job_id: "JOB-501",
    store_agent_decision: {
      refill_needed: true,
      recommended_quantity: 60,
      urgency: "HIGH",
      reasoning: "Store remaining stock (18 units) dropped below minimum safety threshold (30 units). Recent sales velocity indicates stockout within 48 hours.",
      evaluated_at: "2026-02-20T10:15:04Z"
    },
    warehouse_agent_decision: {
      replenishment_possible: true,
      available_warehouse_stock: 1250,
      recommended_quantity: 60,
      allocated_quantity: 60,
      target_warehouse_id: 1,
      target_warehouse_name: "Central Distribution Hub #1",
      reasoning: "Central Warehouse Hub #1 has adequate stock (1,250 units on hand). Transfer job queued for morning route dispatch.",
      evaluated_at: "2026-02-20T10:15:06Z"
    },
    final_status: "APPROVED",
    dispatch_status: "IN_TRANSIT"
  },
  "JOB-502": {
    job_id: "JOB-502",
    store_agent_decision: {
      refill_needed: true,
      recommended_quantity: 80,
      urgency: "MEDIUM",
      reasoning: "Sale of 25 units decreased balance to 22 units against reorder level of 50. Replenishment batch of 80 units recommended for 14-day supply.",
      evaluated_at: "2026-02-21T11:45:05Z"
    },
    warehouse_agent_decision: {
      replenishment_possible: true,
      available_warehouse_stock: 1480,
      recommended_quantity: 80,
      allocated_quantity: 80,
      target_warehouse_id: 1,
      target_warehouse_name: "Central Distribution Hub #1",
      reasoning: "Stock verified and allocated in Bay 4. Ready for container packing.",
      evaluated_at: "2026-02-21T11:45:07Z"
    },
    final_status: "APPROVED",
    dispatch_status: "DELIVERED"
  },
  "JOB-503": {
    job_id: "JOB-503",
    store_agent_decision: {
      refill_needed: true,
      recommended_quantity: 50,
      urgency: "HIGH",
      reasoning: "Store 1 stock reduced to 11 units. Safety margin breached.",
      evaluated_at: "2026-02-22T09:30:05Z"
    },
    warehouse_agent_decision: {
      replenishment_possible: true,
      available_warehouse_stock: 1350,
      recommended_quantity: 50,
      allocated_quantity: 50,
      target_warehouse_id: 1,
      target_warehouse_name: "Central Distribution Hub #1",
      reasoning: "Allocated 50 units from Central Hub North.",
      evaluated_at: "2026-02-22T09:30:08Z"
    },
    final_status: "APPROVED",
    dispatch_status: "DISPATCHED"
  },
  "JOB-504": {
    job_id: "JOB-504",
    store_agent_decision: {
      refill_needed: false,
      recommended_quantity: 0,
      urgency: "LOW",
      reasoning: "Remaining inventory (85 units) is comfortably above safety reorder level (60 units). No replenishment action required.",
      evaluated_at: "2026-02-23T14:20:05Z"
    },
    warehouse_agent_decision: {
      replenishment_possible: true,
      available_warehouse_stock: 1600,
      recommended_quantity: 0,
      allocated_quantity: 0,
      target_warehouse_id: 1,
      target_warehouse_name: "Central Distribution Hub #1",
      reasoning: "Store Agent signaled no refill required. Warehouse on standby.",
      evaluated_at: "2026-02-23T14:20:07Z"
    },
    final_status: "COMPLETED_NO_REFILL_NEEDED",
    dispatch_status: "NONE"
  },
  "JOB-505": {
    job_id: "JOB-505",
    store_agent_decision: {
      refill_needed: true,
      recommended_quantity: 25,
      urgency: "HIGH",
      reasoning: "Controlled substance schedule balance low (4 units remaining). Reorder recommendation issued.",
      evaluated_at: "2026-02-24T16:05:06Z"
    },
    warehouse_agent_decision: {
      replenishment_possible: false,
      available_warehouse_stock: 8,
      recommended_quantity: 25,
      allocated_quantity: 0,
      target_warehouse_id: 2,
      target_warehouse_name: "Regional Logistics Depot #2",
      reasoning: "Insufficient unreserved inventory in Southern Depot. Secondary hub routing timed out.",
      evaluated_at: "2026-02-24T16:05:11Z"
    },
    final_status: "REJECTED",
    dispatch_status: "FAILED"
  }
};

export const INITIAL_NOTIFICATIONS = [
  {
    id: 1,
    type: "LOW_STOCK",
    title: "Critical Low Stock Alert",
    message: "Amoxicillin Trihydrate at Apex Medical Pharmacy #3 has only 8 units left (below reorder level 30).",
    timestamp: "10 minutes ago",
    link: "/inventory",
    is_read: false
  },
  {
    id: 2,
    type: "JOB_FAILED",
    title: "Refill Evaluation Failed",
    message: "Refill Job JOB-505 failed: Warehouse Depot #2 has insufficient stock for Tramadol.",
    timestamp: "25 minutes ago",
    link: "/refills/failed",
    is_read: false
  },
  {
    id: 3,
    type: "AGENT_SUCCESS",
    title: "AI Refill Replenishment Approved",
    message: "Store Agent and Warehouse Agent approved 60 units of Amoxicillin for JOB-501.",
    timestamp: "1 hour ago",
    link: "/refills",
    is_read: true
  },
  {
    id: 4,
    type: "NEW_REFILL",
    title: "New Automated Refill Job Created",
    message: "Sale SALE-1002 triggered LangGraph refill evaluation for Metformin Hydrochloride.",
    timestamp: "2 hours ago",
    link: "/refills",
    is_read: true
  }
];
