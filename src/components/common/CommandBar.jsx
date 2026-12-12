import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import ShopSelect from './ShopSelect';

const scales = ['1:64', '1:43', '1:32', '1:24', '1:18'].map(value => ({ value, label: value }));
const sortOptions = [
  { value: 'newest', label: 'Recently added' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

export default function CommandBar({
  searchQuery, setSearchQuery, brandFilter, setBrandFilter, scaleFilter, setScaleFilter,
  availability, setAvailability, orderType, setOrderType, sort, setSort,
  backendBrands, totalItems, updatingResults, onResetFilters, onOpenBrands,
}) {
  const [expanded, setExpanded] = useState(false);
  const filterCount = Number(scaleFilter !== 'All') + Number(sort !== 'newest')
    + Number(availability !== 'available') + Number(orderType !== 'all') + Number(brandFilter !== 'All');
  const hasFilters = searchQuery || filterCount > 0;
  return (
    <section aria-label="Product filters" className="mx-auto max-w-7xl space-y-4 px-4 pt-5 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(5,minmax(0,1fr))]">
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
        <div id="garage-more-filters" className={`${expanded ? 'grid' : 'hidden'} col-span-full grid-cols-2 gap-3 sm:contents`}>
          <ShopSelect label="Availability" value={availability} onChange={setAvailability}
            options={[{ value: 'available', label: 'Available' }, { value: 'sold-out', label: 'Sold out' }]} />
          <ShopSelect label="Order type" value={orderType} onChange={setOrderType}
            options={[{ value: 'all', label: 'All models' }, { value: 'in-stock', label: 'In stock' }, { value: 'pre-order', label: 'Pre-order' }]} />
          <ShopSelect label="Scale" value={scaleFilter} onChange={setScaleFilter}
            options={[{ value: 'All', label: 'All scales' }, ...scales]} />
          <ShopSelect label="Sort by" value={sort} onChange={setSort} options={sortOptions} />
          <ShopSelect label="Brand" value={brandFilter} onChange={setBrandFilter} onOpen={onOpenBrands}
            options={[
              { value: 'All', label: 'All brands' },
              ...(!backendBrands.some(brand => brand.name === brandFilter) && brandFilter !== 'All' ? [{ value: brandFilter, label: brandFilter }] : []),
              ...backendBrands.map(({ name }) => ({ value: name, label: name })),
            ]} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-white/60">
        <span role="status">{updatingResults ? 'Updating results…' : `${totalItems} ${totalItems === 1 ? 'model' : 'models'}`}</span>
        {hasFilters && <button type="button" onClick={onResetFilters} className="shop-secondary">Clear filters</button>}
      </div>
    </section>
  );
}
