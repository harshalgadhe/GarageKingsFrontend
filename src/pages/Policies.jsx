import React, { useState } from 'react';
import { Shield, FileText, Scale, AlertCircle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';
import { analyticsEnabled } from '../lib/analytics';

export default function Policies() {
  const [activeTab, setActiveTab] = useState('terms'); // 'terms' or 'privacy'

  return (
    <div className="shop-page shop-floor shop-warm relative min-h-[100svh] pt-16 selection:bg-[#E1BD65] selection:text-black">
      

      <Navigation activeSection="" />

      {/* Main Content Area */}
      <main className="relative z-10 mx-auto max-w-5xl px-5 pb-24 pt-10 sm:px-8 md:pb-28 md:pt-16">
        
        {/* Back Link */}
        <div className="mb-5">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--shop-muted)] transition-colors hover:text-[var(--shop-text)]"
          >
            <ArrowLeft size={14} />
            Back to Home
          </Link>
        </div>

        {/* Hero Header */}
        <div className="mb-6 border-b border-[var(--shop-border)] pb-5 text-left">
          <h1 className="shop-heading">
            Terms and privacy
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[var(--shop-muted)] md:text-base">
            How enquiries, arrangements and personal information are handled when you interact with GarageKings.
          </p>
        </div>

        {/* Tab Selection */}
        <div className="mb-10 flex md:mb-12">
          <div className="flex w-full gap-2 rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-1.5 sm:w-auto">
            <button
              aria-pressed={activeTab === 'terms'} onClick={() => setActiveTab('terms')}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold transition-all sm:flex-none ${
                activeTab === 'terms'
                  ? 'shop-primary '
                  : 'text-[var(--shop-muted)] hover:bg-white/[0.04] hover:text-[var(--shop-text)]'
              }`}
            >
              <FileText size={14} />
              Terms of Service
            </button>
            <button
              aria-pressed={activeTab === 'privacy'} onClick={() => setActiveTab('privacy')}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold transition-all sm:flex-none ${
                activeTab === 'privacy'
                  ? 'shop-primary '
                  : 'text-[var(--shop-muted)] hover:bg-white/[0.04] hover:text-[var(--shop-text)]'
              }`}
            >
              <Shield size={14} />
              Privacy Policy
            </button>
          </div>
        </div>

        {/* Content Container */}
        <div className="relative overflow-hidden rounded-[28px] border border-[var(--shop-border)] bg-[var(--shop-surface)] p-6  sm:p-10 md:p-12">
          {activeTab === 'terms' ? (
            // Terms of Service Content
            <div className="space-y-8">
              <div>
                <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-[-0.025em] text-[var(--shop-text)] md:text-3xl">
                  <Scale className="h-5 w-5 text-[#805d23]" />
                  Terms of Service
                </h2>
              </div>

              <div className="text-sm leading-relaxed text-[var(--shop-muted)] [&>section]:border-t [&>section]:border-[var(--shop-border)] [&>section]:py-6 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-1 [&_h3]:mb-2 [&_h3]:text-[11px] [&_h3]:font-bold [&_h3]:uppercase [&_h3]:tracking-[0.12em] [&_h3]:text-[var(--shop-text)] [&_li]:marker:text-[#805d23]">
                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">1. Acceptance of Terms</h3>
                  <p>
                    By accessing GarageKings, browsing the collection, creating an account, or contacting us through a linked channel, you agree to these terms. The website supports product enquiries and checkout for eligible models.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">2. Model Details & Availability</h3>
                  <p>
                    Product pages describe the model and its current availability. Adding a model to your cart does not reserve it. Submitting an order starts a three-minute window to upload payment proof.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">3. Pricing and Payment</h3>
                  <p>
                    Checkout shows the amount due in Indian Rupees. Payment is made through your UPI app. Upload the screenshot in checkout so GarageKings can review the transfer.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">4. Shipping & Packaging</h3>
                  <p>
                    Choose Ship now for eligible models or Hold in my Garage to arrange delivery later. My Garage allows you to combine ready items into one shipment. The shipping charge is shown before payment.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">5. Cancellations, Returns & Refunds</h3>
                  <p>
                    Contact GarageKings with your order number for cancellation, return, refund, or transit-damage questions. If the payment window expires after you pay, send your order number and bank reference before paying again.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">6. User Accounts</h3>
                  <p>
                  Customer sign-in uses Google authentication. You are responsible for the security of your Google account and for keeping profile information accurate. Contact GarageKings if you believe your GarageKings session or profile has been used without permission.
                </p>
                </section>
              </div>
            </div>
          ) : (
            // Privacy Policy Content
            <div className="space-y-8">
              <div>
                <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-[-0.025em] text-[var(--shop-text)] md:text-3xl">
                  <Shield className="h-5 w-5 text-[#805d23]" />
                  Privacy Policy
                </h2>
              </div>

              <div className="text-sm leading-relaxed text-[var(--shop-muted)] [&>section]:border-t [&>section]:border-[var(--shop-border)] [&>section]:py-6 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-1 [&_h3]:mb-2 [&_h3]:text-[11px] [&_h3]:font-bold [&_h3]:uppercase [&_h3]:tracking-[0.12em] [&_h3]:text-[var(--shop-text)] [&_li]:marker:text-[#805d23]">
                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">1. Data We Collect</h3>
                  <p>
                    Depending on how you use GarageKings, we may collect:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
                    <li>Google-authenticated account identifiers, email address and display name.</li>
                    <li>Profile details you choose to provide, such as phone number, Instagram handle and address.</li>
                    <li>Order and delivery details, payment screenshots you upload, and bank references used for verification.</li>
                    <li>Model searches, enquiry context and basic website usage information.</li>
                    <li>Security, diagnostic and performance information, including IP address, browser details and request identifiers used to investigate errors.</li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">2. How We Use Your Data</h3>
                  <p>
                    We use this information to:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
                    <li>Provide and secure your account and saved profile.</li>
                    <li>Respond to product, availability and support enquiries.</li>
                    <li>Verify payments, manage held items, and arrange deliveries.</li>
                    <li>Improve search, product information, reliability and performance.</li>
                    <li>Detect abuse, investigate errors and protect GarageKings systems.</li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">3. Data Sharing & Hosting</h3>
                  <p>
                    We do not sell personal information. Data may be processed by service providers needed to operate the website, including cloud hosting, authentication, monitoring and database providers. WhatsApp, Instagram and Google process information under their own terms when you use those services.
                  </p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">4. Cookies</h3>
                  <p>
                    We use necessary cookies to maintain secure authentication sessions. We do not use those session cookies to build cross-site advertising profiles.
                  </p>
                  {analyticsEnabled && <p>With your permission, Google Analytics measures storefront page views and shopping interactions. You can change your choice under Analytics preferences in the footer.</p>}
                </section>

                <section className="space-y-2">
                  <h3 className="text-[var(--shop-text)] font-bold uppercase tracking-wider text-xs md:text-sm">5. Contact Information</h3>
                  <p>
                    For privacy questions, profile corrections or account-data deletion requests, contact GarageKings through the official WhatsApp or Instagram links shown on this website.
                  </p>
                </section>
              </div>
            </div>
          )}
        </div>

        {/* Customer Support Notice */}
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-4 text-xs text-[var(--shop-muted)]">
          <AlertCircle size={16} className="shrink-0 text-[#805d23]" />
          <span>Need clarification? Visit the <Link to="/help" className="font-semibold text-[var(--shop-text)] underline decoration-[#D8BC78]/50 underline-offset-4 hover:text-[#805d23]">Help Center</Link>.</span>
        </div>

      </main>

      <Footer />
    </div>
  );
}
