import { useEffect, useId, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import ShopSelect from './ShopSelect';

const scales = ['1:64', '1:43', '1:32', '1:24', '1:18'];
export const defaultCatalogFilters = { brand: 'All', scale: 'All', sort: 'newest', availability: 'available' };
const tabs = [['all', 'All models'], ['in-stock', 'In stock'], ['pre-order', 'Pre-orders']];

export default function CommandBar({ filters, orderType, onOrderType, onApply, brands, onOpenBrands, search, totalItems, updatingResults, onClear, searchMode = false }) {
  const dialog = useRef(null);
  const radioGroup = useId();
  const trigger = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const { brand, scale, sort, availability } = filters;
  const [draft, setDraft] = useState({ ...filters, orderType });
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    function resize(event) {
      dialog.current?.close();
      setExpanded(false);
      setDesktop(event.matches);
    }
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    setDraft({ brand, scale, sort, availability, orderType });
  }, [brand, scale, sort, availability, orderType]);
  useEffect(() => {
    if (desktop) onOpenBrands();
  }, [desktop, onOpenBrands]);
  const count = Object.keys(defaultCatalogFilters).filter(key => filters[key] !== defaultCatalogFilters[key]).length;
  const close = () => dialog.current?.close();
  function open() {
    if (dialog.current?.open) { close(); return; }
    setDraft({ ...filters, orderType });
    onOpenBrands();
    dialog.current?.showModal();
    setExpanded(true);
  }
  const change = (key, value) => {
    if (desktop) onApply({ ...filters, [key]: value });
    else setDraft(current => ({ ...current, [key]: value }));
  };
  const values = desktop ? { ...filters, orderType } : draft;
  const brandNames = [...new Set(brands.map(brand => brand.name).concat(values.brand === 'All' ? [] : [values.brand]))];
  const options = (defaultLabel, names) => [{ value: 'All', label: defaultLabel }, ...names.map(name => ({ value: name, label: name }))];
  const optionsByField = {
    brand: options('All brands', brandNames),
    scale: options('All scales', [...new Set([...scales, ...(values.scale === 'All' ? [] : [values.scale])])]),
    sort: [{ value: 'newest', label: 'Newest first' }, { value: 'price-asc', label: 'Price: low to high' }, { value: 'price-desc', label: 'Price: high to low' }],
  };
  function select(key, label) {
    return desktop
      ? <ShopSelect label={label} value={values[key]} options={optionsByField[key]} onChange={value => change(key, value)} searchable={key === 'brand'} />
      : <label>{label}<select value={values[key]} onChange={event => change(key, event.target.value)}>
        {optionsByField[key].map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select></label>;
  }

  const apply = (event) => {
    event.preventDefault();
    const { orderType: nextType, ...nextFilters } = draft;
    onApply(nextFilters, nextType);
    if (!searchMode) onOrderType(nextType);
    if (!desktop) close();
  };
  const fields = <>
    <fieldset className="catalog-model-type">
      <legend>Model type</legend>
      {tabs.map(([value, label]) => <label key={value}><input type="radio" name={radioGroup} checked={values.orderType === value}
        onChange={() => desktop ? onOrderType(value) : change('orderType', value)} />{label}</label>)}
    </fieldset>
    <div className="catalog-filter-fields">
      {select('brand', 'Brand')}
      {select('scale', 'Scale')}
      {select('sort', 'Sort by')}
      <label className="catalog-filter-check">
        <input type="checkbox" checked={values.availability !== 'available'} onChange={event => change('availability', event.target.checked ? 'sold-out' : 'available')} />
        Sold-out models only
      </label>
    </div>
    {!desktop && <div className="catalog-filter-actions"><button type="button" className="shop-secondary" onClick={() => setDraft({ ...defaultCatalogFilters, orderType: 'all' })}>Reset</button><button type="submit" className="shop-primary">Apply filters</button></div>}
  </>;

  return <section aria-label="Product filters" className={searchMode ? 'catalog-search-filters catalog-filter-block' : 'catalog-filter-block'}>
    <div className="catalog-heading">
      <div className="min-w-0">
        <h2>{searchMode ? 'Search filters' : search ? `Results for “${search}”` : 'Latest models'}</h2>
        {!searchMode && <p role="status">{updatingResults ? 'Updating results…' : `${totalItems} ${totalItems === 1 ? 'model' : 'models'}`}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!desktop && (count > 0 || search || orderType !== 'all') && <button type="button" className="shop-secondary" onClick={onClear}>Clear filters</button>}
        {!desktop && <button ref={trigger} type="button" className="shop-secondary catalog-filters-trigger" aria-expanded={expanded} aria-controls="catalog-filter-panel" onClick={open}>
          <SlidersHorizontal size={17} aria-hidden="true" /> Filters{count > 0 && <span>{count}</span>}
        </button>}
      </div>
    </div>
    {desktop ? <div className="catalog-filters-inline" role="group" aria-label="Filter models">
      <div className="catalog-sidebar-title"><h2>Filters</h2>
        {(count > 0 || orderType !== 'all') && <button type="button" className="shop-secondary" onClick={onClear}>Clear</button>}
      </div>
      {fields}
    </div> : <dialog ref={dialog} id="catalog-filter-panel" className="catalog-popup catalog-filters" aria-labelledby="catalog-filter-heading"
      onClose={() => { setExpanded(false); trigger.current?.focus({ preventScroll: true }); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <form className="catalog-popup__body" onSubmit={apply}>
        <div className="catalog-popup__heading"><h2 id="catalog-filter-heading">Filter models</h2><button type="button" className="catalog-popup__close" aria-label="Close filters" onClick={close}><X size={19} /></button></div>
        {fields}
      </form>
    </dialog>}
  </section>;
}
