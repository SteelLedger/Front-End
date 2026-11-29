import { POST, GET, PUT, DELETE, UPLOAD } from "./axiosInstance";

export const login = (data) => {
  return POST(`/auth/login`, data);
};

// { currentPassword, newPassword } for whoever the token belongs to. 400s if
// the current password is wrong or the new one matches the old.
export const changePassword = (data) => {
  return PUT(`/auth/change-password`, data);
};

/* --------------------------- Password reset flow --------------------------- */
// Three unauthenticated steps: email -> OTP -> new password.

// { email }. Emails a 6-digit OTP valid for 10 minutes; 404 if no such user.
export const forgotPassword = (data) => {
  return POST(`/auth/forgot-password`, data);
};

// { email, otp } -> { resetToken } valid for 15 minutes. 400 on a wrong,
// expired, or too-often-retried code.
export const verifyOtp = (data) => {
  return POST(`/auth/verify-otp`, data);
};

// { email, resetToken, newPassword }.
export const resetPassword = (data) => {
  return POST(`/auth/reset-password`, data);
};

/* ------------------------------- Maintenance ------------------------------- */

/**
 * Whether the whole system is down for maintenance: `{ isEnabled, message,
 * enabledAt, updatedBy }`.
 *
 * The only PUBLIC endpoint the client calls — it declares no security at all,
 * takes no organization header, and stays reachable while maintenance is on
 * (which is the point: everything else is expected to refuse). Read-only here;
 * turning maintenance on/off is PUT /maintenance, which this app doesn't do.
 */
export const GetMaintenanceStatus = () => {
  return GET(`/maintenance/status`);
};

/* ------------------------------ Organizations ------------------------------ */

/**
 * The tenants this account can work in, for the org switcher. One of the few
 * authenticated endpoints that does NOT take `X-Organization-Id` — it is what
 * decides which organization the rest of the app is scoped to.
 *
 * The switcher wants every organization in one go rather than a page at a
 * time, so callers pass the API's maximum limit (100).
 */
export const GetOrganizations = ({
  search,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/organizations${q ? `?${q}` : ""}`);
};

/* ------------------------------- Action logs ------------------------------- */

/**
 * Audit trail of who did what. Admin-only — a non-admin token gets 403 — and
 * the backend expires entries after 30 days via a TTL index. `action` and
 * `resourceType` accept "all", which is sent as no filter at all. Sorting is
 * newest-first by default; only the direction is adjustable.
 */
export const GetActionLogs = ({
  search,
  actorId,
  action,
  resourceType,
  fromDate,
  toDate,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (actorId) qs.append("actorId", actorId);
  if (action && action !== "all") qs.append("action", action);
  if (resourceType && resourceType !== "all")
    qs.append("resourceType", resourceType);
  // Inclusive DD/MM/YYYY range.
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/action-logs${q ? `?${q}` : ""}`);
};

/* ---------------------------- Users / members ------------------------------ */

/**
 * Team members. Every /users endpoint is admin-only — a non-admin token gets
 * 403 — so gate the UI on the caller's role before hitting these.
 * `role` is admin|user, `invitationStatus` is pending|accepted; both accept
 * "all", which is sent as no filter at all.
 */
export const GetUsers = ({
  search,
  role,
  invitationStatus,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (role && role !== "all") qs.append("role", role);
  if (invitationStatus && invitationStatus !== "all")
    qs.append("invitationStatus", invitationStatus);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/users${q ? `?${q}` : ""}`);
};

// Invite a member: { email, role }. The backend generates a temporary password
// and emails it, so there's no password field on this side.
export const inviteUser = (data) => {
  return POST(`/users`, data);
};

// Email and/or role. The API refuses to change your own role or demote the
// last admin — both come back as a 400 with a message worth surfacing.
export const updateUser = (id, data) => {
  return PUT(`/users/${id}`, data);
};

// Soft delete. Refused for yourself and for the last admin.
export const DeleteUser = (id) => {
  return DELETE(`/users/${id}`);
};

// New temporary password, re-emailed. Only valid while the invite is pending.
export const resendUserInvite = (id) => {
  return POST(`/users/${id}/resend-invite`);
};

export const GetAllCountryList = () => {
  return GET(`/location/countries`);
};
export const GetAllStateListByCountryId = (countryId) => {
  return GET(`/location/countries/${countryId}/states`);
};

/**
 * Parties list query. `filter` is an array whose values are repeated in the
 * query string (e.g. ?filter=active&filter=to_receive), matching the backend.
 */
export const GetParties = ({
  search,
  filter,
  fromDate,
  toDate,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (Array.isArray(filter)) {
    filter.forEach((f) => f && f !== "all" && qs.append("filter", f));
  }
  // Inclusive DD/MM/YYYY range over the party's createdAt.
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/parties${q ? `?${q}` : ""}`);
};

