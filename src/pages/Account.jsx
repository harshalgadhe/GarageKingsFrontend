import { archiveRequest } from '../lib/db'
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { isShoppingTourActive } from '../lib/shoppingTour';
import { getCurrentUser, signOutCognito } from '../lib/auth';
import { getCustomerOrders, getCustomerProfile, updateCustomerProfile } from '../lib/db';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import Garage from '../components/account/Garage';
import AddressBook from '../components/account/AddressBook';
import OrderHistory from '../components/account/OrderHistory';
import { User, LogOut, AlertCircle, Shield } from 'lucide-react';
import PageLoader from '../components/PageLoader';
import { SiInstagram, SiWhatsapp } from 'react-icons/si';

const accountSections = [
  ['website-orders', 'Orders'], ['my-garage', 'My Garage'], ['saved-addresses', 'Addresses'], ['profile-details', 'Profile'],
];

export default function Account() {
  const [dismissedNotice, setDismissedNotice] = useState('');
  const [user, setUser] = useState(null);
  const [dbOrders, setDbOrders] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const navigate = useNavigate();
  const { hash, search } = useLocation();
  const focusOrderId = new URLSearchParams(search).get('order') || '';
  const expiredOrdersSelected = new URLSearchParams(search).get('orders') === 'expired';
  const activeSection = accountSections.find(([id]) => hash === `#${id}`)?.[0] || 'website-orders';
  const [garageVisited, setGarageVisited] = useState(activeSection === 'my-garage');
  useEffect(() => {
    if (activeSection === 'my-garage') setGarageVisited(true);
  }, [activeSection]);

  // Shipping Profile State
  const [profile, setProfile] = useState({ fullName: '', phone: '', instagram: '', address: '', city: 'Unknown' });
  const [savedProfile, setSavedProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');
  const updateAddressBook = deliveryAddresses => setSavedProfile(previous => ({ ...previous, deliveryAddresses }));
  const profileName = savedProfile?.fullName?.trim();
  const displayName = user?.displayName?.trim();
  const greetingName = profileName?.split(/\s+/)[0] || savedProfile?.givenName || user?.givenName
    || (displayName !== user?.email?.split('@')[0] ? displayName?.split(/\s+/)[0] : '');

  useEffect(() => {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      // Redirect or let user see log in screen
      setLoading(false);
      return;
    }
    setUser(currentUser);

    // Handle returnTo redirect if logged in
    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get('returnTo');
    if (returnTo?.startsWith('/') && !/^\/[\/\\]/.test(returnTo)) {
      navigate(returnTo, { replace: true });
      return;
    }

    async function loadProfile() {
      try {
        const prof = await getCustomerProfile();
        if (!getCurrentUser()) {
          setUser(null);
          setLoading(false);
          return;
        }
        if (prof) {
          setSavedProfile(prof);
          const displayPhone = (prof.phone && prof.phone.startsWith('unknown_')) ? '' : (prof.phone || '');
          setProfile({
            fullName: prof.fullName || '',
            phone: displayPhone,
            instagram: prof.instagram || '',
            address: prof.address || '',
            city: prof.city || 'Unknown'
          });
          if (prof.fullName && prof.fullName !== currentUser.displayName) {
            currentUser.displayName = prof.fullName;
            localStorage.setItem('gk_user', JSON.stringify(currentUser));
            setUser(currentUser);
            window.dispatchEvent(new Event('gk_user_updated'));
          }
        }
      } catch (err) {
        console.error("Failed to load customer details:", err);
        if (!getCurrentUser()) {
          setUser(null);
        } else {
          setError("Unable to retrieve account details.");
        }
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const customerEmail = user?.email;
  const [past,setPast]=useState(null);
  useEffect(()=>{
    if(!customerEmail || activeSection!=='website-orders')return;
    let current=true;
    archiveRequest(false).then(rows=>{
      if(current)setPast({customerEmail,orders:rows.map(r=>({
        id:'history-'+(r.orderId||r.number),orderNumber:r.orderNumber||r.number,receiptId:r.number,createdAt:r.orderDate||r.date,
        fulfillmentStatus:r.fulfillmentStatus,
        totalPrice:r.paid/100,status:'approved',remainingBalance:0,
        items:r.items.map(l=>({name:l.title,quantity:l.qty,unitPrice:l.unit/100,isPrebook:false,image:l.image,productId:l.productId}))
      }))})
    }).catch(()=>{if(current)setPast({customerEmail,error:true,orders:[]})})
    return ()=>{current=false}
  },[customerEmail,activeSection]);
  const [paymentClock, setPaymentClock] = useState(Date.now);
  useEffect(() => {
    if (!customerEmail) return;
    let subscribed = true;
    let loadingOrders = false;
    async function refreshOrders() {
      if (loadingOrders || document.visibilityState === 'hidden') return;
      loadingOrders = true;
      try {
        const results = await getCustomerOrders();
        if (subscribed) {
          setPaymentClock(Date.now());
          setDbOrders(results);
        }
      } finally {
        loadingOrders = false;
      }
    }
    refreshOrders();
    window.addEventListener('focus', refreshOrders);
    document.addEventListener('visibilitychange', refreshOrders);
    return () => {
      subscribed = false;
      window.removeEventListener('focus', refreshOrders);
      document.removeEventListener('visibilitychange', refreshOrders);
    };
  }, [customerEmail]);

  const awaitsPayment = order => ['payment_pending', 'payment_rejected'].includes(order.status);
  const ordersWithExpiry = dbOrders?.map(order => awaitsPayment(order) && Date.parse(order.paymentDueAt) <= paymentClock
    ? { ...order, paymentExpired: true }
    : order) ?? null;
  const paymentToFinish = ordersWithExpiry?.find(order => awaitsPayment(order) && !order.paymentExpired && Date.parse(order.paymentDueAt) > paymentClock);
  const openPaymentDeadline = Date.parse(paymentToFinish?.paymentDueAt);
  useEffect(() => {
    if (!Number.isFinite(openPaymentDeadline)) return;
    const timer = window.setTimeout(() => setPaymentClock(Date.now()), Math.max(0, openPaymentDeadline - Date.now()) + 25);
    return () => window.clearTimeout(timer);
  }, [openPaymentDeadline]);
  const recentlyExpired = ordersWithExpiry?.some(order => order.paymentExpired && Date.parse(order.paymentDueAt) > paymentClock - 86_400_000);
  const noticeId = paymentToFinish ? paymentToFinish.id + ':' + paymentToFinish.status : ordersWithExpiry
    ?.filter(order => order.paymentExpired && Date.parse(order.paymentDueAt) > paymentClock - 86_400_000)
    .map(order => order.id).sort().join('|');
  const noticeStorageKey = 'gk-payment-notice:' + (user?.id || user?.email || '');
  let storedDismissal = '';
  try { storedDismissal = localStorage.getItem(noticeStorageKey) || ''; } catch {}
  const noticeDismissed = noticeId && (dismissedNotice === noticeId || storedDismissal === noticeId);
  const dismissPaymentNotice = () => {
    setDismissedNotice(noticeId);
    try { localStorage.setItem(noticeStorageKey, noticeId); } catch {}
  };


  const handleProfileSave = async (e) => {
    e.preventDefault();
    const instagram = profile.instagram.trim().replace(/^@/, '');
    const address = profile.address.trim();
    setProfileLoading(true);
    setProfileSuccess('');
    setProfileError('');
    try {
      const updated = await updateCustomerProfile({ ...profile, instagram, address });
      if (updated) {
        setSavedProfile(previous => ({ ...previous, ...updated }));
        const displayPhone = (updated.phone && updated.phone.startsWith('unknown_')) ? '' : (updated.phone || '');
        setProfile({
          fullName: updated.fullName || '',
          phone: displayPhone,
          instagram: updated.instagram || '',
          address: updated.address || '',
          city: updated.city || 'Unknown'
        });
        const currentUser = getCurrentUser();
        if (currentUser && updated.fullName && updated.fullName !== currentUser.displayName) {
          currentUser.displayName = updated.fullName;
          localStorage.setItem('gk_user', JSON.stringify(currentUser));
          setUser(currentUser);
          window.dispatchEvent(new Event('gk_user_updated'));
        }
      }
      setProfileSuccess('Shipping profile updated successfully!');
    } catch (err) {
      if (!getCurrentUser()) {
        setUser(null);
      } else {
        setProfileError(err.message || 'Failed to update profile.');
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOutCognito();
    window.location.href = '/account';
  };

  // Render Login Prompt if Not Authenticated
  if (!loading && !user) {
    const tourCheckout = isShoppingTourActive() && /^\/checkout(?:\?|$)/.test(new URLSearchParams(search).get('returnTo') || '');
    return (
      <div className="shop-page shop-floor shop-warm flex min-h-screen flex-col justify-between pt-16">
        <Navigation shopFloor activeSection="account" />
        
        <main className="flex flex-1 items-center justify-center px-4 py-12 sm:py-20">
          <div className="shop-panel shop-stage-enter w-full max-w-md p-6 sm:p-8">
            <div className="mb-6 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-[#C8AE7D]/[0.07] border border-[#C8AE7D]/25 flex items-center justify-center text-[#805d23]">
                <User size={26} strokeWidth={1.5} />
              </div>
            </div>
            <h1 className="shop-heading mb-3">Your account</h1>
            <p className="mb-6 text-sm leading-6 text-[var(--shop-muted)]">
              {tourCheckout ? 'Sign in to continue the ordering tour. You’ll return to checkout and choose how to receive your models.' : 'Sign in to see your orders, ship models from your Garage, or update your profile.'}
            </p>
            <button 
              onClick={() => setAuthOpen(true)}
              className="shop-primary w-full"
            >
              {tourCheckout ? 'Sign in to continue' : 'Sign In to Account'}
            </button>
          </div>
        </main>

        <AuthModal
          isOpen={authOpen}
          onClose={() => setAuthOpen(false)}
          onAuthSuccess={(signedInUser) => {
            setUser(signedInUser)
            setAuthOpen(false)
            window.location.reload()
          }}
        />
        <Footer />
      </div>
    );
  }

  return (
    <div className="shop-page shop-floor shop-warm min-h-screen pt-16 flex flex-col">
      <Navigation shopFloor activeSection="account" />

      {loading ? (
        <PageLoader label="Loading your account…" className="flex-1" />
      ) : (
        <main className="shop-wrap dock-aware-content flex-1 pb-6 lg:pb-12">
          <header className="account-heading shop-stage-enter mb-6 border-b border-[var(--shop-border)] pb-5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#f3ebdc] text-[#805d23]"><User size={22} aria-hidden="true" /></div>
            <div className="min-w-0">
              <h1 className="shop-heading [overflow-wrap:anywhere]">{greetingName ? `Hi ${greetingName}` : 'Your account'}</h1>
              <p className="mt-1 text-sm text-[var(--shop-muted)] [overflow-wrap:anywhere]">{user?.email}</p>
            </div>
            {(['owner', 'admin'].includes(user?.role?.toLowerCase()) || user?.roles?.some(role => ['owner', 'admin'].includes(role))) && (
              <div className="account-heading__actions">
                <Link to="/admin" className="shop-secondary"><Shield size={16} aria-hidden="true" /> Admin console</Link>
              </div>
            )}
          </header>
          {(paymentToFinish || recentlyExpired) && !noticeDismissed && <section aria-labelledby="account-payment-alert" className="mb-5 flex flex-col gap-3 rounded-xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-4 text-[var(--shop-text)] sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h2 id="account-payment-alert" className="text-sm font-semibold">{paymentToFinish
                ? paymentToFinish.status === 'payment_rejected' ? 'A new payment screenshot is needed' : 'Finish your payment'
                : 'A payment window expired'}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--shop-muted)]">{paymentToFinish
                ? paymentToFinish.status === 'payment_rejected' ? 'Upload a clearer screenshot of the original transfer.' : 'Resume checkout to pay by UPI or upload your screenshot if you already paid.'
                : 'If you already paid, open Expired payments in My Orders to report your transfer.'}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:ml-auto">
            {paymentToFinish
              ? <Link className="shop-primary shrink-0" to={`/checkout?order=${encodeURIComponent(paymentToFinish.id)}`}>{paymentToFinish.status === 'payment_rejected' ? 'Replace screenshot' : 'Resume payment'}</Link>
              : <Link className="shop-secondary shrink-0" to="/account?orders=expired#website-orders">View expired payments</Link>}
            <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-[var(--shop-muted)] underline-offset-4 hover:text-[var(--shop-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={dismissPaymentNotice}>Dismiss</button>
            </div>
          </section>}
          <nav aria-label="Account sections" className="account-tabs mb-6">
            {accountSections.map(([id, label]) => (
              <Link key={id} to={`#${id}`} aria-current={activeSection === id ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
          <div className="min-w-0 max-w-3xl">
            {error && (
              <div className="p-4 bg-[#B97967]/[0.08] border border-[#B97967]/25 rounded-2xl text-xs text-red-800 font-medium mb-6 flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {activeSection === 'website-orders' && past?.error && <p role="alert">Earlier purchases could not load. Refresh to try again.</p>}
            {activeSection === 'website-orders' && <OrderHistory key={`${expiredOrdersSelected}:${focusOrderId}`} focusOrderId={focusOrderId} orders={ordersWithExpiry && [...ordersWithExpiry,...(past?.customerEmail===customerEmail ? past?.orders||[] : [])]} initialFilter={expiredOrdersSelected ? 'expired' : 'all'} />}
            {(garageVisited || activeSection === 'my-garage') && <div hidden={activeSection !== 'my-garage'}>
              <Garage active={activeSection === 'my-garage'} savedProfile={savedProfile} onAddressSaved={updateAddressBook} />
            </div>}
            {activeSection === 'saved-addresses' && <AddressBook profile={savedProfile} onSaved={updateAddressBook} />}
            {activeSection === 'profile-details' && <section className="min-w-0" aria-labelledby="profile-details">
              <h2 id="profile-details" className="mb-3 text-xl font-semibold">Profile details</h2>
            {/* Profile Form */}
            {user && (
              <div className="shop-panel text-left">
                <form onSubmit={handleProfileSave} aria-labelledby="profile-details">
                  <div className="space-y-5 p-4 sm:p-5">
                    {profileSuccess && (
                      <div role="status" className="p-3 bg-[#6F9C7A]/[0.08] border border-[#6F9C7A]/25 rounded-xl text-xs text-emerald-800 font-medium">
                        {profileSuccess}
                      </div>
                    )}

                    {profileError && (
                      <div role="alert" className="p-3 bg-[#B97967]/[0.08] border border-[#B97967]/25 rounded-xl text-xs text-red-800 font-medium">
                        Error: {profileError}
                      </div>
                    )}
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="profile-fullName" className="block text-sm text-[var(--shop-muted)]">Full name</label>
                        <input id="profile-fullName" autoComplete="name"
                          type="text" 
                          value={profile.fullName} 
                          onChange={(e) => setProfile(prev => ({ ...prev, fullName: e.target.value }))}
                          placeholder="Enter full name"
                          className="shop-field w-full px-3 py-2"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="profile-phone" className="flex items-center gap-2 text-sm text-[var(--shop-muted)]"><SiWhatsapp size={13} className="text-[#25D366]" /> Phone / WhatsApp</label>
                        <input id="profile-phone" inputMode="tel" autoComplete="tel"
                          type="tel"
                          value={profile.phone} 
                          onChange={(e) => setProfile(prev => ({ ...prev, phone: e.target.value }))}
                          placeholder="For delivery updates"
                          className="shop-field w-full px-3 py-2"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="profile-instagram" className="flex items-center gap-2 text-sm text-[var(--shop-muted)]"><SiInstagram size={13} className="text-[#E1306C]" /> Instagram handle <span className="normal-case tracking-normal text-[#57534D]">Optional</span></label>
                        <div className="relative">
                          <span className="absolute left-4 top-3.5 text-[#444444] text-xs">@</span>
                          <input id="profile-instagram"
                            type="text" 
                            value={profile.instagram} 
                            onChange={(e) => setProfile(prev => ({ ...prev, instagram: e.target.value }))}
                            placeholder="instagram_handle"
                            className="shop-field w-full pl-8 pr-3 py-2"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="profile-email" className="text-sm text-[var(--shop-muted)] block">Email address</label>
                        <input id="profile-email"
                          type="text" 
                          value={user.email} 
                          disabled 
                          className="shop-field w-full px-3 py-2 text-[var(--shop-muted)]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="profile-address" className="text-sm text-[var(--shop-muted)] block">Saved delivery address <span className="normal-case tracking-normal text-[#57534D]">Optional</span></label>
                      <textarea id="profile-address" autoComplete="street-address"
                        value={profile.address} 
                        onChange={(e) => setProfile(prev => ({ ...prev, address: e.target.value }))}
                        placeholder="Flat, building, street, city, state and six-digit PIN"
                        rows="3"
                        className="shop-field w-full px-3 py-2"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={profileLoading}
                      className="shop-purchase min-h-11 w-full rounded-xl px-5 text-sm font-semibold sm:w-auto"
                    >
                      {profileLoading ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                </form>
                <div className="border-t border-[var(--shop-border)] p-2 sm:p-3">
                  <button type="button" onClick={handleLogout} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-semibold text-[var(--shop-accent)] hover:bg-red-50 active:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--shop-accent)]">
                    Sign out <LogOut size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
            </section>}
          </div>
        </main>
      )}

      <Footer />
    </div>
  );
}
