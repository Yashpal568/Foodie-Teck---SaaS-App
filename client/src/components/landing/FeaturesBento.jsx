import { ScanLine, ChefHat, Receipt, BarChart3, Globe, ArrowUpRight, ArrowRight } from 'lucide-react'
import WorkflowStrip from './WorkflowStrip'

export default function FeaturesBento({ onOpenGstModal }) {
  const scrollToDemo = (e) => {
    e.preventDefault()
    const el = document.getElementById('live-demo')
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="features" className="py-20 lg:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">
            The Hub of Precision
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-navy-900">
            Every dining floor bottleneck,{' '}
            <span className="italic brand-gradient-text">engineered out.</span>
          </h2>
          <p className="mt-4 text-slate-600 text-base sm:text-lg">
            Replace fragmented POS tools, paper KOT slips, and high-commission middlemen with one unified operating system.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {/* Card 1 */}
          <div className="md:col-span-3 surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between hover:border-brand-300 transition-all">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-brand-50 border border-brand-200/80 flex items-center justify-center mb-5">
                <ScanLine className="w-5 h-5 text-brand-600" />
              </div>
              <h3 className="font-display text-xl font-bold text-navy-900">Precision QR Ordering</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Generate table-specific QR standees in seconds. Guests scan in any mobile browser—zero app downloads—and customize dishes in under 1 second, lifting average bills by 24%.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-brand-600 font-semibold">Instant Mobile Web • Smart Upsells</span>
              <a
                href="#live-demo"
                onClick={scrollToDemo}
                className="text-navy-900 hover:text-brand-600 flex items-center gap-1 font-semibold"
              >
                Try Demo <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Card 2 */}
          <div className="md:col-span-3 surface-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between hover:border-brand-300 transition-all">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-5">
                <ChefHat className="w-5 h-5 text-emerald-600" />
              </div>
              <h3 className="font-display text-xl font-bold text-navy-900">
                Instant Kitchen Display (KDS)
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Orders stream directly to kitchen screens with audio chimes and color-coded status tracking (Pending, Cooking, Ready, Served)—eliminating lost paper KOTs and cutting turnover time by 20%.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70">
                Pending
              </span>
              <span className="text-slate-300">→</span>
              <span className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200/70">
                Cooking
              </span>
              <span className="text-slate-300">→</span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                Ready
              </span>
              <span className="text-slate-300">→</span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">Served</span>
            </div>
          </div>

          {/* Card 3 */}
          <div className="md:col-span-2 surface-card rounded-3xl p-6 flex flex-col justify-between hover:border-brand-300 transition-all">
            <div>
              <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200/80 flex items-center justify-center mb-4">
                <Receipt className="w-5 h-5 text-brand-600" />
              </div>
              <h3 className="font-display text-lg font-bold text-navy-900">
                Automated GST &amp; Thermal Print
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Built-in 5% food GST &amp; 18% beverage tax engine, split-payments (by person, item, or amount), and 1-click 80mm &amp; 58mm thermal printing.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGstModal}
              className="mt-5 text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1 self-start"
            >
              Preview 80mm GST Bill <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card 4 */}
          <div className="md:col-span-2 surface-card rounded-3xl p-6 flex flex-col justify-between hover:border-brand-300 transition-all">
            <div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center mb-4">
                <BarChart3 className="w-5 h-5 text-brand-700" />
              </div>
              <h3 className="font-display text-lg font-bold text-navy-900">AI-Powered Analytics</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Real-time forecasting for peak hours, top-margin dishes, staff scheduling, and table turnover velocity in one live dashboard.
              </p>
            </div>
            <div className="mt-5 flex items-end gap-1.5 h-10">
              <span className="flex-1 bg-slate-100 rounded-t h-4" />
              <span className="flex-1 bg-brand-100 rounded-t h-6" />
              <span className="flex-1 bg-brand-200 rounded-t h-5" />
              <span className="flex-1 bg-brand-500/75 rounded-t h-8" />
              <span className="flex-1 bg-brand-600 rounded-t h-10" />
            </div>
          </div>

          {/* Card 5 */}
          <div className="md:col-span-2 surface-card rounded-3xl p-6 flex flex-col justify-between hover:border-brand-300 transition-all">
            <div>
              <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200/80 flex items-center justify-center mb-4">
                <Globe className="w-5 h-5 text-brand-600" />
              </div>
              <h3 className="font-display text-lg font-bold text-navy-900">Own Your CRM &amp; Hardware</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                100% guest data ownership with automated loyalty rewards, instant multi-language menus, and browser-native access on any iPad, Android, or POS.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-600">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100">iPad / Android</span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100">Multi-Language</span>
              <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700">ISO Secured</span>
            </div>
          </div>
        </div>

        <WorkflowStrip />
      </div>
    </section>
  )
}
