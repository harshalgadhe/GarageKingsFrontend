import React from 'react';
import { 
  TrendingUp, FolderOpen, Receipt, Package, ShoppingBag, 
  Truck, Users, BarChart3, Bell, Settings, Activity, Ticket,
  ChevronLeft, ChevronRight, LogOut 
} from 'lucide-react';

export const ADMIN_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: TrendingUp },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'catalog', label: 'Catalog', icon: FolderOpen },
  { id: 'collector-picks', label: 'Collector Picks', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'receipts', label: 'Receipts', icon: Receipt },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'coupons', label: 'Coupons', icon: Ticket },
  { id: 'sale', label: 'Sale', icon: Ticket },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'diagnostics', label: 'Diagnostics', icon: Activity }
];

export default function AdminSidebar({
  adminTab,
  setAdminTab,
  isSidebarCollapsed,
  setIsSidebarCollapsed,
  handleLogout,
  unresolvedErrorCount = 0
}) {

  return (
    <aside className={`scrollbar-none flex h-fit flex-shrink-0 flex-row gap-1.5 overflow-x-auto rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] transition-all duration-200 lg:sticky lg:top-24 lg:flex-col lg:overflow-x-visible ${
      isSidebarCollapsed ? 'lg:w-16 p-2 items-center' : 'lg:w-60 p-3'
    }`}>
      {/* Desktop collapse toggle */}
      <div className={`hidden lg:flex items-center w-full pb-2 mb-1 border-b border-[var(--shop-border)] ${
        isSidebarCollapsed ? 'justify-center' : 'justify-between'
      }`}>
        {!isSidebarCollapsed && (
          <span className="text-[10px] font-black uppercase tracking-widest text-[var(--shop-muted)] px-1">
            Operations
          </span>
        )}
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed(prev => !prev)}
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`p-1.5 rounded-lg bg-[#f2f2f2] hover:bg-[#f2f2f2] text-[var(--shop-muted)] hover:text-white transition-colors cursor-pointer border-none ${
            isSidebarCollapsed ? 'mx-auto flex items-center justify-center' : 'ml-auto'
          }`}
        >
          {isSidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {ADMIN_TABS.map(tab => {
        const Icon = tab.icon;
        const active = adminTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setAdminTab(tab.id)}
            aria-current={active ? "page" : undefined}
            title={isSidebarCollapsed ? tab.label : undefined}
            className={`relative flex items-center ${
              isSidebarCollapsed ? 'justify-center w-10 h-10 p-0 mx-auto' : 'gap-3 px-3.5 py-2'
            } min-h-11 rounded-lg text-sm font-semibold transition-all whitespace-nowrap lg:w-full cursor-pointer border ${
              active 
                ? 'border-[#C8AE7D]/25 bg-[#C8AE7D]/[0.09] text-[#805d23] shadow-[inset_0_1px_0_rgba(255,255,255,.04)]'
                : 'border-transparent text-[var(--shop-muted)] hover:bg-[#f2f2f2] hover:text-white'
            }`}
          >
            <Icon size={15} className="flex-shrink-0" />
            {!isSidebarCollapsed && <span className="flex-1 text-left">{tab.label}</span>}
            {tab.id === 'diagnostics' && unresolvedErrorCount > 0 && (
              <span className={`${isSidebarCollapsed ? 'absolute -right-1 -top-1' : ''} min-w-5 rounded-full border border-rose-400/30 bg-rose-400/15 px-1.5 py-0.5 text-center text-[9px] font-black text-rose-800`}>
                {unresolvedErrorCount > 99 ? '99+' : unresolvedErrorCount}
              </span>
            )}
          </button>
        );
      })}
      
      <div className="hidden lg:block border-t border-[var(--shop-border)] my-1.5 w-full" />
      
      <button
        onClick={handleLogout}
        title={isSidebarCollapsed ? "Sign Out" : undefined}
        className={`flex items-center ${
          isSidebarCollapsed ? 'justify-center w-10 h-10 p-0 mx-auto' : 'gap-3 px-3.5 py-2'
        } min-h-11 rounded-lg text-sm font-semibold text-zinc-400 hover:text-white hover:bg-[#f2f2f2] border border-transparent transition-all lg:w-full cursor-pointer`}
      >
        <LogOut size={15} className="flex-shrink-0" />
        {!isSidebarCollapsed && <span>Sign Out</span>}
      </button>
    </aside>
  );
}
