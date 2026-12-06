import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import Navigation from '../components/Navigation';
import ShopProductCard from '../components/common/ShopProductCard';
import { getCollectorPicks } from '../lib/db';

export default function Collections() {
  const [models, setModels] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    getCollectorPicks().then(result => { if (active) setModels(result.products); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, []);

  return <div className="shop-page shop-floor shop-warm min-h-[100svh] pt-16">
    <Navigation shopFloor />
    <main className="shop-wrap dock-aware-content pb-6 lg:pb-12">
      <Link to="/marketplace" className="shop-back mb-2">← Back to shop</Link>
      <header className="mb-4 border-b border-[var(--shop-border)] pb-4 sm:mb-6">
        <h1 className="shop-heading">Collector picks</h1>
        <p className="mt-2 max-w-xl text-sm leading-5 text-[var(--shop-muted)]">A closer look at the liveries, packaging and collaborations we’d make room for on our own shelves.</p>
      </header>
      {error ? <p role="alert">Collector picks could not be loaded.</p> : models === null ? <p role="status">Loading collector picks…</p> : models.length ? (
        <div className="collector-picks" data-count={models.length}>
          {models.map(product => <ShopProductCard key={product.id} product={product} showCollectorNote />)}
        </div>
      ) : <p className="text-sm text-[var(--shop-muted)]">There are no collector picks available right now.</p>}
    </main>
    <Footer />
  </div>;
}
