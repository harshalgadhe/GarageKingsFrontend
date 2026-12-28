import PaymentTotals from './PaymentTotals';
import React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit2, Trash2, FileText, X, Download, Upload, MoreHorizontal, Eye, FileSpreadsheet } from "lucide-react";
import Pagination from "./Pagination";
import DebouncedSearchBar from "../common/DebouncedSearchBar";
import ProductTypeahead from "./ProductTypeahead";
import SearchableSelect from "./SearchableSelect";
import { formatReceiptDate } from "../../lib/receiptDates";
import ReceiptBody from "../common/ReceiptBody";
import { downloadReceiptImportTemplate, readReceiptImportWorkbook } from "../../lib/receiptExport";

const FORMAT_NOTES = {
  standard:   "If fulfilment becomes unavailable, the GarageKings team will contact you to discuss the resolution under the terms confirmed for this acquisition.",
  prebooking: "This receipt is for the Pre-Order (PO) of the item. Rest of the payment is due when the stock arrives. Pre-Orders are non-refundable unless unfulfilled by Garage Kings India.",
};


export default function AdminReceiptsTab({
  receiptsList = [], receiptSearch, setReceiptSearch,
  receiptPage, setReceiptPage, RECEIPTS_PER_PAGE = 10,
  receiptsTotalPages = 1, receiptsTotal = 0,
  isAddingReceipt, setIsAddingReceipt,
  onFetchInventory,
  editingReceiptId, setEditingReceiptId,
  receiptForm, setReceiptForm,
  createDefaultReceiptForm,
  handleSaveReceipt, handleEditReceipt, handleDeleteReceipt, handlePrintReceipt,
  handleExportReceipts,
  handlePrepareReceiptImport, handleImportReceipts,
  activeReceiptPreview, setActiveReceiptPreview,
  cars = [],
  customersList = [],
  isReceiptsLoading = false,
}) {
  const paginated = receiptsList;
  const pageSize = RECEIPTS_PER_PAGE || 10;
  const totalPages = receiptsTotalPages || 1;
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [exportGroup, setExportGroup] = React.useState('none');
  const [exportFormat, setExportFormat] = React.useState('all');
  const [isExporting, setIsExporting] = React.useState(false);
  const [openedReceipt, setOpenedReceipt] = React.useState(null);
  const [actionReceipt, setActionReceipt] = React.useState(null);
  const [importRows, setImportRows] = React.useState([]);
  const [isImportReviewOpen, setIsImportReviewOpen] = React.useState(false);
  const [isImporting, setIsImporting] = React.useState(false);
  const [importResult, setImportResult] = React.useState(null);
  const [importMode, setImportMode] = React.useState('create');
  const importInputRef = React.useRef(null);
  const printRequestedRef = React.useRef(false);

  const receiptItemsSummary = items => (items || []).map(item =>
    `${Number(item.qty || item.quantity || 0)}x ${item.description || item.itemDescription || 'Item'} (₹${Number(item.amount || item.unitAmount || 0).toLocaleString('en-IN')})`
  ).join(' | ');

  const receiptImportFields = [
    ['receiptDate', 'Receipt date'], ['customerName', 'Customer'], ['customerPhone', 'Phone'],
    ['customerEmail', 'Email'], ['customerInsta', 'Instagram'], ['customerAddress', 'Address'],
    ['formatType', 'Receipt type'], ['items', 'Items'], ['shippingCharges', 'Shipping'],
    ['taxAmount', 'Tax'], ['advancePaid', 'Amount paid'], ['pendingBalance', 'Pending balance'],
    ['totalAmount', 'Total'], ['footerNote', 'Footer note'],
  ];

  const receiptFieldValue = (receipt, key) => {
    if (key === 'items') return receiptItemsSummary(receipt?.items);
    if (key === 'receiptDate') return receipt?.dateString || receipt?.receiptDate || receipt?.createdAt || receipt?.created_at || '';
    const value = receipt?.[key];
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number') return String(value);
    return String(value).trim();
  };

  const getReceiptImportChanges = row => receiptImportFields.flatMap(([key, label]) => {
    const after = receiptFieldValue(row.receipt, key);
    if (!row.existingReceipt) return after ? [{ key, label, before: '', after, isNew: true }] : [];
    const before = receiptFieldValue(row.existingReceipt, key);
    return before === after ? [] : [{ key, label, before, after, isNew: false }];
  });

  const rowBlockingErrors = row => (row.errors || []).filter(error => !(
    importMode === 'update' && /receipt number already exists/i.test(String(error))
  ));
  const isNoChangeRow = row => importMode === 'update' && row.existingReceipt && getReceiptImportChanges(row).length === 0;
  const readyImportRows = importRows.filter(row =>
    !rowBlockingErrors(row).length
    && (importMode === 'update' || !row.existingReceipt)
    && !isNoChangeRow(row)
  );
  const importFailedCount = importRows.filter(row => rowBlockingErrors(row).length).length;
  const importSkippedCount = importRows.filter(row =>
    !rowBlockingErrors(row).length
    && ((importMode === 'create' && row.existingReceipt) || isNoChangeRow(row))
  ).length;

  const requestPrint = receipt => {
    printRequestedRef.current = true;
    setOpenedReceipt(null);
    setActionReceipt(null);
    handlePrintReceipt(receipt);
  };

  const handleReceiptImportFile = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setIsImporting(true);
    setImportResult(null);
    try {
      const parsed = await readReceiptImportWorkbook(file);
      const reviewed = handlePrepareReceiptImport ? await handlePrepareReceiptImport(parsed) : parsed;
      setImportRows(reviewed);
      setIsImportReviewOpen(true);
    } catch (error) {
      setImportRows([{ rowNumber: 0, receipt: { receiptNumber: file.name }, errors: [error.message || 'Could not read this workbook.'] }]);
      setIsImportReviewOpen(true);
    } finally {
      setIsImporting(false);
    }
  };

  const confirmReceiptImport = async () => {
    if (!readyImportRows.length || !handleImportReceipts) return;
    setIsImporting(true);
    try {
      const result = await handleImportReceipts(readyImportRows, importMode === 'update');
      setImportResult(result);
      if (!result.failures?.length) setIsImportReviewOpen(false);
    } finally {
      setIsImporting(false);
    }
  };

  const handleFormatChange = (formatType) => {
    setReceiptForm(previous => ({
      ...previous,
      formatType,
      pendingBalance: formatType === 'prebooking' ? previous.pendingBalance : '',
      footerNote: FORMAT_NOTES[formatType] || previous.footerNote,
    }));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await handleDeleteReceipt(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // Typeahead search for products (triggers API only when query >= 3 letters)
  const API_BASE_URL = '/api/v1';

  const [inventorySearchQuery, setInventorySearchQuery] = React.useState("");
  const [inventorySuggestions, setInventorySuggestions] = React.useState([]);
  const [isInventoryLoading, setIsInventoryLoading] = React.useState(false);
  const [showInventoryDropdown, setShowInventoryDropdown] = React.useState(false);

  React.useEffect(() => {
    const q = inventorySearchQuery.trim();
    if (q.length < 3) {
      setInventorySuggestions([]);
      setIsInventoryLoading(false);
      return;
    }

    setIsInventoryLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/admin/products?page=1&limit=15&search=${encodeURIComponent(q)}`, {
          credentials: 'include'
        });
        if (res.ok) {
          const data = await res.json();
          const items = data.products || data.items || data.data || (Array.isArray(data) ? data : []);
          setInventorySuggestions(items);
        }
      } catch (err) {
        console.error("Error searching products for receipt:", err);
      } finally {
        setIsInventoryLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [inventorySearchQuery]);

  const [showCustomerDropdown, setShowCustomerDropdown] = React.useState(false);

  const uniqueCustomers = React.useMemo(() => {
    const map = new Map();
    (customersList || []).forEach(c => {
      const name = c.fullName || c.name || c.full_name || '';
      if (name.trim()) {
        const key = name.trim().toLowerCase();
        map.set(key, {
          name: name.trim(),
          phone: c.phone || '',
          email: c.email || '',
          insta: c.instagram || c.insta || '',
          address: c.address || '',
        });
      }
    });
    (receiptsList || []).forEach(r => {
      if (r.customerName && r.customerName.trim()) {
        const key = r.customerName.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: r.customerName.trim(),
            phone: r.customerPhone || "",
            email: r.customerEmail || "",
            insta: r.customerInsta || "",
            address: r.customerAddress || "",
          });
        }
      }
    });
    return Array.from(map.values());
  }, [customersList, receiptsList]);

  const [remoteCustomerSuggestions, setRemoteCustomerSuggestions] = React.useState([]);
  const [isCustomerLoading, setIsCustomerLoading] = React.useState(false);

  const customerQuery = (receiptForm.customerName || "").trim();

  React.useEffect(() => {
    if (customerQuery.length < 3) {
      setRemoteCustomerSuggestions([]);
      setIsCustomerLoading(false);
      return;
    }

    setIsCustomerLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/customers?search=${encodeURIComponent(customerQuery)}`, {
          credentials: 'include'
        });
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data) ? data : (data.customers || []);
          setRemoteCustomerSuggestions(items.map(c => ({
            name: c.name || c.full_name || c.fullName || '',
            phone: c.phone || '',
            email: c.email || '',
            insta: c.insta || c.instagram || c.instagramUsername || '',
            address: c.address || '',
          })));
        }
      } catch (err) {
        console.error("Error searching customers for receipt:", err);
      } finally {
        setIsCustomerLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [customerQuery]);

  const customerSuggestions = React.useMemo(() => {
    if (customerQuery.length < 3) return [];
    const q = customerQuery.toLowerCase();
    const map = new Map();

    remoteCustomerSuggestions.forEach(c => {
      if (c.name && c.name.trim()) map.set(c.name.trim().toLowerCase(), c);
    });

    uniqueCustomers.forEach(c => {
      if (c.name && c.name.trim()) {
        const key = c.name.trim().toLowerCase();
        if (!map.has(key) && (c.name.toLowerCase().includes(q) || (c.phone && c.phone.toLowerCase().includes(q)))) {
          map.set(key, c);
        }
      }
    });

    return Array.from(map.values()).slice(0, 10);
  }, [customerQuery, remoteCustomerSuggestions, uniqueCustomers]);

  const handleSelectCustomerSuggestion = (c) => {
    setReceiptForm(prev => ({
      ...prev,
      customerName: c.name,
      customerPhone: c.phone || prev.customerPhone,
      customerEmail: c.email || prev.customerEmail,
      customerInsta: c.insta || prev.customerInsta,
      customerAddress: c.address || prev.customerAddress,
    }));
    setShowCustomerDropdown(false);
  };

  React.useEffect(() => {
    if (activeReceiptPreview && printRequestedRef.current) {
      printRequestedRef.current = false;
      const timer = setTimeout(() => {
        window.print();
      }, 300);

      const handleAfterPrint = () => {
        setActiveReceiptPreview(null);
      };

      window.addEventListener("afterprint", handleAfterPrint);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("afterprint", handleAfterPrint);
      };
    }
  }, [activeReceiptPreview, setActiveReceiptPreview]);

  return (
    <div className="space-y-6">


      {/* TOP BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--shop-border)] pb-4">
        <div>
          <h3 className="text-base font-black uppercase tracking-wider text-[var(--shop-text)]">Billing &amp; Receipts</h3>
          <p className="text-[10px] text-[var(--shop-muted)] mt-0.5">Generate, issue, and manage official customer billing receipts</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
          <input ref={importInputRef} type="file" accept=".xlsx" onChange={handleReceiptImportFile} className="hidden" />
          <DebouncedSearchBar
            className="admin-receipts-search w-full sm:w-64"
            value={receiptSearch}
            placeholder="Search by customer, receipt or phone"
            onChange={value => {
              setReceiptSearch(value);
              setReceiptPage(1);
            }}
          />
          <details className="relative">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-[var(--shop-border)] bg-[var(--shop-elevated)] px-4 text-[10px] font-bold uppercase tracking-wider text-[var(--shop-text)] transition hover:bg-[var(--shop-elevated)] [&::-webkit-details-marker]:hidden">
              {(isExporting || isImporting) ? <span className="h-3.5 w-3.5 animate-spin rounded-full border border-[#C8AE7D]/30 border-t-[#C8AE7D]" /> : <FileSpreadsheet size={14} />} Backup
            </summary>
            <div className="absolute right-0 top-[calc(100%+0.5rem)] z-40 w-72 overflow-hidden rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-2 shadow-[0_18px_45px_rgba(0,0,0,.65)]">
              <div className="space-y-2 border-b border-[var(--shop-border)] p-2 pb-3">
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--shop-muted)]">Receipt format</label>
                <select aria-label="Receipt export format" value={exportFormat} onChange={event => setExportFormat(event.target.value)} className="w-full rounded-lg border border-[var(--shop-border)] bg-[var(--shop-surface)] px-3 py-2 text-xs text-[var(--shop-muted)] outline-none focus:border-[#C8AE7D]/40">
                  <option value="all">All formats</option><option value="standard">Standard</option><option value="prebooking">Pre-Order</option>
                </select>
                <label className="block pt-1 text-[9px] font-bold uppercase tracking-wider text-[var(--shop-muted)]">Workbook layout</label>
                <select aria-label="Group exported receipts" value={exportGroup} onChange={event => setExportGroup(event.target.value)} className="w-full rounded-lg border border-[var(--shop-border)] bg-[var(--shop-surface)] px-3 py-2 text-xs text-[var(--shop-muted)] outline-none focus:border-[#C8AE7D]/40">
                  <option value="none">One sheet</option><option value="format">Group by format</option><option value="month">Group by month</option>
                </select>
              </div>
              <button disabled={isExporting || isImporting} onClick={async event => { event.currentTarget.closest('details')?.removeAttribute('open'); setIsExporting(true); try { await handleExportReceipts({ groupBy: exportGroup, format: exportFormat, search: receiptSearch }); } finally { setIsExporting(false); } }} className="mt-1 flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-xs text-[var(--shop-text)] hover:bg-[var(--shop-elevated)] disabled:opacity-40">
                <Download size={14} className="mt-0.5 shrink-0 text-[#805d23]" />
                <span><strong className="block font-semibold">Export filtered receipts</strong><small className="mt-0.5 block text-[9px] leading-relaxed text-[var(--shop-muted)]">Uses the current search, format and grouping selections.</small></span>
              </button>
              <button disabled={isExporting || isImporting} onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); importInputRef.current?.click(); }} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-xs text-[var(--shop-text)] hover:bg-[var(--shop-elevated)] disabled:opacity-40">
                <Upload size={14} className="mt-0.5 shrink-0 text-[#805d23]" />
                <span><strong className="block font-semibold">Import backup</strong><small className="mt-0.5 block text-[9px] leading-relaxed text-[var(--shop-muted)]">Review receipt data before saving.</small></span>
              </button>
              <button disabled={isExporting || isImporting} onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); downloadReceiptImportTemplate(); }} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-xs text-[var(--shop-text)] hover:bg-[var(--shop-elevated)] disabled:opacity-40">
                <FileSpreadsheet size={14} className="mt-0.5 shrink-0 text-[#805d23]" />
                <span><strong className="block font-semibold">Blank template</strong><small className="mt-0.5 block text-[9px] leading-relaxed text-[var(--shop-muted)]">Download the supported receipt import format.</small></span>
              </button>
            </div>
          </details>
          <button
            onClick={() => {
              setReceiptForm(createDefaultReceiptForm());
              setEditingReceiptId(null);
              setIsAddingReceipt(prev => !prev);
              if (onFetchInventory) onFetchInventory();
            }}
            className="bg-[#ff5500]/10 hover:bg-[#ff5500]/20 text-[#ff5500] border border-[#ff5500]/30 font-extrabold text-[10px] px-4 py-2.5 rounded-xl uppercase tracking-wider flex items-center gap-1.5 shadow-[0_2px_10px_rgba(255,85,0,0.15)] cursor-pointer transition-all">
            <Plus size={14} /> New Receipt
          </button>
        </div>
      </div>

      {/* INLINE FORM */}
      <AnimatePresence>
        {isAddingReceipt && (
          <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }} exit={{ opacity:0, height:0 }} className="overflow-hidden">
            <div data-receipt-editor className="min-w-0 bg-[var(--shop-elevated)] border border-[var(--shop-border)] rounded-2xl p-3.5 sm:p-6 md:p-8">

              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-[var(--shop-text)]">
                  {editingReceiptId ? `Edit Receipt (${receiptForm.receiptNumber})` : "Create New Receipt"}
                </h2>
                <button aria-label="Close receipt editor" onClick={() => { setIsAddingReceipt(false); setEditingReceiptId(null); }} className="text-[var(--shop-muted)] hover:text-[var(--shop-text)] cursor-pointer">
                  <X size={20} />
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* ── LEFT: FORM (12 cols on mobile, 7 cols on lg) ── */}
                <div className="min-w-0 lg:col-span-7 space-y-5">

                  {/* Receipt # and Date */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Receipt Number *</label>
                      <input type="text" value={receiptForm.receiptNumber} onChange={e => setReceiptForm(p => ({ ...p, receiptNumber: e.target.value }))}
                        className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Date &amp; Time *</label>
                      <input type="datetime-local" required value={receiptForm.receiptDate || ""} onChange={e => setReceiptForm(p => ({ ...p, receiptDate: e.target.value, dateString: formatReceiptDate(e.target.value) }))}
                        className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                    </div>
                  </div>

                  {/* Company */}
                  <div className="bg-[var(--shop-elevated)] p-4 border border-[var(--shop-border)] rounded-xl space-y-4">
                    <h3 className="text-xs font-black uppercase text-[var(--shop-accent)] tracking-wider">Company Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Company Name *</label>
                        <input type="text" placeholder="e.g. Garage Kings India" value={receiptForm.companyName} onChange={e => setReceiptForm(p => ({ ...p, companyName: e.target.value }))}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Location / City *</label>
                        <input type="text" placeholder="e.g. Delhi" value={receiptForm.companyLocation} onChange={e => setReceiptForm(p => ({ ...p, companyLocation: e.target.value }))}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                      </div>
                    </div>
                  </div>

                  {/* Customer */}
                  <div className="bg-[var(--shop-elevated)] p-4 border border-[var(--shop-border)] rounded-xl space-y-4">
                    <h3 className="text-xs font-black uppercase text-[var(--shop-accent)] tracking-wider">Customer Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="relative">
                        <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Customer Name *</label>
                        <input
                          type="text"
                          placeholder="e.g. Rahul Sharma"
                          value={receiptForm.customerName}
                          onFocus={() => setShowCustomerDropdown(true)}
                          onChange={e => {
                            setReceiptForm(p => ({ ...p, customerName: e.target.value }));
                            setShowCustomerDropdown(true);
                          }}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]"
                        />
                        {showCustomerDropdown && customerQuery.length >= 3 && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-xl shadow-2xl overflow-hidden max-h-56 overflow-y-auto">
                            <div className="px-3 py-1.5 text-[9px] font-bold text-[var(--shop-muted)] uppercase tracking-wider bg-[var(--shop-elevated)] border-b border-[var(--shop-border)] flex items-center justify-between">
                              <span>Suggested Customers (Autofill)</span>
                              {isCustomerLoading && <span className="text-[var(--shop-accent)] font-mono animate-pulse">Searching DB...</span>}
                            </div>
                            {isCustomerLoading && customerSuggestions.length === 0 ? (
                              <div className="p-3 text-center text-xs text-[var(--shop-muted)] font-mono">Searching customer records...</div>
                            ) : customerSuggestions.length === 0 ? (
                              <div className="p-3 text-center text-xs text-[var(--shop-muted)]">No matching customer found.</div>
                            ) : (
                              customerSuggestions.map((c, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelectCustomerSuggestion(c);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 hover:bg-[#a5252e]/20 hover:text-[var(--shop-text)] border-b border-[var(--shop-border)] last:border-0 transition-colors flex items-center justify-between text-xs cursor-pointer group"
                                >
                                  <span className="font-bold text-[var(--shop-text)] group-hover:text-blue-800">
                                    {c.name} {c.phone ? <span className="text-[var(--shop-muted)] font-mono font-normal"> - {c.phone}</span> : ""}
                                  </span>
                                  <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--shop-accent)] bg-[#a5252e]/10 px-2 py-0.5 rounded border border-blue-500/20">
                                    Autofill
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Phone Number *</label>
                        <input type="number" placeholder="e.g. 9876543210" value={receiptForm.customerPhone} onChange={e => setReceiptForm(p => ({ ...p, customerPhone: e.target.value }))}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Email (Optional)</label>
                        <input type="email" placeholder="e.g. customer@example.com" value={receiptForm.customerEmail} onChange={e => setReceiptForm(p => ({ ...p, customerEmail: e.target.value }))}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Instagram Handle (Optional)</label>
                        <input type="text" placeholder="e.g. @diecast_collector" value={receiptForm.customerInsta} onChange={e => setReceiptForm(p => ({ ...p, customerInsta: e.target.value }))}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Customer Address (Optional)</label>
                      <textarea rows={3} placeholder="Full shipping address..." value={receiptForm.customerAddress} onChange={e => setReceiptForm(p => ({ ...p, customerAddress: e.target.value }))}
                        className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="bg-[var(--shop-elevated)] p-3 sm:p-4 border border-[var(--shop-border)] rounded-xl space-y-4 w-full min-w-0 max-w-full overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                      <h3 className="text-xs font-black uppercase text-[var(--shop-accent)] tracking-wider">Line Items *</h3>
                      <ProductTypeahead
                        onSelectProduct={car => {
                          const desc = `${car.brand || ''} ${car.name || ''}${car.grade ? ' - ' + car.grade : ''}`.trim();
                          const amt = String(car.price || car.sellingPrice || 0);
                          const newItem = { qty: 1, sku: car.sku || "", description: desc, amount: amt };
                          setReceiptForm(prev => {
                            const first = prev.items[0];
                            const isEmpty = prev.items.length === 1 && !first?.description && !first?.amount;
                            return { ...prev, items: isEmpty ? [newItem] : [...prev.items, newItem] };
                          });
                        }}
                      />
                    </div>

                    {receiptForm.items.map((item, index) => (
                      <div key={index} className="grid grid-cols-12 gap-2 items-center bg-[var(--shop-elevated)] p-2 sm:p-3 border border-[var(--shop-border)] rounded-xl w-full min-w-0 max-w-full">
                        <label className="col-span-12 text-xs">SKU ID
                          <input type="text" maxLength={100} placeholder="e.g. GT1253" className="shop-field block w-full mt-1 px-2" value={item.sku ?? item.modelId ?? ''} onChange={e=>setReceiptForm(prev=>({...prev,items:prev.items.map((line,i)=>i===index?{...line,sku:e.target.value}:line)}))}/>
                        </label>
                        <div className="col-span-3 sm:col-span-2">
                          <label className="block text-[9px] sm:text-[10px] font-semibold text-[var(--shop-muted)] uppercase mb-1">Qty</label>
                          <input type="number" min="1" value={item.qty}
                            onChange={e => { const ni = [...receiptForm.items]; ni[index].qty = Math.max(1, parseInt(e.target.value)||1); setReceiptForm(p => ({ ...p, items: ni })); }}
                            className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-2 py-1.5 text-center text-xs sm:text-sm text-[var(--shop-text)] focus:outline-none" />
                        </div>
                        <div className="col-span-9 sm:col-span-6">
                          <label className="block text-[9px] sm:text-[10px] font-semibold text-[var(--shop-muted)] uppercase mb-1">Description *</label>
                          <input type="text" placeholder="e.g. Mini GT F1" value={item.description}
                            onChange={e => { const ni = [...receiptForm.items]; ni[index].description = e.target.value; setReceiptForm(p => ({ ...p, items: ni })); }}
                            className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                        </div>
                        <div className="col-span-9 sm:col-span-3">
                          <label className="block text-[9px] sm:text-[10px] font-semibold text-[var(--shop-muted)] uppercase mb-1">Amount (₹) *</label>
                          <input type="number" placeholder="2000" value={item.amount}
                            onChange={e => { const ni = [...receiptForm.items]; ni[index].amount = e.target.value; setReceiptForm(p => ({ ...p, items: ni })); }}
                            className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-2.5 py-1.5 text-right text-xs sm:text-sm text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                        </div>
                        {receiptForm.items.length > 1 ? (
                          <div className="col-span-3 sm:col-span-1 flex justify-end">
                            <button onClick={() => setReceiptForm(p => ({ ...p, items: p.items.filter((_, i) => i !== index) }))}
                              className="mt-3.5 p-1.5 text-[var(--shop-muted)] hover:text-[#ff5500] hover:bg-[var(--shop-elevated)] rounded-lg transition-colors cursor-pointer">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ) : (
                          <div className="col-span-3 sm:hidden" />
                        )}
                      </div>
                    ))}

                    <button onClick={() => setReceiptForm(p => ({ ...p, items: [...p.items, { qty:1, description:"", amount:"" }] }))}
                      className="px-3 py-2 rounded-lg bg-[var(--shop-elevated)] border border-dashed border-[var(--shop-border)] text-xs font-semibold text-[var(--shop-muted)] hover:text-[var(--shop-text)] hover:bg-[var(--shop-elevated)] transition-colors w-full flex items-center justify-center gap-1.5 cursor-pointer">
                      <Plus size={14} /> Add Item
                    </button>
                  </div>

                  {/* Shipping / Tax / Format */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-[var(--shop-elevated)] p-4 border border-[var(--shop-border)] rounded-xl">
                    <div className="flex flex-col justify-center">
                      <label className="flex items-center gap-2.5 cursor-pointer group">
                        <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${receiptForm.includeShipping ? "bg-[#a5252e] border-[#a5252e] text-[#fff]" : "border-[var(--shop-border)] bg-[var(--shop-surface)] group-hover:border-[var(--shop-border)]"}`}>
                          {receiptForm.includeShipping && <svg viewBox="0 0 14 14" fill="none" className="w-2.5 h-2.5"><path d="M3 7.5L5.5 10L11 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                        </div>
                        <input type="checkbox" className="hidden" checked={receiptForm.includeShipping} onChange={e => setReceiptForm(p => ({ ...p, includeShipping: e.target.checked }))} />
                        <span className="text-xs font-semibold text-[var(--shop-muted)] group-hover:text-[var(--shop-text)] transition-colors">Include Shipping</span>
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Shipping Fee (&#x20B9;)</label>
                      <input type="number" min="0" disabled={!receiptForm.includeShipping} value={receiptForm.shippingCharges}
                        onChange={e => setReceiptForm(p => ({ ...p, shippingCharges: Math.max(0, parseFloat(e.target.value)||0) }))}
                        className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-2.5 text-[var(--shop-text)] focus:outline-none disabled:opacity-30 disabled:cursor-not-allowed" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Tax Rate (%)</label>
                      <input type="number" min="0" value={receiptForm.taxPercent}
                        onChange={e => setReceiptForm(p => ({ ...p, taxPercent: Math.max(0, parseFloat(e.target.value)||0) }))}
                        className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-2.5 text-[var(--shop-text)] focus:outline-none" />
                    </div>
                    <div>
                      <SearchableSelect
                        label="Receipt Format"
                        value={receiptForm.formatType}
                        onChange={handleFormatChange}
                        options={[
                          { label: 'Standard Sale', value: 'standard' },
                          { label: 'Prebooking / Pre-Order (PO)', value: 'prebooking' }
                        ]}
                      />
                    </div>
                    {receiptForm.formatType === "prebooking" && (
                      <div className="md:col-span-4 border-t border-[var(--shop-border)] pt-4 mt-2">
                        <label className="block text-xs font-semibold text-[var(--shop-accent)] uppercase tracking-wider mb-2">Pending Balance / Remaining Amount (&#x20B9;)</label>
                        <input type="number" min="0" placeholder="Enter remaining balance before delivery..."
                          value={receiptForm.pendingBalance} onChange={e => setReceiptForm(p => ({ ...p, pendingBalance: e.target.value }))}
                          className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-2.5 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e] font-semibold" />
                      </div>
                    )}
                  </div>

                  {/* Footer Note */}
                  <div className="bg-[var(--shop-elevated)] p-4 border border-[var(--shop-border)] rounded-xl">
                    <label className="block text-xs font-semibold text-[var(--shop-muted)] uppercase tracking-wider mb-2">Footer Refund / Payment Note</label>
                    <textarea rows={2} value={receiptForm.footerNote} onChange={e => setReceiptForm(p => ({ ...p, footerNote: e.target.value }))}
                      placeholder="Custom note to appear at the bottom of the receipt..."
                      className="min-w-0 max-w-full w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg px-4 py-3 text-[var(--shop-text)] focus:outline-none focus:border-[#a5252e]" />
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row justify-end gap-2.5 sm:gap-3 pt-3">
                    <button onClick={() => { setIsAddingReceipt(false); setEditingReceiptId(null); }}
                      className="w-full sm:w-auto px-6 py-3 rounded-lg border border-[var(--shop-border)] hover:bg-[var(--shop-elevated)] text-sm font-semibold transition-colors cursor-pointer text-[var(--shop-muted)]">Cancel</button>
                    <button onClick={handleSaveReceipt}
                      className="w-full sm:w-auto px-8 py-3 bg-[#a5252e] hover:bg-[#8d1d26] text-[#fff] rounded-lg font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer">
                      <FileText size={18} /> {editingReceiptId ? "Update Receipt" : "Save Receipt"}
                    </button>
                  </div>
                </div>

                {/* ── RIGHT: LIVE PREVIEW (Shown below form on mobile, side-by-side on lg screens) ── */}
                <div className="min-w-0 lg:col-span-5 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[var(--shop-muted)] tracking-wider">Print preview</h3>
                  <p className="text-xs text-[var(--shop-muted)]">White paper preview, matching the printed receipt and PDF.</p>
                  <div data-receipt-preview className="rounded-xl shadow-2xl overflow-x-auto" style={{ colorScheme: 'light' }}>
                    <ReceiptBody r={receiptForm} />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RECEIPTS TABLE (DESKTOP) */}
      <div className="hidden sm:block overflow-x-auto border border-[var(--shop-border)] rounded-2xl bg-[var(--shop-surface)]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--shop-elevated)] border-b border-[var(--shop-border)] text-[var(--shop-muted)] uppercase tracking-widest text-[9px]">
              <th className="p-4 font-bold">Receipt #</th>
              <th className="p-4 font-bold">Date</th>
              <th className="p-4 font-bold">Customer</th>
              <th className="p-4 font-bold">Format</th>
              <th className="p-4 font-bold text-right">Payment overview</th>
              <th className="p-4 font-bold text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isReceiptsLoading ? (
              [...Array(6)].map((_, i) => (
                <tr key={i} className="border-b border-[var(--shop-border)] animate-pulse">
                  <td className="p-4"><div className="h-4 bg-[var(--shop-elevated)] rounded w-20"></div></td>
                  <td className="p-4"><div className="h-4 bg-[var(--shop-elevated)] rounded w-24"></div></td>
                  <td className="p-4">
                    <div className="h-4 bg-[var(--shop-elevated)] rounded w-36 mb-1"></div>
                    <div className="h-3 bg-[var(--shop-elevated)] rounded w-28"></div>
                  </td>
                  <td className="p-4"><div className="h-4 bg-[var(--shop-elevated)] rounded w-24"></div></td>
                  <td className="p-4 text-right"><div className="h-4 bg-[var(--shop-elevated)] rounded w-20 ml-auto"></div></td>
                  <td className="p-4 text-center"><div className="h-4 bg-[var(--shop-elevated)] rounded w-16 mx-auto"></div></td>
                </tr>
              ))
            ) : paginated.length === 0 ? (
              <tr><td colSpan="6" className="p-8 text-center text-[var(--shop-muted)] font-mono">No receipts found.</td></tr>
            ) : paginated.map(r => (
              <tr key={r.id} tabIndex={0} role="button" onClick={() => setOpenedReceipt(r)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') setOpenedReceipt(r); }} className={`cursor-pointer border-b border-[var(--shop-border)] transition hover:bg-[var(--shop-elevated)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#ff5500]/60 ${r.status === 'Voided' ? 'bg-[var(--shop-elevated)]' : ''}`}>
                <td className="p-4 font-mono font-bold text-[#ff5500]">{r.receiptNumber}</td>
                <td className="p-4 text-[var(--shop-muted)] text-[10px] font-mono">{r.dateString || new Date(r.createdAt || r.created_at).toLocaleDateString("en-IN")}</td>
                <td className="p-4">
                  <span className="font-bold text-[var(--shop-text)] block">{r.customerName}</span>
                  {r.customerPhone && <span className="text-[10px] text-[var(--shop-muted)] font-mono block">{r.customerPhone}</span>}
                  {Array.isArray(r.items) && r.items.length > 0 && (
                    <span className="text-[10px] text-[var(--shop-muted)] font-mono block max-w-xs truncate mt-0.5" title={r.items.map(it => [it.sku || it.modelId,it.description].filter(Boolean).join(" · ")).filter(Boolean).join(", ")}>
                      {r.items.map(it => [it.sku || it.modelId,it.description].filter(Boolean).join(" · ")).filter(Boolean).join(", ")}
                    </span>
                  )}
                </td>
                <td className="p-4">
                  {r.status === 'Voided' ? (
                    <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded bg-[var(--shop-elevated)] border border-[var(--shop-border)] text-[var(--shop-muted)]">Voided</span>
                  ) : (
                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${r.formatType === "prebooking" ? "bg-amber-500/10 border border-amber-500/20 text-amber-900" : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-800"}`}>{r.formatType === "prebooking" ? "Prebooking / PO" : r.formatType === "mixed" ? "PO + stock" : "Standard Sale"}</span>
                  )}
                </td>
                <td className="p-4 min-w-52"><PaymentTotals record={r} receipt /></td>
                <td className="p-4 text-center">
                  <button onClick={event => { event.stopPropagation(); setActionReceipt(r); }} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--shop-border)] bg-[var(--shop-elevated)] px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-[var(--shop-text)] transition hover:border-[var(--shop-border)] hover:bg-[var(--shop-elevated)] hover:text-[var(--shop-text)]">
                    Actions <MoreHorizontal size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* RECEIPTS MOBILE CARDS (MOBILE ONLY) */}
      <div className="sm:hidden space-y-3">
        {isReceiptsLoading ? (
          [...Array(4)].map((_, i) => (
            <div key={i} className="bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-4 space-y-3 animate-pulse">
              <div className="h-4 bg-[var(--shop-elevated)] rounded w-28"></div>
              <div className="h-4 bg-[var(--shop-elevated)] rounded w-44"></div>
              <div className="h-4 bg-[var(--shop-elevated)] rounded w-32"></div>
            </div>
          ))
        ) : paginated.length === 0 ? (
          <div className="p-8 text-center text-[var(--shop-muted)] font-mono bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl">No receipts found.</div>
        ) : paginated.map(r => (
          <article key={r.id} tabIndex={0} role="button" onClick={() => setOpenedReceipt(r)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') setOpenedReceipt(r); }} className={`cursor-pointer bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-4 space-y-3 transition active:scale-[0.995] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#ff5500]/60 ${r.status === 'Voided' ? 'bg-[var(--shop-elevated)]' : ''}`}>
            <div className="flex justify-between items-start">
              <div>
                <span className="font-mono font-bold text-[#ff5500] text-sm block">{r.receiptNumber}</span>
                <span className="text-[10px] text-[var(--shop-muted)] font-mono mt-0.5 block">{r.dateString || new Date(r.createdAt || r.created_at).toLocaleDateString("en-IN")}</span>
              </div>
              <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${r.status === 'Voided' ? 'bg-[var(--shop-elevated)] border border-[var(--shop-border)] text-[var(--shop-muted)]' : r.formatType === "prebooking" ? "bg-amber-500/10 border border-amber-500/20 text-amber-900" : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-800"}`}>{r.status === 'Voided' ? 'Voided' : r.formatType === "prebooking" ? "Prebooking / PO" : r.formatType === "mixed" ? "PO + stock" : "Standard Sale"}</span>
            </div>

            <div className="border-t border-b border-[var(--shop-border)] py-2.5 space-y-1">
              <div className="text-xs font-bold text-[var(--shop-text)]">{r.customerName}</div>
              {r.customerPhone && <div className="text-xs text-[var(--shop-muted)] font-mono">{r.customerPhone}</div>}
              {r.customerEmail && <div className="text-[11px] text-[var(--shop-muted)] truncate">{r.customerEmail}</div>}
              {Array.isArray(r.items) && r.items.length > 0 && (
                <div className="text-[11px] text-[var(--shop-muted)] font-mono mt-1 pt-1.5 border-t border-[var(--shop-border)]">
                  <span className="text-[var(--shop-muted)] uppercase text-[9px] block mb-0.5">Line Items ({r.items.length}):</span>
                  {r.items.map(it => `${it.qty}x ${it.description} (₹${it.amount})`).join(", ")}
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-1">
<div className="min-w-0 flex-1 pr-4"><PaymentTotals record={r} receipt /></div>

              <button onClick={event => { event.stopPropagation(); setActionReceipt(r); }} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--shop-border)] bg-[var(--shop-elevated)] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[var(--shop-text)]">
                Actions <MoreHorizontal size={15} />
              </button>
            </div>
          </article>
        ))}
      </div>

      {(paginated.length > 0 || receiptsTotal > 0) && (
        <Pagination currentPage={receiptPage} totalPages={totalPages} onPageChange={p => setReceiptPage(p)} totalCount={receiptsTotal || paginated.length} pageSize={pageSize} />
      )}

      <AnimatePresence>
        {actionReceipt && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[170] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center" onClick={() => setActionReceipt(null)}>
            <motion.div initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.98 }} className="w-full max-w-sm rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-3 shadow-2xl" onClick={event => event.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-[var(--shop-border)] px-2 pb-3 pt-1">
                <div><div className="text-xs font-bold text-[var(--shop-text)]">{actionReceipt.receiptNumber}</div><div className="mt-0.5 text-[10px] text-[var(--shop-muted)]">Choose an action</div></div>
                <button onClick={() => setActionReceipt(null)} className="rounded-lg p-2 text-[var(--shop-muted)] hover:bg-[var(--shop-elevated)] hover:text-[var(--shop-text)]"><X size={16} /></button>
              </div>
              <div className="mt-2 grid gap-1">
                <button onClick={() => { setOpenedReceipt(actionReceipt); setActionReceipt(null); }} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-[var(--shop-text)] hover:bg-[var(--shop-elevated)]"><Eye size={17} className="text-[#ff5500]" /> Open receipt</button>
                <button onClick={() => requestPrint(actionReceipt)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-[var(--shop-text)] hover:bg-[var(--shop-elevated)]"><FileText size={17} className="text-[var(--shop-accent)]" /> Print or save PDF</button>
                {actionReceipt.status !== 'Voided' && <button onClick={() => { handleEditReceipt(actionReceipt); setActionReceipt(null); }} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-[var(--shop-text)] hover:bg-[var(--shop-elevated)]"><Edit2 size={17} /> Edit receipt</button>}
                <button onClick={() => { setDeleteTarget(actionReceipt); setActionReceipt(null); }} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-rose-800 hover:bg-rose-500/[0.08]"><Trash2 size={17} /> Delete receipt</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openedReceipt && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[165] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm" onClick={() => setOpenedReceipt(null)}>
            <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }} className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] shadow-2xl" onClick={event => event.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-[var(--shop-border)] px-4 py-3 sm:px-5">
                <div><h3 className="text-sm font-bold text-[var(--shop-text)]">Receipt {openedReceipt.receiptNumber}</h3><p className="mt-0.5 text-[10px] text-[var(--shop-muted)]">Click Print when you need a PDF or paper copy.</p></div>
                <button onClick={() => setOpenedReceipt(null)} className="rounded-lg p-2 text-[var(--shop-muted)] hover:bg-[var(--shop-elevated)] hover:text-[var(--shop-text)]"><X size={18} /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto bg-zinc-900 p-2 sm:p-4"><div className="overflow-hidden rounded-xl"><ReceiptBody r={openedReceipt} /></div></div>
              <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--shop-border)] p-3 sm:p-4">
                {openedReceipt.status !== 'Voided' && <button onClick={() => { handleEditReceipt(openedReceipt); setOpenedReceipt(null); }} className="rounded-xl border border-[var(--shop-border)] px-4 py-2.5 text-xs font-bold text-[var(--shop-text)] hover:bg-[var(--shop-elevated)]">Edit</button>}
                <button onClick={() => requestPrint(openedReceipt)} className="inline-flex items-center gap-2 rounded-xl bg-[#a5252e] px-4 py-2.5 text-xs font-bold text-[#fff] hover:bg-[#8d1d26]"><FileText size={15} /> Print / Save PDF</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isImportReviewOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[180] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm" onClick={() => !isImporting && setIsImportReviewOpen(false)}>
            <motion.div initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.98 }} className="flex h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--shop-border)] bg-[var(--shop-surface)] shadow-2xl md:h-[min(88vh,780px)]" onClick={event => event.stopPropagation()}>
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--shop-border)] p-4 sm:p-5">
                <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#94212b]">Receipt import</p><h3 className="mt-1 text-xl font-semibold text-[var(--shop-text)]">Review receipt changes</h3><p className="mt-1 text-xs leading-5 text-[var(--shop-muted)]">Nothing is saved until you confirm. Choose whether matching receipt numbers should be skipped or updated.</p></div>
                <button onClick={() => setIsImportReviewOpen(false)} disabled={isImporting} className="rounded-lg p-2 text-[var(--shop-muted)] hover:bg-[var(--shop-elevated)] hover:text-[var(--shop-text)]"><X size={18} /></button>
              </div>
              <div className="grid shrink-0 grid-cols-4 border-b border-[var(--shop-border)] bg-[var(--shop-elevated)] text-center">
                <div className="p-3"><div className="text-lg font-bold text-[var(--shop-text)]">{importRows.length}</div><div className="text-[9px] uppercase tracking-wider text-[var(--shop-muted)]">Receipts</div></div>
                <div className="border-l border-[var(--shop-border)] p-3"><div className="text-lg font-bold text-emerald-800">{readyImportRows.length}</div><div className="text-[9px] uppercase tracking-wider text-[var(--shop-muted)]">Ready</div></div>
                <div className="border-l border-[var(--shop-border)] p-3"><div className="text-lg font-bold text-amber-800">{importSkippedCount}</div><div className="text-[9px] uppercase tracking-wider text-[var(--shop-muted)]">Skipped</div></div>
                <div className="border-l border-[var(--shop-border)] p-3"><div className="text-lg font-bold text-rose-800">{importFailedCount}</div><div className="text-[9px] uppercase tracking-wider text-[var(--shop-muted)]">Failed</div></div>
              </div>
              <div className="grid shrink-0 gap-2 border-b border-[var(--shop-border)] bg-[var(--shop-elevated)] p-3 sm:grid-cols-2 sm:px-5">
                <button type="button" onClick={() => setImportMode('create')} className={`rounded-xl border p-3 text-left transition ${importMode === 'create' ? 'border-[#ff6a2b]/50 bg-[#ff6a2b]/10 text-[var(--shop-text)]' : 'border-[var(--shop-border)] text-[var(--shop-muted)] hover:border-[var(--shop-border)]'}`}>
                  <strong className="block text-xs">Add new receipts only</strong><span className="mt-1 block text-[10px] opacity-70">Existing receipt numbers are skipped.</span>
                </button>
                <button type="button" onClick={() => setImportMode('update')} className={`rounded-xl border p-3 text-left transition ${importMode === 'update' ? 'border-[#ff6a2b]/50 bg-[#ff6a2b]/10 text-[var(--shop-text)]' : 'border-[var(--shop-border)] text-[var(--shop-muted)] hover:border-[var(--shop-border)]'}`}>
                  <strong className="block text-xs">Add new and update existing</strong><span className="mt-1 block text-[10px] opacity-70">Matches by receipt number and keeps the existing receipt ID.</span>
                </button>
              </div>
              <div className="min-h-0 flex-1 touch-pan-y space-y-2 overflow-y-auto overscroll-contain p-3 [scrollbar-color:#5F5748_#171512] sm:p-5" data-lenis-prevent="true" data-lenis-prevent-wheel="true" data-lenis-prevent-touch="true">
                {importRows.map((row, index) => {
                  const receipt = row.receipt || {};
                  const changes = getReceiptImportChanges(row);
                  const blockingErrors = rowBlockingErrors(row);
                  const noChanges = isNoChangeRow(row);
                  return <div key={`${receipt.receiptNumber}-${index}`} className={`overflow-hidden rounded-xl border ${blockingErrors.length ? 'border-rose-400/20 bg-rose-500/[0.05]' : 'border-[var(--shop-border)] bg-[var(--shop-elevated)]'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3 p-4"><div><div className="font-mono text-xs font-bold text-[#94212b]">{receipt.receiptNumber || `Row ${row.rowNumber}`}</div><div className="mt-1 text-sm font-semibold text-[var(--shop-text)]">{receipt.customerName || 'Customer missing'}</div><div className="mt-1 text-[11px] text-[var(--shop-muted)]">{receipt.items?.length || 0} item{receipt.items?.length === 1 ? '' : 's'} · ₹{Number(receipt.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div></div><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase ${blockingErrors.length ? 'bg-rose-400/10 text-rose-800' : (noChanges || row.existingReceipt && importMode === 'create') ? 'bg-amber-400/10 text-amber-800' : 'bg-emerald-400/10 text-emerald-800'}`}>{blockingErrors.length ? 'Failed' : noChanges ? 'No changes' : row.existingReceipt && importMode === 'create' ? 'Skipped' : row.existingReceipt ? 'Update' : 'New'}</span></div>
                    {blockingErrors.length > 0 && <ul className="mt-3 space-y-1 border-t border-rose-400/10 pt-3 text-[11px] text-rose-800">{blockingErrors.map(error => <li key={error}>{error}</li>)}</ul>}
                    {changes.length > 0 && <details className="border-t border-[var(--shop-border)]" data-lenis-prevent="true">
                      <summary className="cursor-pointer list-none px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-[#805d23] hover:bg-[var(--shop-elevated)] [&::-webkit-details-marker]:hidden">Preview {changes.length} {changes.length === 1 ? 'change' : 'changes'}</summary>
                      <div className="grid gap-px bg-[var(--shop-elevated)] sm:grid-cols-2">
                        {changes.map(change => <div key={change.key} className="min-w-0 bg-[var(--shop-surface)] p-3">
                          <span className="block text-[8px] font-bold uppercase tracking-[0.14em] text-[var(--shop-muted)]">{change.label}</span>
                          {change.isNew ? <strong className="mt-1 block break-words text-[11px] font-medium text-emerald-800">{change.after}</strong> : <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-[11px]"><span className="break-words text-[var(--shop-muted)] line-through">{change.before || 'Empty'}</span><span className="text-[var(--shop-muted)]">→</span><strong className="break-words font-medium text-[var(--shop-text)]">{change.after || 'Empty'}</strong></div>}
                        </div>)}
                      </div>
                    </details>}
                  </div>;
                })}
                {importResult && <div className={`rounded-xl border p-4 text-xs ${importResult.failures?.length ? 'border-rose-400/20 bg-rose-400/[0.05] text-rose-800' : 'border-emerald-400/20 bg-emerald-400/[0.05] text-emerald-800'}`}>
                  <strong className="block text-sm">Import result</strong>
                  <p className="mt-1 text-[11px] opacity-80">{importResult.created || 0} created, {importResult.updated || 0} updated, {importResult.skipped?.length || 0} skipped, {importResult.failures?.length || 0} failed.</p>
                  {importResult.skipped?.length > 0 && <div className="mt-3 space-y-1 border-t border-[var(--shop-border)] pt-3 text-amber-800">{importResult.skipped.map((item, index) => <div key={`${item.receiptNumber}-${index}`}>Row {item.rowNumber || '?'} · {item.receiptNumber || 'No number'}: {item.reason || 'Duplicate receipt.'}</div>)}</div>}
                  {importResult.failures?.length > 0 && <div className="mt-3 space-y-1 border-t border-[var(--shop-border)] pt-3">{importResult.failures.map((failure, index) => <div key={`${failure.receiptNumber}-${index}`}>Row {failure.rowNumber || '?'} · {failure.receiptNumber || 'No number'}: {failure.message || 'Unknown save error.'}</div>)}</div>}
                </div>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--shop-border)] bg-[var(--shop-surface)] p-4 sm:px-5">
                <button onClick={downloadReceiptImportTemplate} className="text-[10px] font-bold uppercase tracking-wider text-[var(--shop-muted)] hover:text-[var(--shop-text)]">Download template</button>
                <div className="flex gap-2"><button onClick={() => setIsImportReviewOpen(false)} disabled={isImporting} className="rounded-xl border border-[var(--shop-border)] px-4 py-2.5 text-xs font-bold text-[var(--shop-text)]">Cancel</button><button onClick={confirmReceiptImport} disabled={isImporting || !readyImportRows.length} className="rounded-xl bg-[#a5252e] px-4 py-2.5 text-xs font-bold text-[#fff] disabled:cursor-not-allowed disabled:opacity-40">{isImporting ? 'Importing...' : `Import ${readyImportRows.length}`}</button></div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[160] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => !isDeleting && setDeleteTarget(null)}>
            <motion.div initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }} className="w-full max-w-md rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-6 shadow-2xl" onClick={event => event.stopPropagation()}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-800">Permanent removal</p>
                  <h3 className="mt-2 text-xl font-semibold text-[var(--shop-text)]">Delete {deleteTarget.receiptNumber}?</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--shop-muted)]">This receipt and its generated receipt files will be removed permanently. The related sale and inventory record will remain unchanged.</p>
                </div>
                <button type="button" onClick={() => setDeleteTarget(null)} disabled={isDeleting} className="rounded-lg border border-[var(--shop-border)] p-2 text-[var(--shop-muted)] hover:text-[var(--shop-text)]"><X size={16} /></button>
              </div>
              <div className="mt-5 flex justify-end gap-3">
                <button type="button" onClick={() => setDeleteTarget(null)} disabled={isDeleting} className="rounded-xl border border-[var(--shop-border)] px-4 py-2.5 text-xs font-bold text-[var(--shop-text)]">Keep receipt</button>
                <button type="button" onClick={confirmDelete} disabled={isDeleting} className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-xs font-bold text-rose-800 disabled:opacity-40">{isDeleting ? 'Deleting...' : 'Delete permanently'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SCREEN PREVIEW MODAL (no-print) */}
      <AnimatePresence>
        {activeReceiptPreview && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm no-print"
            onClick={() => setActiveReceiptPreview(null)}>
            <motion.div initial={{ scale:0.95, y:20 }} animate={{ scale:1, y:0 }} exit={{ scale:0.95, y:20 }}
              className="bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-4 sm:p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto flex flex-col gap-4 sm:gap-5 shadow-2xl"
              onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center pb-3 border-b border-[var(--shop-border)]">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[var(--shop-text)]">Receipt Preview</h3>
                  <p className="text-xs text-[var(--shop-muted)] mt-0.5 font-mono">Ref: {activeReceiptPreview.receiptNumber}</p>
                </div>
                <button onClick={() => setActiveReceiptPreview(null)} className="text-[var(--shop-muted)] hover:text-[var(--shop-text)] cursor-pointer"><X size={20} /></button>
              </div>
              <div className="rounded-xl shadow-inner overflow-x-auto">
                <ReceiptBody r={activeReceiptPreview} />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button onClick={() => setActiveReceiptPreview(null)}
                  className="px-5 sm:px-6 py-2.5 rounded-lg bg-[var(--shop-elevated)] border border-[var(--shop-border)] hover:bg-[var(--shop-elevated)] text-[var(--shop-text)] font-semibold text-xs sm:text-sm cursor-pointer transition-colors">Close</button>
                <button onClick={() => { window.print(); setTimeout(() => setActiveReceiptPreview(null), 250); }}
                  className="px-5 sm:px-6 py-2.5 rounded-lg bg-[#a5252e] hover:bg-[#8d1d26] text-[#fff] font-bold flex items-center gap-2 text-xs sm:text-sm cursor-pointer transition-colors">
                  <FileText size={16} /> Print / Save PDF
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PRINT-ONLY PORTAL */}
      {activeReceiptPreview && createPortal(
        <div className="printable-receipt-wrapper hidden print:block">
          <ReceiptBody r={activeReceiptPreview} forPrint />
        </div>,
        document.body
      )}
    </div>
  );
}
