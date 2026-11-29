const steps = [
  {
    num: '01',
    title: 'Setup Menu',
    desc: 'Build your visual digital catalog in minutes with smart categories and GST tags.',
  },
  {
    num: '02',
    title: 'Deploy QR',
    desc: 'Place generated table-specific QR standees on every table for instant scan access.',
  },
  {
    num: '03',
    title: 'Receive Orders',
    desc: 'Orders flow straight to your Kitchen Display System (KDS) with audio alerts.',
  },
  {
    num: '04',
    title: 'Analyze Data',
    desc: 'Track real-time sales metrics, peak hours, and loyalty repeat rates automatically.',
  },
]

export default function WorkflowStrip() {
  return (
    <div className="mt-14 rounded-3xl bg-slate-50 border border-slate-200/80 p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-7">
        <h3 className="font-display text-lg font-bold text-navy-900">Go Live in Four Steps</h3>
        <span className="text-xs font-medium text-slate-500">Zero hardware lock-in • Works in any modern browser</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {steps.map((step) => (
          <div key={step.num}>
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-brand-600 text-white text-xs font-bold">
              {step.num}
            </span>
            <h4 className="mt-3 text-base font-bold text-navy-900">{step.title}</h4>
            <p className="mt-1 text-sm text-slate-600">{step.desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
