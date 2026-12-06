import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import ShopSelect from './ShopSelect';

const scales = ['1:64', '1:43', '1:32', '1:24', '1:18'].map(value => ({ value, label: value }));

export default function CommandBar({
  searchQuery, setSearchQuery, brandFilter, setBrandFilter, scaleFilter, setScaleFilter,
  inStockOnly, preBookingOnly, setAvailability, backendBrands, totalItems, updatingResults, onResetFilters, onOpenBrands,
}) {
  const active = inStockOnly ? 'stock' : preBookingOnly ? 'preorder' : 'all';
  const [expanded, setExpanded] = useState(false);
  const filterCount = Number(brandFilter !== 'All') + Number(scaleFilter !== 'All');
  const hasFilters = searchQuery || brandFilter !== 'All' || scaleFilter !== 'All' || active !== 'all';
  return (
    <section aria-label="Product filters" className="mx-auto max-w-7xl space-y-4 px-4 pt-5 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="min-w-0 text-sm text-white/70">
          Search
          <span className="relative mt-1 block">
            <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-white/50" />
            <input id="marketplace-search-input" type="search" value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)} placeholder="Model, brand or SKU"
              className="shop-field w-full pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden" />
            {searchQuery && <button type="button" aria-label="Clear search" onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center text-white/70"><X size={16} /></button>}
          </span>
        </label>
        <button type="button" className="shop-field flex items-center gap-2 px-3 sm:hidden"
          aria-expanded={expanded} aria-controls="garage-more-filters" onClick={() => setExpanded(value => !value)}>
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters
          {filterCount > 0 && <span className="shop-filter-count text-[#E6C879]">{filterCount}</span>}
        </button>
        <div id="garage-more-filters" className={`${expanded ? 'grid' : 'hidden'} col-span-2 grid-cols-2 gap-3 sm:contents`}>
          <ShopSelect label="Brand" value={brandFilter} onChange={setBrandFilter} onOpen={onOpenBrands}
            options={[
              { value: 'All', label: 'All brands' },
              ...(!backendBrands.some(brand => brand.name === brandFilter) && brandFilter !== 'All' ? [{ value: brandFilter, label: brandFilter }] : []),
              ...backendBrands.map(({ name }) => ({ value: name, label: name })),
            ]} />
          <ShopSelect label="Scale" value={scaleFilter} onChange={setScaleFilter}
            options={[{ value: 'All', label: 'All scales' }, ...scales]} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Availability">
          {[['all', 'All models'], ['stock', 'In stock'], ['preorder', 'Pre-order']].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={active === value} onClick={() => setAvailability(value)}
              className="shop-availability min-h-11 rounded-full border px-3 text-sm">
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-sm text-white/60">
          <span role="status">{updatingResults ? 'Updating results…' : `${totalItems} ${totalItems === 1 ? 'model' : 'models'}`}</span>
          {hasFilters && <button type="button" onClick={onResetFilters} className="shop-secondary">Clear filters</button>}
        </div>
      </div>
    </section>
  );
}
