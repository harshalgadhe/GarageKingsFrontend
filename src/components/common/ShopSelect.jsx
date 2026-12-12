import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function ShopSelect({ label, value, options, onChange, onOpen, compact = false }) {
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const [active, setActive] = useState(null);
  const open = active !== null;
  const selected = Math.max(0, options.findIndex(option => option.value === value));

  function showOptions() {
    onOpen?.();
    setActive(selected);
  }

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setActive(null);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  useEffect(() => {
    if (active !== null) list.current?.children[active]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  function close() {
    setActive(null);
    trigger.current?.focus();
  }

  function select(index) {
    if (options[index]) onChange(options[index].value);
    close();
  }

  function handleKey(event) {
    switch (event.key) {
      case 'ArrowDown': setActive(Math.min(active + 1, options.length - 1)); break;
      case 'ArrowUp': setActive(Math.max(active - 1, 0)); break;
      case 'Home': setActive(0); break;
      case 'End': setActive(options.length - 1); break;
      case 'Enter':
      case ' ': select(active); break;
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
      {open && <ul ref={list} id={id} role="listbox" aria-label={label} tabIndex={-1}
        aria-activedescendant={`${id}-${active}`} onKeyDown={handleKey}
        className="shop-options absolute inset-x-0 top-full z-30 mt-2 max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-white/20 bg-[#171717] p-1 shadow-xl">
        {options.map((option, index) => (
          <li key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value === value}
            data-active={index === active} onMouseDown={event => event.preventDefault()} onClick={() => select(index)}
            className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm hover:bg-white/10 data-[active=true]:bg-white/10">
            <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
            {option.value === value && <Check size={16} aria-hidden="true" className="shrink-0 text-[#E6C879]" />}
          </li>
        ))}
      </ul>}
    </div>
  );
}
