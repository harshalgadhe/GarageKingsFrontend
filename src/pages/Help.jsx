import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, ChevronDown, CircleHelp } from 'lucide-react'
import { SiInstagram, SiWhatsapp } from 'react-icons/si'
import Navigation from '../components/Navigation'
import Footer from '../components/Footer'
import { CONTACT, WHATSAPP_URL } from '../data/content'

function FAQItem({ question, children }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-[var(--shop-border)] last:border-0">
      <button onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-5 py-5 text-left text-sm font-semibold text-[var(--shop-text)] transition hover:text-[#805d23] md:text-base" aria-expanded={open}>
        {question}<motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown size={17} className="text-[var(--shop-muted)]" /></motion.span>
      </button>
      <AnimatePresence initial={false}>{open && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="max-w-2xl pb-5 text-sm leading-6 text-[var(--shop-muted)]">{children}</div></motion.div>}</AnimatePresence>
    </div>
  )
}

export default function Help() {
  return (
    <div className="shop-page shop-floor shop-warm relative min-h-[100svh] pt-16">
      <Navigation activeSection="" />
      <main className="relative mx-auto max-w-5xl space-y-9 px-5 py-8 sm:px-8 md:py-12">
        <header className="max-w-3xl">
          <h1 className="shop-heading">Help with your order</h1>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-[var(--shop-muted)] md:text-base">Find answers about checkout, payment verification, and delivery.</p>
        </header>

        <section>
          <div className="mb-6"><h2 className="text-3xl font-semibold tracking-[-.035em]">Common questions</h2></div>
          <div className="rounded-[24px] border border-[var(--shop-border)] bg-[var(--shop-surface)] px-5 sm:px-7">
            <FAQItem question="Can I buy a model on the website?">Yes. Add an available model to your cart and sign in to check out. Stock is held for three minutes after you submit the order. Adding an item to your cart does not hold stock.</FAQItem>
            <FAQItem question="What should I include in my enquiry?">The product enquiry link prepares the model name, reference and product-page link. You can also mention the packaging or condition details you want us to confirm.</FAQItem>
            <FAQItem question="Can I enquire about a sold-out model?">Yes. Sold-out product pages include an enquiry option so you can ask about a restock, another edition or a similar model.</FAQItem>
            <FAQItem question="How do I pay?">Use the UPI details shown at checkout and upload a screenshot before the timer ends. We confirm the order after checking the transfer. If the timer expires after you paid, contact us with your order number and bank reference before paying again.</FAQItem>
            <FAQItem question="Can I combine shipping?">Choose Hold in My Garage to pay for the models first. After approval, select ready models in My Garage and pay one ₹200 delivery charge. For eligible items, Ship now includes the ₹200 charge at checkout.</FAQItem>
            <FAQItem question="Do I need an account?">You can browse and build a cart as a guest. Sign in with Google to place orders, upload proof, and use My Garage.</FAQItem>
            <FAQItem question="What if product photographs or details are missing?">Ask us for additional photographs, packaging information or condition details before deciding. “Photos coming soon” means the model is listed while its images are still being prepared.</FAQItem>
            <FAQItem question="How do I request a correction or deletion of my profile data?">Contact GarageKings through the official WhatsApp or Instagram links and identify the Google email associated with your profile. Never send passwords, sign-in codes or private account details.</FAQItem>
          </div>
        </section>

        <section className="border-t border-[var(--shop-border)] pt-12 text-center">
          <CircleHelp size={22} className="mx-auto text-[#805d23]" /><h2 className="mt-4 text-2xl font-semibold">Still need help?</h2><p className="mt-2 text-sm text-[var(--shop-muted)]">Send the model link or describe what you are looking for.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={`${WHATSAPP_URL}?text=${encodeURIComponent('Hi GarageKings, I would like help finding a collectible.')}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 shop-primary px-6"><SiWhatsapp size={17} /> WhatsApp <ArrowUpRight size={13} /></a>
            <a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full border border-[var(--shop-border)] bg-[var(--shop-surface)] px-6 py-3 text-xs font-bold text-[var(--shop-text)]"><SiInstagram size={16} className="text-[#E1306C]" /> Instagram <ArrowUpRight size={13} /></a>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
