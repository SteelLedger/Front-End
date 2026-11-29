import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Boxes,
  Plus,
  Minus,
  SlidersHorizontal,
  Inbox,
  Loader2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import AdjustmentDetailsModal, {
  AdjustmentDetailsButton,
} from "../components/AdjustmentDetailsModal";
import { GetByProductInboundHistory } from "../services/apiServices";
import { gmToKgDisplay } from "../utils/units";

const PAGE_SIZE = 10;

/** { byProduct, entries, summary, total } out of the response envelope. */
function extractHistory(res) {
  const body = res?.data ?? {};
  const d = body.data ?? {};
  const entries = Array.isArray(d.entries) ? d.entries : [];
  return {
    entries,
    byProduct: d.byProduct ?? null,
    summary: d.summary ?? {},
    total: Number(body.meta?.pagination?.total ?? entries.length) || 0,
  };
}

const dash = (v) => (v && String(v).trim() ? v : "—");

const num = (v) => Number(v) || 0;

const isAdjustment = (e) => e.entryType === "stock_adjustment";

const isReduction = (e) =>
  isAdjustment(e) && e.adjustmentDirection === "reduce";

/** The typed reason, read through the row's info icon only, never inline. */
const detailsOf = (e) => String(e.adjustmentDetails ?? "").trim();

/**
 * Quantities are grams on the wire. Every row here changes the stock, so each
 * one carries its sign; a reduction is built off the absolute value so it
 * reads right whether the API signs it or not.
 */
function entryQty(e) {
  const kg = gmToKgDisplay(Math.abs(num(e.quantity)));
  return `${isReduction(e) ? "−" : "+"}${kg} kg`;
}

/**
 * The badge for each row. Today every entry is a manual adjustment, so the
 * badge names its direction. An entry type the backend adds later still
 * renders as something readable ("production" -> "Production").
 */
function entryMeta(e) {
  if (isAdjustment(e)) {
    return isReduction(e)
      ? {
          label: "Stock reduced",
          icon: Minus,
          className: "bg-rose-50 text-rose-700",
        }
      : {
          label: "Stock added",
          icon: Plus,
          className: "bg-emerald-50 text-emerald-700",
        };
  }
  const raw = String(e.entryType || "entry").replace(/_/g, " ");
  return {
    label: raw.charAt(0).toUpperCase() + raw.slice(1),
    icon: SlidersHorizontal,
    className: "bg-slate-100 text-slate-600",
  };
}

function EntryBadge({ entry }) {
  const { label, icon: Icon, className } = entryMeta(entry);
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
    >
      <Icon size={11} strokeWidth={2.5} />
      {label}
    </span>
  );
}

/**
 * Same card as the product history page: below `sm` it takes the Dashboard's
 * arrangement (label with the icon to its right, then the figure across the
 * full width), from `sm` up the original row. `wide` spans both phone columns,
 * so three cards read as one full row plus a pair, with no gap.
 */
