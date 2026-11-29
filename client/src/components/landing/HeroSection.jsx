import { useNavigate } from 'react-router-dom'
import { ArrowRight, UtensilsCrossed, CheckCircle2 } from 'lucide-react'

export default function HeroSection({ stats }) {
  const navigate = useNavigate()

  const activeVenuesCount = stats?.active_venues > 0 ? stats.active_venues : null
  const totalOrdersCount = stats?.total_orders > 0 ? stats.total_orders : null

  const kpis = [
    {
      label: 'Commission',
      value: '0%',
      valueClass: 'text-navy-900',
      sub: 'Keep 100% of direct orders',
      subClass: 'text-emerald-600',
    },
    {
      label: 'Avg. Order Lift',
      value: '+24%',
      valueClass: 'brand-gradient-text',
      sub: 'Powered by smart upsells',
      subClass: 'text-slate-500',
    },
    {
      label: totalOrdersCount ? 'Orders Synced' : 'Table Turnover',
      value: totalOrdersCount ? totalOrdersCount.toLocaleString('en-IN') : '20% Faster',
      valueClass: 'text-navy-900',
      sub: 'Direct-to-KDS routing',
      subClass: 'text-slate-500',
    },
    {
      label: 'Active Venues',
      value: activeVenuesCount ? `${activeVenuesCount.toLocaleString('en-IN')}` : 'Live Cloud',
      valueClass: 'text-navy-900',
      sub: 'Restaurants, cafes & bars',
      subClass: 'text-slate-500',
    },
  ]

  const scrollToDemo = (e) => {
    e.preventDefault()
    const el = document.getElementById('live-demo')
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="top" className="relative pt-28 pb-16 lg:pt-36 lg:pb-24 hero-aura overflow-hidden">
      <div className="absolute inset-0 subtle-grid opacity-60 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200/80 text-xs font-bold uppercase tracking-wider text-brand-600 mb-6 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-brand-600 kds-pulse" />
              <span>0% Commission Restaurant OS</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.6rem] font-extrabold tracking-tight leading-[1.06] text-navy-900">
              Every Table, Now a
              <span className="italic brand-gradient-text block mt-1">Zero-Commission</span>
              Revenue Engine.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              Launch visual QR menus that open in under 1 second, fire orders directly to your Kitchen Display System, and print GST bills—without app downloads or 30% aggregator cuts.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold bg-navy-900 text-white hover:bg-navy-800 transition-all shadow-navy flex items-center justify-center gap-2"
              >
                <span>Start 14-Day Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#live-demo"
                onClick={scrollToDemo}
                className="px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold bg-slate-50 text-navy-900 border border-slate-200 hover:border-brand-300 hover:bg-brand-50/50 transition-all flex items-center justify-center gap-2"
              >
                <UtensilsCrossed className="w-4 h-4 text-brand-600" />
                <span>Try Live QR-to-KDS Demo</span>
              </a>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> No proprietary hardware
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Instant UPI payouts
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> 5% &amp; 18% GST billing
              </span>
            </div>
          </div>

          {/* Right Visual Card */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-[2rem] overflow-hidden border-[6px] border-white shadow-elevated bg-navy-900">
              <img
                src="/images/hero-dining.jpg"
                alt="Upscale fine-dining table powered by Servora QR dining"
                className="w-full h-[340px] sm:h-[430px] object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/65 via-transparent to-transparent" />

              {/* Top-left Live Tag */}
              <div className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-soft flex items-center gap-2 text-xs font-semibold text-navy-900">
                <span className="w-2 h-2 rounded-full bg-emerald-500 kds-pulse" />
                <span>&lt; 1s QR Scan-to-Order</span>
              </div>
            </div>

            {/* Floating Brand Proof Card */}
            <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-6 sm:-right-3 bg-white rounded-3xl p-5 border border-slate-200/90 shadow-elevated max-w-xs w-full">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200/70 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-navy-900 leading-none">0% Cut</p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mt-1">
                    Flat SaaS • +24% Avg. Bill
                  </p>
                </div>
              </div>
              <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between">
                <div className="flex -space-x-2">
                  <span className="w-7 h-7 rounded-full bg-brand-50 border-2 border-white text-brand-700 text-[10px] font-bold flex items-center justify-center">RS</span>
                  <span className="w-7 h-7 rounded-full bg-indigo-50 border-2 border-white text-indigo-700 text-[10px] font-bold flex items-center justify-center">CV</span>
                  <span className="w-7 h-7 rounded-full bg-emerald-50 border-2 border-white text-emerald-700 text-[10px] font-bold flex items-center justify-center">B9</span>
                  <span className="w-7 h-7 rounded-full bg-brand-600 border-2 border-white text-white text-[10px] font-bold flex items-center justify-center">
                    {activeVenuesCount ? `+${activeVenuesCount}` : 'Live'}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-slate-600">
                  {activeVenuesCount
                    ? `${activeVenuesCount.toLocaleString('en-IN')} Active Venues`
                    : 'Live Cloud Sync'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-14 lg:mt-20 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="surface-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{kpi.label}</p>
              <p className={`mt-1 font-display text-2xl sm:text-3xl font-extrabold ${kpi.valueClass}`}>
                {kpi.value}
              </p>
              <p className={`text-xs font-medium mt-0.5 ${kpi.subClass}`}>{kpi.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