export const getPartyById = (id) => {
  return GET(`/parties/${id}`);
};

export const createParty = (data) => {
  return POST(`/parties`, data);
};

export const updateParty = (id, data) => {
  return PUT(`/parties/${id}`, data);
};

export const DeleteParty = (deleteId) => {
  return DELETE(`/parties/${deleteId}`);
};

/**
 * Bulk-import parties from a CSV. Takes the raw File and answers 202 — the
 * rows are processed asynchronously off a queue, and the backend emails the
 * caller a summary when it finishes, so the response describes a *job*
 * (status, totalRows, recipientEmail), not the parties themselves.
 * Rows duplicating an existing name + partyType are skipped; 5000 rows max.
 */
export const importParties = (file) => {
  const body = new FormData();
  body.append("file", file);
  return UPLOAD(`/parties/import`, body);
};

/* ------------------------------- Transactions ------------------------------ */

/**
 * A party's ledger — sales, purchases and opening balances. `type` takes one
 * value or several, repeated in the query string (?type=sale&type=purchase)
 * and snake_case as the backend spells them; omit it for every type.
 * `fromDate` / `toDate` are the usual inclusive DD/MM/YYYY pair.
 */
export const GetTransactions = ({
  partyId,
  type,
  fromDate,
  toDate,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (partyId) qs.append("partyId", partyId);
  const types = Array.isArray(type) ? type : type ? [type] : [];
  types.forEach((t) => t && t !== "all" && qs.append("type", t));
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/transactions${q ? `?${q}` : ""}`);
};

/* -------------------------------- Purchases -------------------------------- */

export const GetPurchases = ({
  search,
  rawMaterialId,
  fromDate,
  toDate,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  // Narrows the list to one raw-material inventory row.
  if (rawMaterialId) qs.append("rawMaterialId", rawMaterialId);
  // Inclusive DD/MM/YYYY range over the purchase date.
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/purchases${q ? `?${q}` : ""}`);
};

export const createPurchase = (data) => {
  return POST(`/purchases`, data);
};

export const updatePurchase = (id, data) => {
  return PUT(`/purchases/${id}`, data);
};

export const DeletePurchase = (id) => {
  return DELETE(`/purchases/${id}`);
};

/* ------------------------------ Raw materials ------------------------------ */

// Aggregated raw-material inventory (stock by size/point/grade).
// `status` is in_stock|out_of_stock and accepts "all", which is sent as no
// filter at all — same convention as /products and /by-products.
export const GetRawMaterials = ({
  search,
  status,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (status && status !== "all") qs.append("status", status);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/raw-materials${q ? `?${q}` : ""}`);
};

/**
 * Inbound stock history for one raw-material row, from the durable
 * stock_movements collection. Replaces reading balance-patta entries off
 * GET /purchases, which stopped returning them on 2026-08-28. Entries carry
 * `entryType: "purchase" | "balance_patta" | "stock_adjustment"`; adjustments
 * also carry `adjustmentDirection` and `adjustmentDetails`. `source` narrows
 * the list to one entryType.
 */
export const GetRawMaterialInboundHistory = (
  id,
  { source, fromDate, toDate, sortOrder, page, limit } = {},
) => {
  const qs = new URLSearchParams();
  // "all" is the API's own default, so it isn't sent.
  if (source && source !== "all") qs.append("source", source);
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/raw-materials/${id}/inbound-history${q ? `?${q}` : ""}`);
};

/**
 * Inbound stock history for one PRODUCT inventory row, from the durable
 * product_stock_movements collection — the product-side twin of
 * GetRawMaterialInboundHistory. Replaces reading runs off GET /productions,
 * which only ever knew about productions.
 *
 * Entries carry `entryType: "purchase" | "production" | "stock_adjustment" |
 * "imported"`: a circle bought on a purchase bill, a production run, a manual
 * add/reduce (which also carries `adjustmentDirection`), or opening stock from
 * a CSV import. Adjustments and imports carry `adjustmentDetails`; `source`
 * narrows the list to one entryType. The response bundles
 * the product inventory row and a summary alongside the entries, so the page
 * doesn't have to hunt for the row through /products.
 */
