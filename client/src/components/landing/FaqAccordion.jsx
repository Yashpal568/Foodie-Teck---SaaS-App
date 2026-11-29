import { useState } from 'react'

const faqs = [
  {
    q: 'What is Servora and how does contactless QR dining work?',
    a: 'Servora is an autonomous restaurant operating system. You place high-resolution QR standees at each table. Diners scan the QR code using any mobile browser to view your live visual menu, customize dishes, and place orders directly to the kitchen in under 1 second without downloading any app.',
  },
  {
    q: 'How does Servora help restaurants avoid high Swiggy & Zomato commissions?',
    a: 'Unlike food delivery aggregators that charge 25% to 35% commission on every order, Servora operates on a flat, transparent monthly SaaS plan with 0% commission. Customers pay you directly via instant UPI or cash, allowing you to retain 100% of your profits.',
  },
  {
    q: 'Does Servora include a Kitchen Display System (KDS)?',
    a: 'Yes! When an order is placed from a table QR or POS terminal, it instantly appears on your kitchen display with audio chimes and color-coded status tracking (Pending, Cooking, Ready, Served). This eliminates lost paper tickets and speeds up preparation.',
  },
  {
    q: 'Can I generate GST tax invoices and print thermal receipts?',
    a: 'Yes. Servora includes an automated GST billing engine that handles 5% food GST, 18% beverage taxes, split-payments (by person, item, or amount), and 1-click thermal printing for standard 80mm and 58mm POS receipt printers.',
  },
  {
    q: 'What hardware or devices do I need to run Servora?',
    a: 'No expensive proprietary hardware is required. Servora runs in any modern web browser on smartphones, tablets (iPads/Android), laptops, and desktop POS terminals.',
  },
]

export default function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState(null)

  const toggle = (idx) => {
    setOpenIdx((prev) => (prev === idx ? null : idx))
  }

  return (
    <section id="faq" className="py-20 lg:py-28 bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">Got Questions?</p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-navy-900">
            Frequently Asked Questions
          </h2>
          <p className="mt-3 text-slate-600 text-sm sm:text-base">
            Everything you need to know about launching Servora for your restaurant, cafe, or cloud kitchen.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx
            return (
              <div key={item.q} className="surface-card rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <span className="text-sm sm:text-base font-semibold text-navy-900">{item.q}</span>
                  <span className="text-brand-600 text-xl font-semibold leading-none transition-transform duration-200 shrink-0">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
