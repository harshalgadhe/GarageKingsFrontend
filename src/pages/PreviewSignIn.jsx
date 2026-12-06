import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function PreviewSignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function signIn(role) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/v1/auth/local-sign-in', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Local sign-in is unavailable.');
      const user = result.user;
      localStorage.setItem('gk_user', JSON.stringify({ ...user, roles: [user.role.toLowerCase()] }));
      window.dispatchEvent(new Event('gk_user_updated'));
      navigate(role === 'admin' ? '/admin' : '/account', { replace: true });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <main className="shop-page shop-floor shop-warm min-h-screen p-5">
    <section className="shop-panel mx-auto max-w-md space-y-4 p-5">
      <h1 className="text-2xl font-semibold">Local preview sign-in</h1>
      <p className="text-sm text-[var(--shop-muted)]">Choose a test account to browse, place test orders, or review payments.</p>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="shop-primary" disabled={busy} onClick={() => signIn('customer')}>Sign in as Customer</button>
        <button type="button" className="shop-secondary" disabled={busy} onClick={() => signIn('admin')}>Sign in as Admin</button>
      </div>
    </section>
  </main>;
}