export const GetProductInboundHistory = (
  id,
  { source, fromDate, toDate, sortOrder, page, limit } = {},
) => {
  const qs = new URLSearchParams();
  // One entryType: purchase | production | stock_adjustment | imported.
  // "all" is the API's own default, so it isn't sent.
  if (source && source !== "all") qs.append("source", source);
  // Inclusive DD/MM/YYYY range over the event date.
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/products/${id}/inbound-history${q ? `?${q}` : ""}`);
};

/**
 * Manually add to or reduce a raw material's on-hand quantity. Lands as a
 * `stock_adjustment` row in stock_movements, so it shows up in the inbound
 * history alongside purchases and balance patta.
 *
 * Body: { direction: "add"|"reduce", date: "DD/MM/YYYY", quantity, details }.
 * `quantity` is GRAMS and always positive — `direction` carries the sign.
 * A reduce larger than current stock is refused with a 400 worth surfacing.
 */
export const adjustRawMaterialStock = (id, data) => {
  return POST(`/raw-materials/${id}/stock-adjustments`, data);
};

/* ------------------------------- Productions ------------------------------- */

export const GetProductions = ({
  search,
  productId,
  productionType,
  fromDate,
  toDate,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  // Narrows the list to the runs that made one product inventory row.
  if (productId) qs.append("productId", productId);
  // single_line | double_line | triple_line.
  if (productionType) qs.append("productionType", productionType);
  // Inclusive DD/MM/YYYY range over the production date.
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/productions${q ? `?${q}` : ""}`);
};

export const getProductionById = (id) => {
  return GET(`/productions/${id}`);
};

export const createProduction = (data) => {
  return POST(`/productions`, data);
};

export const updateProduction = (id, data) => {
  return PUT(`/productions/${id}`, data);
};

export const DeleteProduction = (id) => {
  return DELETE(`/productions/${id}`);
};

/**
 * The product-side twin of adjustRawMaterialStock — same body, same rules,
 * landing as a `stock_adjustment` row in product_stock_movements.
 */
export const adjustProductStock = (id, data) => {
  return POST(`/products/${id}/stock-adjustments`, data);
};

/**
 * The by-product twin: same body, landing in by_product_stock_movements.
 * `id` is the by-product inventory row's `_id`, NOT its slug. One slug
 * ("khuniya") has a row per source sheet, so the slug doesn't pick one out.
 */
export const adjustByProductStock = (id, data) => {
  return POST(`/by-products/${id}/stock-adjustments`, data);
};

/**
 * Stock history for one BY-PRODUCT inventory row (`id` is its `_id`), from
 * by_product_stock_movements. For now the backend only records manual
 * adjustments here (`entryType: "stock_adjustment"`, with
 * `adjustmentDirection` and `adjustmentDetails`); production output and sales
 * are not in it. Like the product endpoint, the response bundles the
 * inventory row (`byProduct`) and a summary (`totalAdjustmentAddQty`,
 * `totalAdjustmentReduceQty`) alongside the entries.
 */
export const GetByProductInboundHistory = (
  id,
  { source, fromDate, toDate, sortOrder, page, limit } = {},
) => {
  const qs = new URLSearchParams();
  // "all" is the API's own default, so it isn't sent.
  if (source && source !== "all") qs.append("source", source);
  // Inclusive DD/MM/YYYY range over the event date.
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/by-products/${id}/inbound-history${q ? `?${q}` : ""}`);
};

/* ---------------------------------- Sales ---------------------------------- */

/**
 * Sales list. `fromDate` / `toDate` are DD/MM/YYYY; `paymentType` is one of
 * all | cash | credit | cheque | upi | bank_transfer; `sortBy` is one of
 * date | invoiceNumber | paymentType | createdAt.
 */
export const GetSales = ({
  search,
  paymentType,
  fromDate,
  toDate,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (paymentType && paymentType !== "all")
    qs.append("paymentType", paymentType);
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/sales${q ? `?${q}` : ""}`);
};

