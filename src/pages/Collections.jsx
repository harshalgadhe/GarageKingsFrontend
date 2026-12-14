import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Image } from 'lucide-react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import PageLoader from '../components/PageLoader';
import Navigation from '../components/Navigation';
import { getCollectorPicks } from '../lib/db';

export default function Collections() {
  const [models, setModels] = useState(null);
  const [error, setError] = useState('');
  const [activePick, setActivePick] = useState(0);
  const rail = useRef(null);
  useEffect(() => {
    let active = true;
    getCollectorPicks().then(result => { if (active) setModels(result.products); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, []);

  function updateActivePick(event) {
    const track = event.currentTarget;
    const first = track.children[0];
    const second = track.children[1];
    if (first && second) {
      const step = second.offsetLeft - first.offsetLeft;
      if (step > 0) setActivePick(Math.min(track.children.length - 1, Math.round(track.scrollLeft / step)));
    }
  }

  function showPick(index) {
    const track = rail.current;
    const card = track?.children[index];
    if (!card) return;
    track.scrollTo({ left: card.offsetLeft - track.children[0].offsetLeft });
  }

  return <div className="shop-page shop-floor shop-warm min-h-[100svh] pt-16">
    <Navigation shopFloor />
    <main className="shop-wrap dock-aware-content pb-6 lg:pb-12">
      <Link to="/marketplace" className="shop-back mb-2">← Back to shop</Link>
      <header className="mb-4 border-b border-[var(--shop-border)] pb-4 sm:mb-6">
        <h1 className="shop-heading">Collector picks</h1>
      </header>
      {error ? <p role="alert">Collector picks could not be loaded.</p> : models === null ? <PageLoader label="Loading collector picks…" /> : models.length ? (
        <>
          <div ref={rail} onScroll={updateActivePick} className="collector-showcase" data-single={models.length === 1}>
            {models.map(product => <article key={product.id} className="collector-showcase__card">
              <Link to={`/product/${encodeURIComponent(product.id)}`} className="collector-showcase__photo" aria-label={`View ${product.name}`}>
                {product.image ? <img src={product.image} alt="" width="480" height="360" loading="lazy" decoding="async" /> : <Image aria-hidden="true" />}
              </Link>
              <div className="collector-showcase__details">
                <h2><Link to={`/product/${encodeURIComponent(product.id)}`} title={product.name}><span>{product.name}</span><ArrowUpRight size={16} aria-hidden="true" /></Link></h2>
                {product.collectorNote && <div className="collector-showcase__note">
                  <h3>Why we picked it</h3><p>{product.collectorNote}</p>
                </div>}
              </div>
            </article>)}
          </div>
          {models.length > 1 && <div className="collector-showcase__pagination" role="group" aria-label="Choose a collector pick">
            {models.map((model, index) => <button key={model.id} type="button" aria-label={`Show ${model.name}`} aria-current={activePick === index ? 'true' : undefined} onClick={() => showPick(index)}><span /></button>)}
          </div>}
        </>
      ) : <p className="text-sm text-[var(--shop-muted)]">There are no collector picks available right now.</p>}
    </main>
    <Footer />
  </div>;
}
