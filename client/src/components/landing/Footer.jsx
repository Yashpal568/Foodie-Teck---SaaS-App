import { useNavigate } from 'react-router-dom'
import { QrCode, Heart } from 'lucide-react'

export default function Footer() {
  const navigate = useNavigate()

  const scrollTo = (e, id) => {
    e.preventDefault()
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      {/* Final CTA */}
      <section className="py-16 lg:py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto navy-panel rounded-[2rem] p-8 sm:p-12 lg:p-16 text-center relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-brand-600/25 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-brand-violet/20 blur-3xl pointer-events-none" />
          <div className="relative">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
              Ready to elevate your <span className="italic text-brand-200">dining floor?</span>
            </h2>
            <p className="mt-4 text-slate-300 max-w-xl mx-auto text-base sm:text-lg">
              Join 2,400+ dining establishments running contactless QR menus, live KDS, and 0% commission direct ordering on Servora.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-gradient-to-r from-brand-600 to-brand-violet text-white font-semibold hover:brightness-110 transition-all shadow-brand"
              >
                Start 14-Day Free Trial
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white/10 border border-white/15 text-white font-semibold hover:bg-white/15 transition-colors"
              >
                Talk to Sales
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-12 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 pb-10 border-b border-slate-200/80">
            <div className="col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-brand-50 border border-brand-200 flex items-center justify-center">
                  <QrCode className="w-3.5 h-3.5 text-brand-700 stroke-[2.2]" />
                </div>
                <span className="font-display text-lg font-extrabold tracking-tight">
                  <span className="text-navy-900">Serv</span>
                  <span className="brand-gradient-text">ora</span>
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600 max-w-xs leading-relaxed">
                Next-generation restaurant operating system. Empowering culinary businesses with precision QR ordering, live KDS, and 0% commission growth.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>All Systems Operational • ISO Secured</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-navy-900 mb-3">Product</p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#features" onClick={(e) => scrollTo(e, 'features')} className="hover:text-brand-600 transition-colors">Features</a></li>
                <li><a href="#live-demo" onClick={(e) => scrollTo(e, 'live-demo')} className="hover:text-brand-600 transition-colors">QR Digital Menu</a></li>
                <li><a href="#calculator" onClick={(e) => scrollTo(e, 'calculator')} className="hover:text-brand-600 transition-colors">ROI Calculator</a></li>
                <li><a href="#pricing" onClick={(e) => scrollTo(e, 'pricing')} className="hover:text-brand-600 transition-colors">Pricing</a></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-navy-900 mb-3">Comparison</p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#compare" onClick={(e) => scrollTo(e, 'compare')} className="hover:text-brand-600 transition-colors">vs. Aggregators</a></li>
                <li><a href="#faq" onClick={(e) => scrollTo(e, 'faq')} className="hover:text-brand-600 transition-colors">GST &amp; Thermal Print</a></li>
                <li><a href="#faq" onClick={(e) => scrollTo(e, 'faq')} className="hover:text-brand-600 transition-colors">Hardware FAQ</a></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-navy-900 mb-3">Get Started</p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li>
                  <button type="button" onClick={() => navigate('/register')} className="hover:text-brand-600 transition-colors">
                    14-Day Free Trial
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/contact')} className="hover:text-brand-600 transition-colors">
                    Book Live Demo
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/login')} className="hover:text-brand-600 transition-colors">
                    Merchant Sign In
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} Servora Platform. All rights reserved.</p>
            <p className="flex items-center gap-1.5">
              Crafted with <Heart className="w-3.5 h-3.5 text-brand-600 fill-brand-600" /> for the culinary world
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}
