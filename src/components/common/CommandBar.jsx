import { useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';

const scales = ['1:64', '1:43', '1:32', '1:24', '1:18'];
const defaults = { brand: 'All', scale: 'All', sort: 'newest', availability: 'available' };
const tabs = [['all', 'All models'], ['in-stock', 'In stock'], ['pre-order', 'Pre-orders']];

export default function CommandBar({ filters, orderType, onOrderType, onApply, brands, onOpenBrands, search, totalItems, updatingResults, onClear }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(defaults);
  const count = Object.keys(defaults).filter(key => filters[key] !== defaults[key]).length;
  const close = () => dialog.current?.close();
  function open() {
    setDraft(filters);
    onOpenBrands();
    dialog.current?.showModal();
  }
  const change = (key, value) => setDraft(current => ({ ...current, [key]: value }));

  return <section aria-label="Product filters" className="mx-auto max-w-7xl px-4 sm:px-6">
    <div className="catalog-availability" role="group" aria-label="Model availability">
      {tabs.map(([value, label]) => <button key={value} type="button" aria-pressed={orderType === value} onClick={() => onOrderType(value)}>{label}</button>)}
    </div>
    <div className="catalog-heading">
      <div className="min-w-0">
        <h2>{search ? `Results for “${search}”` : 'Latest models'}</h2>
        <p role="status">{updatingResults ? 'Updating results…' : `${totalItems} ${totalItems === 1 ? 'model' : 'models'}`}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(count > 0 || search || orderType !== 'all') && <button type="button" className="shop-secondary" onClick={onClear}>Clear filters</button>}
        <button type="button" className="shop-secondary catalog-filters-trigger" aria-haspopup="dialog" onClick={open}>
          <SlidersHorizontal size={17} aria-hidden="true" /> Filters{count > 0 && <span>{count}</span>}
        </button>
      </div>
    </div>
    <dialog ref={dialog} className="catalog-popup catalog-filters" aria-labelledby="catalog-filter-heading"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <form className="catalog-popup__body" onSubmit={event => { event.preventDefault(); onApply(draft); close(); }}>
        <div className="catalog-popup__heading"><h2 id="catalog-filter-heading">Filter models</h2><button type="button" className="catalog-popup__close" aria-label="Close filters" onClick={close}><X size={19} /></button></div>
        <div className="catalog-filter-fields">
          <label>Brand<select value={draft.brand} onChange={event => change('brand', event.target.value)}>
            <option value="All">All brands</option>
            {draft.brand !== 'All' && !brands.some(brand => brand.name === draft.brand) && <option>{draft.brand}</option>}
            {brands.map(brand => <option key={brand.name}>{brand.name}</option>)}
          </select></label>
          <label>Scale<select value={draft.scale} onChange={event => change('scale', event.target.value)}>
            <option value="All">All scales</option>
            {!scales.includes(draft.scale) && draft.scale !== 'All' && <option>{draft.scale}</option>}
            {scales.map(scale => <option key={scale}>{scale}</option>)}
          </select></label>
          <label>Sort by<select value={draft.sort} onChange={event => change('sort', event.target.value)}>
            <option value="newest">Newest first</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option>
          </select></label>
          <label className="catalog-filter-check"><input type="checkbox" checked={draft.availability === 'sold-out'} onChange={event => change('availability', event.target.checked ? 'sold-out' : 'available')} /> Show sold-out models only</label>
        </div>
        <div className="catalog-filter-actions"><button type="button" className="shop-secondary" onClick={() => setDraft(defaults)}>Reset</button><button type="submit" className="shop-primary">Apply filters</button></div>
      </form>
    </dialog>
  </section>;
}
