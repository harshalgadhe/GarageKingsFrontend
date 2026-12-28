import React from 'react';
import { ShoppingBag, FolderOpen, Users, Receipt, TrendingUp, Package, Ticket, Settings, Activity, ChevronDown, LogOut, ArrowUpRight, Wrench } from 'lucide-react';

const daily = [
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'catalog', label: 'Catalog', icon: FolderOpen },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'receipts', label: 'Receipts', icon: Receipt },
  { id: 'dashboard', label: 'Overview', icon: TrendingUp },
];
const tools = [
  { id: 'bi', label: 'Business Intelligence', icon: TrendingUp },
  { id: 'collector-picks', label: 'Collector Picks', icon: Package },
  { id: 'sale', label: 'Sale', icon: Ticket },
  { id: 'coupons', label: 'Coupons', icon: Ticket },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'diagnostics', label: 'Diagnostics', icon: Activity },
];
export const ADMIN_TABS = [...daily, ...tools];

export default function AdminSidebar({ adminTab, setAdminTab, handleLogout, unresolvedErrorCount = 0 }) {
  const activeTool = tools.find(tab => tab.id === adminTab);
  const tabButton = (tab, compact = false) => {
    const Icon = tab.icon;
    return <button key={tab.id} type="button" onClick={() => setAdminTab(tab.id)}
      aria-current={adminTab === tab.id ? 'page' : undefined}
      className={'flex min-h-11 w-full items-center rounded-lg border border-transparent py-2 font-semibold text-[var(--shop-muted)] hover:bg-[var(--shop-elevated)] hover:text-[var(--shop-text)] ' + (compact ? 'flex-col gap-1 px-1 text-[10px] sm:text-xs lg:flex-row lg:gap-2 lg:px-3 lg:text-sm' : 'gap-2 px-3 text-left text-sm')}>
      <Icon size={16} className="shrink-0" aria-hidden="true" /><span>{tab.label}</span>
      {tab.id === 'diagnostics' && unresolvedErrorCount > 0 && <span className="ml-auto text-xs text-[var(--shop-accent)]">{unresolvedErrorCount > 99 ? '99+' : unresolvedErrorCount}</span>}
    </button>;
  };
  return <aside aria-label="Admin navigation" className="h-fit shrink-0 rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-2 lg:sticky lg:top-24 lg:w-56 lg:p-3">
    <p className="mb-2 hidden px-3 text-xs font-semibold text-[var(--shop-muted)] lg:block">Manage your store</p>
    <nav aria-label="Daily tasks" className="grid grid-cols-5 gap-1 lg:flex lg:flex-col">
      {daily.map(tab => tabButton(tab, true))}
    </nav>
    <details open={activeTool ? true : undefined} className="mt-2 border-t border-[var(--shop-border)] pt-2">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[var(--shop-muted)]">
        <Wrench size={16} aria-hidden="true" /><span>{activeTool ? 'Tools / ' + activeTool.label : 'Tools'}</span>
        {unresolvedErrorCount > 0 && !activeTool && <span className="text-xs text-[var(--shop-accent)]">{unresolvedErrorCount} alerts</span>}
        <ChevronDown size={15} className="ml-auto" aria-hidden="true" />
      </summary>
      <nav aria-label="Store tools" className="mt-1 grid grid-cols-2 gap-1 lg:flex lg:flex-col">
        {tools.map(tab => tabButton(tab))}
        <a href="https://analytics.google.com/analytics/web/#/p569300564/reports/intelligenthome" target="_blank" rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--shop-muted)] hover:bg-[var(--shop-elevated)]">
          Analytics <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
        </a>
      </nav>
    </details>
    <button type="button" onClick={handleLogout} className="mt-2 flex min-h-11 w-full items-center gap-2 border-t border-[var(--shop-border)] px-3 text-sm text-[var(--shop-muted)]">
      <LogOut size={16} aria-hidden="true" />Sign out
    </button>
  </aside>;
}
