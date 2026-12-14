import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function ShopSelect({ label, value, options, onChange, onOpen, compact = false, searchable = false }) {
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const [placement, setPlacement] = useState({ above: false, height: 240 });
  const searchInput = useRef(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(null);
  const open = active !== null;
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  const visibleOptions = query.trim() ? options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase())) : options;

  function showOptions() {
    onOpen?.();
    setQuery('');
    setActive(selected);
  }

  useEffect(() => {
    if (!open) return;
    function position() {
      const bounds = root.current.getBoundingClientRect();
      const nextBelow = window.innerHeight - bounds.bottom;
      const above = nextBelow < 300 && bounds.top > nextBelow;
      const available = (above ? bounds.top : nextBelow) - 18;
      const chrome = (searchInput.current?.offsetHeight ?? 0) + 20;
      setPlacement({ above, height: Math.max(24, Math.min(240, available - chrome)) });
    }
    position();
    (searchable ? searchInput.current : list.current)?.focus({ preventScroll: true });
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, { passive: true });
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setActive(null);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position);
    };
  }, [open, searchable]);

  useEffect(() => {
    const viewport = list.current;
    const option = viewport?.children[active];
    if (!option) return;
    const bounds = viewport.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.top < bounds.top) viewport.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) viewport.scrollTop += row.bottom - bounds.bottom;
  }, [active, placement.height, visibleOptions.length]);

  function close() {
    setActive(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function select(index) {
    if (!visibleOptions[index]) return;
    onChange(visibleOptions[index].value);
    close();
  }

  function handleKey(event) {
    switch (event.key) {
      case 'ArrowDown': setActive(Math.max(0, Math.min(active + 1, visibleOptions.length - 1))); break;
      case 'ArrowUp': setActive(Math.max(active - 1, 0)); break;
      case 'Home': if (event.target === searchInput.current) return; setActive(0); break;
      case 'End': if (event.target === searchInput.current) return; setActive(Math.max(0, visibleOptions.length - 1)); break;
      case 'Enter':
        select(active); break;
      case ' ': if (event.target === searchInput.current) return; select(active); break;
      case 'Escape': close(); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div ref={root} className="relative min-w-0" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setActive(null);
    }}>
      {!compact && <span className="block text-sm text-white/80">{label}</span>}
      <button ref={trigger} type="button" aria-label={label} aria-describedby={`${id}-value`}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
        className={`shop-field flex w-full items-center justify-between gap-2 px-3 text-left${compact ? ' shop-browse-brand' : ' mt-1'}`}
        onClick={() => open ? setActive(null) : showOptions()}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            showOptions();
          }
        }}>
        <span id={`${id}-value`} className="truncate">{options[selected]?.label}</span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-white/60 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className={`shop-options absolute inset-x-0 z-30 overflow-hidden rounded-xl border border-white/20 bg-[#171717] p-1 shadow-xl ${placement.above ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
        {searchable && <input ref={searchInput} className="shop-select-search" placeholder="Find a brand" aria-label="Find a brand"
          role="combobox" aria-expanded="true" aria-controls={id} aria-autocomplete="list"
          aria-activedescendant={visibleOptions.length ? `${id}-${active}` : undefined}
          value={query} onChange={event => { setQuery(event.target.value); setActive(0); }} onKeyDown={handleKey} />}
        <ul ref={list} data-lenis-prevent id={id} role="listbox" aria-label={label} tabIndex={-1}
          aria-activedescendant={visibleOptions.length ? `${id}-${active}` : undefined} onKeyDown={handleKey}
          className="overflow-y-auto overscroll-contain [scrollbar-width:thin]" style={{ maxHeight: placement.height }}>
        {visibleOptions.map((option, index) => (
          <li key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value === value}
            data-active={index === active} onMouseDown={event => event.preventDefault()} onClick={() => select(index)}
            className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm hover:bg-white/10 data-[active=true]:bg-white/10">
            <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
            {option.value === value && <Check size={16} aria-hidden="true" className="shrink-0 text-[#E6C879]" />}
          </li>
        ))}
        </ul>
        {visibleOptions.length === 0 && <p className="px-2 py-3 text-sm" role="status">No matching brands</p>}
      </div>}
    </div>
  );
}
