import React, { useState } from 'react';
import { ShieldCheck, Package, MessageCircle, ChevronDown } from 'lucide-react';

/**
 * CollectorStandardTrust: Full-width archival trust section and policy accordion
 * 
 * Replaces generic 4-tile icon boxes with plain-language, operationally accurate collector guarantees.
 */
export default function CollectorStandardTrust() {
  const [openIndex, setOpenIndex] = useState(0);

  const pillars = [
    {
      id: 'authenticity',
      title: 'Clear model details',
      icon: ShieldCheck,
      summary: 'Useful model, edition and condition information presented before you enquire.',
      details: 'We list each model using the information and images available to us. If a specific detail matters to your decision, ask GarageKings and we will confirm what we can before you proceed.'
    },
    {
      id: 'packaging',
      title: 'Condition & Handover Clarity',
      icon: Package,
      summary: 'Ask about card, box and model condition before arranging delivery or collection.',
      details: 'Packaging and handover arrangements can vary by model and destination. GarageKings can share available condition details and discuss delivery or collection before anything is confirmed.'
    },
    {
      id: 'preorder',
      title: 'Pre-order deposits',
      icon: MessageCircle,
      summary: 'Check the deposit, remaining balance, and estimated arrival on the model page.',
      details: 'Pre-orders stay in your Garage until they are ready to ship. Contact GarageKings if you have a question before paying.'
    }
  ];

  return (
    <section className="w-full bg-[var(--shop-bg)] border-y border-[var(--shop-border)] py-10 md:py-14">
      <div className="max-w-6xl mx-auto px-6">
        {/* Section Header */}
        <div className="max-w-2xl mb-12">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#805d23] mb-2 flex items-center gap-2">
            <span className="w-2 h-0.5 bg-[#C8AE7D]" />
            THE GARAGEKINGS PROMISE
          </div>
          <h2 className="text-2xl md:text-4xl font-extrabold text-[var(--shop-text)] tracking-tight">
            The Collector Standard.
          </h2>
          <p className="text-sm md:text-base text-[var(--shop-muted)] mt-3 leading-relaxed">
            Model details, pre-orders, and delivery.
          </p>
        </div>

        {/* Accordions Stack */}
        <div className="space-y-4">
          {pillars.map((p, idx) => {
            const isOpen = openIndex === idx;
            const Icon = p.icon;

            return (
              <div
                key={p.id}
                className={`rounded-xl border transition-all duration-300 overflow-hidden ${
                  isOpen
                    ? 'bg-[var(--shop-surface)] border-[#bd2630]/40'
                    : 'bg-[var(--shop-surface)] border-[var(--shop-border)] hover:border-[#a0a0a0]'
                }`}
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  className="w-full p-6 text-left flex items-start justify-between gap-4 cursor-pointer focus:outline-none"
                >
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-lg border transition-colors ${
                      isOpen ? 'bg-[#E86A2F]/10 border-[#E86A2F]/30 text-[var(--shop-accent)]' : 'bg-[#f2f2f2] border-[var(--shop-border)] text-[var(--shop-muted)]'
                    }`}>
                      <Icon size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[var(--shop-text)] mb-1">
                        {p.title}
                      </h3>
                      <p className="text-xs md:text-sm text-[var(--shop-muted)]">
                        {p.summary}
                      </p>
                    </div>
                  </div>

                  <div className={`p-1.5 rounded-md text-[#74716B] transition-transform duration-300 ${isOpen ? 'rotate-180 text-[var(--shop-accent)]' : ''}`}>
                    <ChevronDown size={18} />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-6 pb-6 pt-2 border-t border-[var(--shop-border)] text-xs md:text-sm text-[var(--shop-muted)] leading-relaxed pl-19">
                    {p.details}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
