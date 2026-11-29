const rows = [
  {
    feature: 'Order Commission',
    servora: '0% Commission (Flat SaaS)',
    aggregator: '25% – 35% Per Order',
    aggClass: 'text-rose-600 font-medium',
  },
  {
    feature: 'Payment Settlement',
    servora: 'Instant Direct to Bank / UPI',
    aggregator: 'Weekly Payout Cycles',
    aggClass: 'text-slate-500',
  },
  {
    feature: 'Customer Data & CRM',
    servora: '100% Owned by Restaurant',
    aggregator: 'Locked / Hidden by Platform',
    aggClass: 'text-slate-500',
  },
  {
    feature: 'Dine-In QR & Live KDS',
    servora: 'Integrated Floor & Kitchen OS',
    aggregator: 'Delivery Only / Extra Add-on',
    aggClass: 'text-slate-500',
  },
  {
    feature: 'Thermal GST Bill Printing',
    servora: 'Built-in (80mm & 58mm)',
    aggregator: 'Requires External Hardware',
    aggClass: 'text-slate-500',
  },
]

export default function ComparisonTable() {
  return (
    <div id="compare" className="surface-card rounded-3xl overflow-hidden">
      <div className="p-6 sm:p-7 border-b border-slate-100">
        <h3 className="font-display text-xl font-bold text-navy-900">Servora Direct OS vs. Third-Party Aggregators</h3>
        <p className="text-sm text-slate-500 mt-1">Compare unit economics, payouts, and guest ownership side by side.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-50/80">
              <th className="py-4 px-6">Feature &amp; Economics</th>
              <th className="py-4 px-6 text-brand-600">Servora (Direct)</th>
              <th className="py-4 px-6">Swiggy / Zomato / Blinkit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {rows.map((row) => (
              <tr key={row.feature} className="hover:bg-slate-50/60">
                <td className="py-4 px-6 font-semibold text-navy-900">{row.feature}</td>
                <td className="py-4 px-6 text-emerald-600 font-semibold">{row.servora}</td>
                <td className={`py-4 px-6 ${row.aggClass}`}>{row.aggregator}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
