import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ComparisonTable from './ComparisonTable'

const formatINR = (num) => '₹' + Math.round(num).toLocaleString('en-IN')

export default function RoiCalculator() {
  const [orders, setOrders] = useState(600)
  const [aov, setAov] = useState(650)
  const [cut, setCut] = useState(30)
  const navigate = useNavigate()

  const servoraCost = 2499
  const aggCost = Math.round(orders * aov * (cut / 100))
  const monthlySavings = Math.max(0, aggCost - servoraCost)
  const annualSavings = monthlySavings * 12
  const servoraPct = aggCost > 0 ? Math.min(100, Math.max(3, (servoraCost / aggCost) * 100)) : 5

  return (
    <section id="calculator" className="py-20 lg:py-28 bg-slate-50/80 border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">
            Maximum Profit Retention
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-navy-900">
            Keep <span className="italic brand-gradient-text">100% of Your Revenue.</span>
          </h2>
          <p className="mt-4 text-slate-600 text-base sm:text-lg">
            Food aggregators take 25% to 35% of every order. Calculate exactly how much profit your restaurant retains on Servora&apos;s flat SaaS plan.
          </p>
        </div>

        {/* Midnight Navy Calculator Centerpiece */}
        <div className="navy-panel rounded-3xl p-6 sm:p-8 lg:p-10 mb-14 text-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label htmlFor="calc-orders" className="text-slate-300 font-medium">
                    Monthly Direct / Takeaway Orders
                  </label>
                  <span className="font-bold text-brand-200">
                    {orders.toLocaleString('en-IN')} orders
                  </span>
                </div>
                <input
                  id="calc-orders"
                  type="range"
                  min={100}
                  max={3000}
                  step={50}
                  value={orders}
                  onChange={(e) => setOrders(Number(e.target.value))}
                  className="w-full roi-slider"
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>100/mo</span>
                  <span>1,500/mo</span>
                  <span>3,000/mo</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label htmlFor="calc-aov" className="text-slate-300 font-medium">
                    Average Order Value (₹)
                  </label>
                  <span className="font-bold text-brand-200">{formatINR(aov)}</span>
                </div>
                <input
                  id="calc-aov"
                  type="range"
                  min={250}
                  max={2500}
                  step={50}
                  value={aov}
                  onChange={(e) => setAov(Number(e.target.value))}
                  className="w-full roi-slider"
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>₹250</span>
                  <span>₹1,250</span>
                  <span>₹2,500</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-2">
                  <label htmlFor="calc-cut" className="text-slate-300 font-medium">
                    Aggregator Commission Rate
                  </label>
                  <span className="font-bold text-rose-400">{cut}%</span>
                </div>
                <input
                  id="calc-cut"
                  type="range"
                  min={25}
                  max={35}
                  step={1}
                  value={cut}
                  onChange={(e) => setCut(Number(e.target.value))}
                  className="w-full roi-slider"
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>25%</span>
                  <span>30%</span>
                  <span>35%</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl bg-white/[0.06] border border-white/10 p-6 sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Estimated Annual Profit Retained
              </p>
              <p className="mt-2 font-display text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
                {formatINR(annualSavings)}
              </p>
              <p className="mt-1 text-sm text-emerald-400 font-semibold">
                <span>{formatINR(monthlySavings)}</span> saved every single month
              </p>

              <div className="mt-6 space-y-3.5">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-300">Swiggy / Zomato Commission Cost</span>
                    <span className="font-semibold text-rose-400">{formatINR(aggCost)} / mo</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-rose-500 rounded-full" style={{ width: '100%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-200">Servora Professional (Flat 0% Cut)</span>
                    <span className="font-semibold text-emerald-400">₹2,499 / mo</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                      style={{ width: `${servoraPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/register')}
                className="mt-6 w-full py-3.5 rounded-full bg-gradient-to-r from-brand-600 to-brand-violet text-white font-semibold text-sm hover:brightness-110 transition-all shadow-brand"
              >
                Lock In 0% Commission — Start Free Trial
              </button>
            </div>
          </div>
        </div>

        <ComparisonTable />
      </div>
    </section>
  )
}