function StatCard({ icon: Icon, iconBg, iconColor, label, value, hint, wide }) {
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex sm:items-center sm:gap-3 sm:p-4 ${
        wide ? "col-span-2 sm:col-span-1" : ""
      }`}
    >
      <span
        className={`col-start-2 row-start-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${iconBg} ${iconColor}`}
      >
        <Icon size={18} className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
      </span>
      <div className="contents min-w-0 sm:block">
        <p className="col-start-1 row-start-1 self-center text-[11px] text-slate-400 sm:text-xs">
          {label}
        </p>
        <p className="col-span-2 truncate text-lg font-semibold text-slate-900">
          {value}
        </p>
        {hint && (
          <p className="col-span-2 text-[11px] text-slate-400">{hint}</p>
        )}
      </div>
    </div>
  );
}

function SortIcon({ dir }) {
  return (
    <span className="inline-flex flex-col -space-y-[5px] leading-none">
      <ChevronUp
        size={12}
        strokeWidth={2.5}
        className={dir === "asc" ? "text-[#1E4D96]" : "text-slate-300"}
      />
      <ChevronDown
        size={12}
        strokeWidth={2.5}
        className={dir === "desc" ? "text-[#1E4D96]" : "text-slate-300"}
      />
    </span>
  );
}

/** Source material as a small pill under the title. */
function SpecPill({ label, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs">
      <span className="text-slate-400">{label}</span>
      <span className="font-semibold text-slate-700">{dash(value)}</span>
    </span>
  );
}

/**
 * ByProductHistory
 * The stock history behind one byproduct inventory row, reached by clicking
 * its name on the Byproducts tab. The byproduct twin of ProductProductions.
 *
 * Fed by GET /by-products/:id/inbound-history. For now the backend only
 * records manual adjustments there, so the copy says so plainly: production
 * runs and sales also move this stock but aren't listed. When the backend
 * starts recording them, revisit the subtitle and the empty state, and add a
 * source filter like the product page's.
 */
export default function ByProductHistory() {
  const { id } = useParams();

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");

  // The byproduct inventory row, returned by the history endpoint itself.
  const [byProduct, setByProduct] = useState(null);

  // The adjustment whose details are open, if any.
  const [detailsEntry, setDetailsEntry] = useState(null);
  const closeDetails = useCallback(() => setDetailsEntry(null), []);

  // The endpoint sorts by date only, and has no search.
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);

  // React keeps this page mounted when only the :id changes (typing another
  // byproduct's URL, Back/Forward between two of them), so start that one
  // from scratch: otherwise the last byproduct's name and totals, and its page
  // number, carry over. Done during render, as React recommends for resetting
  // state on a prop change, so the stale values never paint.
  const [shownId, setShownId] = useState(id);
  if (id !== shownId) {
    setShownId(id);
    setRows([]);
    setByProduct(null);
    setSummary({});
    setTotal(0);
    setSortOrder("desc");
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Only the newest request may write: paging quickly, or switching byproduct
  // mid-load, must not let an older, slower answer land on top.
  const latestRequest = useRef(0);

  const fetchHistory = useCallback(async () => {
    const request = ++latestRequest.current;
    const isStale = () => request !== latestRequest.current;
    setLoading(true);
    setListError("");
    try {
      const res = await GetByProductInboundHistory(id, {
        sortOrder,
        page,
        limit: PAGE_SIZE,
      });
      if (isStale()) return;
      const h = extractHistory(res);
      setRows(h.entries);
      setByProduct(h.byProduct);
      setSummary(h.summary);
      setTotal(h.total);
    } catch (err) {
      if (isStale()) return;
      // Nothing from an earlier answer may stand beside the error.
      setRows([]);
      setByProduct(null);
      setSummary({});
      setTotal(0);
      setListError(
        err?.response?.status === 404
          ? "This byproduct no longer exists."
          : "Couldn't load the history for this byproduct.",
      );
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [id, sortOrder, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchHistory();
  }, [fetchHistory]);

  function toggleSort() {
    setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    setPage(1);
  }

  // Fall back to an entry while the row loads; each one names the same byproduct.
  const spec = byProduct ?? rows[0] ?? {};
  const title = spec.byProductName || "Byproduct";
  const status =
    byProduct?.status ??
    (num(byProduct?.totalQty) > 0 ? "in_stock" : "out_of_stock");

  // "—" until the first answer, rather than a 0 that isn't true yet.
  const loaded = !!byProduct;
  const added = num(summary.totalAdjustmentAddQty);
  const reduced = Math.abs(num(summary.totalAdjustmentReduceQty));
  const onHandValue = loaded
    ? `${gmToKgDisplay(byProduct.totalQty ?? 0)} kg`
    : "—";
  const addedValue = !loaded
    ? "—"
    : added > 0
      ? `+${gmToKgDisplay(added)} kg`
      : "0 kg";
  const reducedValue = !loaded
    ? "—"
    : reduced > 0
      ? `−${gmToKgDisplay(reduced)} kg`
      : "0 kg";

  return (
    <div className="min-h-full space-y-4 bg-[#F7F8FB] p-4 lg:space-y-5 lg:p-5">
      <div className="mx-auto max-w-[1400px]">
        {/* Back to the Byproducts tab, not the Items tab the page opens on. */}
        <Link
          to="/product-inventory?tab=byproducts"
          className="-ml-2 mb-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-[#1E4D96]"
        >
          <ArrowLeft size={15} />
          Back to Byproducts
        </Link>

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Stock added or reduced by hand for this byproduct. Production runs
            and sales change its stock too, but they aren't listed here.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {spec.rawMaterialName && (
              <SpecPill label="From" value={spec.rawMaterialName} />
            )}
            {byProduct && (
              <span
                className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                  status === "in_stock"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {status === "in_stock" ? "In stock" : "Out of stock"}
              </span>
            )}
          </div>
        </div>

        {/* Stats: what's on hand, and what was added and taken off by hand. */}
        <div className="mb-4 grid grid-cols-2 gap-2 sm:mb-6 sm:grid-cols-3 sm:gap-3">
          <StatCard
            wide
            icon={Boxes}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
            label="Stock on hand"
            value={onHandValue}
          />
          <StatCard
            icon={Plus}
            iconBg="bg-emerald-50"
            iconColor="text-emerald-600"
            label="Added by hand"
            value={addedValue}
          />
          <StatCard
            icon={Minus}
            iconBg="bg-rose-50"
            iconColor="text-rose-600"
            label="Reduced by hand"
            value={reducedValue}
          />
        </div>

        {/* Entries */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4">
            <h2 className="text-base font-semibold text-slate-900">
              Adjustment History
              {total > 0 && (
                <span className="ml-2 text-xs font-medium text-slate-400">
                  {total} {total === 1 ? "entry" : "entries"}
                </span>
              )}
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 size={22} className="animate-spin" />
            </div>
          ) : listError ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-rose-500">
              <p className="text-sm">{listError}</p>
              <button
                type="button"
                onClick={fetchHistory}
                className="mt-2 font-medium text-[#1E4D96] hover:underline"
              >
                Retry
              </button>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-16 text-center text-slate-400">
              <Inbox size={32} className="mb-2" />
              <p className="text-sm">
                No stock adjustments for this byproduct yet.
              </p>
              <p className="mt-1 text-xs">
                Use Adjust on the Byproducts list to add or reduce its stock.
              </p>
            </div>
          ) : (
            <>
              {/* Phones and tablets get rows, the table is for xl up. */}
              <div className="divide-y divide-slate-100 xl:hidden">
                {rows.map((e) => (
                  <div key={e._id} className="flex items-center gap-3 p-4">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <EntryBadge entry={e} />
                      <span className="text-xs text-slate-400">
                        {dash(e.date)}
                      </span>
                    </div>
                    <p
                      className={`shrink-0 font-semibold ${
                        isReduction(e) ? "text-rose-600" : "text-slate-900"
                      }`}
                    >
                      {entryQty(e)}
                    </p>
                    {detailsOf(e) && (
                      <div className="shrink-0">
                        <AdjustmentDetailsButton
                          onClick={() => setDetailsEntry(e)}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto xl:block">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="w-44 px-4 py-3 font-semibold">
                        <button
                          type="button"
                          onClick={toggleSort}
                          className="inline-flex items-center gap-1 uppercase tracking-wide text-[#1E4D96] transition-colors hover:text-slate-700"
                        >
                          Date
                          <SortIcon dir={sortOrder} />
                        </button>
                      </th>
                      <th className="px-4 py-3 font-semibold">Adjustment</th>
                      <th className="w-44 px-4 py-3 text-right font-semibold">
                        Quantity
                      </th>
                      <th className="w-24 px-4 py-3 text-center font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((e) => (
                      <tr key={e._id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                          {dash(e.date)}
                        </td>
                        <td className="px-4 py-3">
                          <EntryBadge entry={e} />
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                            isReduction(e) ? "text-rose-600" : "text-slate-900"
                          }`}
                        >
                          {entryQty(e)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {detailsOf(e) && (
                            <AdjustmentDetailsButton
                              onClick={() => setDetailsEntry(e)}
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((n) => Math.max(1, n - 1))}
                      aria-label="Previous page"
                      className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() =>
                        setPage((n) => Math.min(totalPages, n + 1))
                      }
                      aria-label="Next page"
                      className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <AdjustmentDetailsModal
        open={!!detailsEntry}
        entry={detailsEntry}
        onClose={closeDetails}
      />
    </div>
  );
}