export const getSaleById = (id) => {
  return GET(`/sales/${id}`);
};

export const createSale = (data) => {
  return POST(`/sales`, data);
};

export const updateSale = (id, data) => {
  return PUT(`/sales/${id}`, data);
};

export const DeleteSale = (id) => {
  return DELETE(`/sales/${id}`);
};

/* -------------------------------- Dashboard -------------------------------- */

/**
 * Every dated dashboard endpoint takes the same optional `fromDate`/`toDate`
 * pair (DD/MM/YYYY). Omitting both lets the backend pick its own default —
 * the current Asia/Kolkata month for summary/top-products, the last 6 months
 * for material-flow.
 */
const dateRangeQuery = ({ fromDate, toDate } = {}) => {
  const qs = new URLSearchParams();
  if (fromDate) qs.append("fromDate", fromDate);
  if (toDate) qs.append("toDate", toDate);
  const q = qs.toString();
  return q ? `?${q}` : "";
};

// Headline quantities and counts for the period.
export const GetDashboardSummary = (range) => {
  return GET(`/dashboard/summary${dateRangeQuery(range)}`);
};

// Purchased / produced / sold, bucketed by month.
export const GetDashboardMaterialFlow = (range) => {
  return GET(`/dashboard/material-flow${dateRangeQuery(range)}`);
};

// Top 5 products by quantity sold in the period.
export const GetDashboardTopProducts = (range) => {
  return GET(`/dashboard/top-products${dateRangeQuery(range)}`);
};

// Current out-of-stock snapshot — up to 3 each of products, raw materials and
// by-products. Not period-scoped: it's "right now", so it takes no dates.
export const GetDashboardOutOfStock = () => {
  return GET(`/dashboard/out-of-stock`);
};

/* --------------------------------- Reports --------------------------------- */

/**
 * Queue a CSV report. Admin-only, and asynchronous: the answer is 202 with a
 * job, and the finished CSV is emailed to the requesting admin — there is no
 * file to download here and no endpoint listing past requests.
 *
 * `reportType` is one of purchase_history | production_history | sales_history
 * | raw_material_inventory | product_inventory. The three history types
 * require `fromDate`/`toDate` (DD/MM/YYYY, within the last 2 years and
 * spanning at most 2 years); the two inventory types are a snapshot of stock
 * right now and must be sent WITHOUT dates.
 *
 * `productionType` (single_line | double_line | triple_line | out) narrows a
 * production_history report to one line type; left out, every type is in it.
 */
export const requestReport = ({
  reportType,
  fromDate,
  toDate,
  productionType,
} = {}) => {
  return POST(`/reports/request`, {
    reportType,
    ...(fromDate && toDate ? { fromDate, toDate } : {}),
    ...(productionType ? { productionType } : {}),
  });
};

/* -------------------------- Product / by-product inv ----------------------- */

// Product inventory (grouped by product name).
export const GetProducts = ({
  search,
  status,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (status && status !== "all") qs.append("status", status);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/products${q ? `?${q}` : ""}`);
};

/**
 * Bulk-import product inventory from a CSV — the product-side twin of
 * importParties, and asynchronous in the same way: 202 with a job, rows
 * processed off a queue, summary emailed to the caller.
 *
 * Columns are productName, productSize, rawMaterialName, totalQty (kg).
 * `totalQty` is in KILOGRAMS here (the backend converts to grams), which is
 * the opposite of every other quantity the client sends. Duplicate
 * productName rows are skipped; 5000 rows max. A row with a quantity also
 * creates a stock_adjustment inbound movement, so imported stock shows up in
 * the product's inbound history.
 */
export const importProductInventory = (file) => {
  const body = new FormData();
  body.append("file", file);
  return UPLOAD(`/products/import`, body);
};

// By-product inventory (grouped by slug).
export const GetByProducts = ({
  search,
  status,
  sortBy,
  sortOrder,
  page,
  limit,
} = {}) => {
  const qs = new URLSearchParams();
  if (search) qs.append("search", search);
  if (status && status !== "all") qs.append("status", status);
  if (sortBy) qs.append("sortBy", sortBy);
  if (sortOrder) qs.append("sortOrder", sortOrder);
  if (page) qs.append("page", page);
  if (limit) qs.append("limit", limit);
  const q = qs.toString();
  return GET(`/by-products${q ? `?${q}` : ""}`);
};
