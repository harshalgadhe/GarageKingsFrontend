import { LoadingWheel } from '../PageLoader';
import React, { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';

const API_BASE_URL = '/api/v1';

/**
 * Reusable Product Typeahead Component
 * Triggers API search ONLY when 3 or more characters are entered (400ms debounced).
 */
export default function ProductTypeahead({ onSelectProduct, placeholder = "Type 3+ letters to search catalog..." }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState('');
  const containerRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced API fetch: Only triggers when query length >= 3
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true); setSearchError('');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/admin/products?page=1&limit=15&search=${encodeURIComponent(trimmed)}`, {
          credentials: 'include', signal: controller.signal
        });
        if (!res.ok) throw new Error('Could not load matching products.');
        if (!controller.signal.aborted) {
          const data = await res.json();
          const items = data.products || data.items || data.data || (Array.isArray(data) ? data : []);
          setSuggestions(items);
        }
      } catch (err) {
        if (!controller.signal.aborted) setSearchError('Could not load products. Try searching again.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, 400);

    return () => { controller.abort(); clearTimeout(timer); };
  }, [query]);

  return (
    <div ref={containerRef} className="relative w-full sm:w-72">
      <div className="relative">
        <input
          type="text"
          placeholder={placeholder}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={e => {
            setQuery(e.target.value);
            setIsLoading(e.target.value.trim().length >= 3);
            setIsOpen(true);
          }}
          className="w-full bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 transition-colors"
        />
        <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
      </div>

      {isOpen && query.trim().length >= 3 && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-full sm:w-80 bg-[var(--shop-surface)] border border-[var(--shop-border)] rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
          {isLoading ? (
            <div role="status" className="shop-loading py-3 text-xs"><LoadingWheel /><span>Searching products…</span></div>
          ) : searchError ? <p role="alert" className="p-3 text-sm">{searchError}</p> : suggestions.length === 0 ? (
            <div className="p-3 text-center text-xs text-zinc-500">No matching products found.</div>
          ) : (
            suggestions.map(car => (
              <button
                key={car.id}
                type="button"
                onClick={() => {
                  onSelectProduct(car);
                  setQuery('');
                  setIsOpen(false);
                }}
                className="w-full text-left px-3 py-2 border-b border-[var(--shop-border)] hover:bg-blue-500/10 transition-colors flex justify-between items-center group cursor-pointer"
              >
                <div className="truncate pr-2">
                  <span className="text-[11px] font-bold text-white block truncate">{car.brand} {car.name}</span>
                  {car.grade && <span className="text-[9px] text-zinc-400 font-mono">{car.grade}</span>}
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">₹{car.price || car.sellingPrice || 0}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
