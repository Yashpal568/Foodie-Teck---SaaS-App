import { Star } from 'lucide-react'

const testimonials = [
  {
    quote: '"Servora decreased our table turnover time by 20%. The Kitchen Display System alone is worth the investment."',
    initials: 'MT',
    avatarClass: 'bg-brand-50 text-brand-700',
    name: 'Michael T.',
    role: 'Owner, The Rustic Spoon',
  },
  {
    quote: '"We ditched three different software subscriptions. Servora handles our QR menus, CRM, and analytics seamlessly."',
    initials: 'SW',
    avatarClass: 'bg-emerald-50 text-emerald-700',
    name: 'Sarah W.',
    role: 'Operations Director, Cafe Vibe',
  },
  {
    quote: '"The real-time sales telemetry helped us optimize our weekend staffing. We are saving thousands a month."',
    initials: 'DL',
    avatarClass: 'bg-indigo-50 text-indigo-700',
    name: 'David L.',
    role: 'Manager, Bistro 99',
  },
]

export default function Testimonials() {
  return (
    <section className="py-20 bg-slate-50/80 border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">Success Stories</p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-navy-900">
            Trusted by modern hospitality teams.
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t) => (
            <div key={t.name} className="surface-card rounded-3xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex gap-1 text-brand-600 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-brand-600" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{t.quote}</p>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${t.avatarClass}`}>
                  {t.initials}
                </div>
                <div>
                  <p className="text-sm font-bold text-navy-900">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
