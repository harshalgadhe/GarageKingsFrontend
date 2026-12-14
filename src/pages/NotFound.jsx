import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';

export default function NotFound() {
  return (
    <div className="shop-page shop-floor shop-warm flex min-h-[100svh] flex-col pt-16">
      <Navigation />
      <main className="shop-wrap flex-1 pb-12">
        <h1 className="shop-heading">Page not found</h1>
        <p className="my-4 text-[var(--shop-muted)]">This page may have moved. You can find available models in the shop.</p>
        <Link to="/" className="shop-primary">Back to shop</Link>
      </main>
      <Footer />
    </div>
  );
}
