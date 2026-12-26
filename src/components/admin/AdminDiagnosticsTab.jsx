import React from 'react';
import { Search, AlertTriangle } from 'lucide-react';
import Pagination from './Pagination';

export default function AdminDiagnosticsTab({
  telemetrySearch,
  setTelemetrySearch,
  telemetryFilter,
  setTelemetryFilter,
  handleClearErrors,
  telemetryErrors,
  handleAcknowledgeError,
  telemetryPage,
  telemetryTotalPages,
  setTelemetryPage,
  telemetrySummary = {},
  telemetryLoading = false,
  telemetryLoadError = '',
  refreshTelemetry
}) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--shop-border)] pb-4">
        <h3 className="text-base font-semibold text-[var(--shop-text)]">Application errors</h3>
        <p className="mt-1 text-sm text-[var(--shop-muted)]">Review reported storefront and API errors. Infrastructure health and alarms are monitored in AWS CloudWatch.</p>
      </div>
      {/* Sub-tab Content: Telemetry Errors */}
      {(
        <div className="space-y-6">
          {telemetryLoadError && (
            <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.07] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-amber-800">Diagnostics temporarily unavailable</p>
                <p className="mt-1 text-[11px] text-[var(--shop-text)]">{telemetryLoadError}</p>
              </div>
              <button onClick={refreshTelemetry} className="shrink-0 rounded-xl border border-amber-300/20 bg-amber-300/10 px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-amber-800 hover:bg-amber-300/15">
                Retry now
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Unresolved groups', value: telemetrySummary.unresolvedGroups || 0, tone: 'text-rose-800' },
              { label: 'Occurrences (24h)', value: telemetrySummary.occurrences24h || 0, tone: 'text-amber-800' },
              { label: 'Affected endpoints', value: telemetrySummary.affectedEndpoints || 0, tone: 'text-[#805d23]' },
              { label: 'Slow requests (24h)', value: telemetrySummary.slowRequests24h || 0, tone: 'text-[var(--shop-text)]' }
            ].map(metric => (
              <div key={metric.label} className="rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-4">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--shop-muted)]">{metric.label}</p>
                <p className={`mt-2 text-2xl font-semibold tabular-nums ${metric.tone}`}>{telemetryLoading ? '...' : metric.value}</p>
              </div>
            ))}
          </div>

          {/* Actions & Filters */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-xl px-3.5 py-2 w-full max-w-xs">
                <Search size={12} className="text-[var(--shop-muted)]" />
                <input
                  type="text"
                  placeholder="Search error messages..."
                  value={telemetrySearch}
                  onChange={(e) => setTelemetrySearch(e.target.value)}
                  className="bg-transparent border-none text-[11px] text-[var(--shop-text)] placeholder-zinc-600 focus:outline-none w-full"
                />
              </div>
              
              <select
                value={telemetryFilter}
                onChange={(e) => setTelemetryFilter(e.target.value)}
                className="bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-xl px-3 py-2 text-[11px] text-[var(--shop-text)] focus:outline-none focus:border-[#ff5500]/50"
              >
                <option value="false">Unresolved Errors</option>
                <option value="true">Resolved Errors</option>
                <option value="all">All Logs</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={refreshTelemetry} className="rounded-xl border border-[var(--shop-border)] bg-[#f2f2f2] px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--shop-text)] transition-colors hover:bg-[#f2f2f2] hover:text-[var(--shop-text)]">
                Refresh
              </button>
              <button
                onClick={handleClearErrors}
                className="bg-red-950/30 border border-red-500/20 text-red-400 hover:bg-red-950/50 hover:text-red-800 font-extrabold text-[10px] px-3.5 py-2 rounded-xl uppercase tracking-wider transition-colors cursor-pointer"
              >
                Clear Logged Errors
              </button>
            </div>
          </div>

          {/* Telemetry Error Cards */}
          <div className="space-y-4">
            {telemetryErrors.length === 0 ? (
              <div className="bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-12 text-center text-[var(--shop-muted)] text-xs font-mono">
                No error logs matching your filters.
              </div>
            ) : (
              telemetryErrors.map((err) => {
                const isAcknowledgeable = !err.acknowledged;
                const occurrenceCount = err.occurrenceCount || err.seen_count || err.occurrences || 0;
                const firstSeen = err.firstOccurrence || err.first_seen;
                const lastSeen = err.lastOccurrence || err.last_seen;
                const stack = err.stackTrace || err.stack;
                const correlationId = err.latestCorrelationId || err.correlation_id;
                const source = err.errorType || err.source || 'Backend';
                const url = err.endpoint || err.route || err.latestUrl || err.url || 'Internal operation';
                return (
                  <div key={err.fingerprint} className="bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-2xl p-5 space-y-4 relative group">
                    {/* Tags row */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                        String(source).toLowerCase() === 'frontend' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                      }`}>
                        {source}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-red-500/10 text-red-400 border border-red-500/20">
                        {err.category}
                      </span>
                      <div className="ml-auto flex items-center gap-3">
                        <span className="text-[9px] text-[var(--shop-muted)] font-mono">
                          Occurrences: <span className="font-bold text-[var(--shop-text)]">{occurrenceCount}</span>
                        </span>
                        {isAcknowledgeable && (
                          <button
                            onClick={() => handleAcknowledgeError(err.fingerprint)}
                            className="bg-[#ff5500]/10 border border-[#ff5500]/30 hover:bg-[#ff5500]/20 text-[#ff5500] font-extrabold text-[9px] px-2.5 py-1 rounded-lg uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Error Header */}
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-red-400 leading-snug">
                        {err.message}
                      </h4>
                      <p className="text-[10px] text-[var(--shop-muted)] font-mono mt-1 break-all">Route: {url}</p>
                    </div>

                    {/* Stack trace section */}
                    {stack && (
                      <details className="group/details">
                        <summary className="text-[9px] font-bold text-[var(--shop-muted)] uppercase tracking-widest cursor-pointer hover:text-[var(--shop-text)] list-none select-none flex items-center gap-1">
                          <span>▶</span> <span>Toggle Trace Stack</span>
                        </summary>
                        <pre className="mt-3 p-3 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-xl text-[9px] font-mono text-zinc-400 leading-relaxed overflow-x-auto select-text" data-lenis-prevent="true">
                          {stack}
                        </pre>
                      </details>
                    )}

                    {/* Trace footer */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-[var(--shop-border)] text-[9px] font-mono text-[var(--shop-muted)]">
                      <span>Seen: {firstSeen ? new Date(firstSeen).toLocaleString('en-IN') : 'N/A'} to {lastSeen ? new Date(lastSeen).toLocaleString('en-IN') : 'N/A'}</span>
                      {correlationId && (
                        <span className="bg-[var(--shop-elevated)] border border-[var(--shop-border)] px-2 py-0.5 rounded text-[9px] font-mono text-[var(--shop-muted)] select-all cursor-copy" title="Click to copy Correlation ID">
                          CID: {correlationId}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <Pagination
            currentPage={telemetryPage}
            totalPages={telemetryTotalPages}
            onPageChange={setTelemetryPage}
          />
        </div>
      )}

    </div>
  );
}
