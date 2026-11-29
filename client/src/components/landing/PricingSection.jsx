import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { supabase, getCachedSession } from '@/lib/supabase'
import { parsePlanCycle } from '@/utils/planCycles'

const FALLBACK_PLANS = [
  {
    id: 'PLN-STARTER',
    name: 'Starter',
    desc: 'Perfect for boutique cafes and small eateries.',
    price: 999,
    cycleId: 'MONTHLY',
    durationDays: 30,
    tableLimit: 10,
    popular: false,
    features: [
      'Up to 10 Tables',
      'Digital QR Menu',
      'Kitchen Display System (KDS)',
      'Basic Analytics & GST Billing',
      'Email Support',
    ],
  },
  {
    id: 'PLN-PROFESSIONAL',
    name: 'Professional',
    desc: 'Ideal for growing restaurants and bustling bars.',
    price: 2499,
    cycleId: 'MONTHLY',
    durationDays: 30,
    tableLimit: 30,
    popular: true,
    features: [
      'Up to 30 Tables',
      'Advanced Customer CRM & Loyalty',
      'Real-time AI Analytics & Forecasting',
      'Staff Management & Live KDS',
      'Priority Support (24/7)',
    ],
  },
  {
    id: 'PLN-ENTERPRISE',
    name: 'Enterprise',
    desc: 'Bespoke solutions for dining chains and hotels.',
    price: 4999,
    cycleId: 'MONTHLY',
    durationDays: 30,
    tableLimit: 9999,
    popular: false,
    features: [
      'Unlimited Tables & Outlets',
      'Full CRM Suite & White-Label Branding',
      'Custom API Integrations',
      'Dedicated Account Manager',
      'Enterprise ISO Security SLA',
    ],
  },
  {
    id: 'PLN-UNLIMITED',
    name: 'All-in-One Welcome',
    desc: 'One-time 3-month welcome offer for new venues (₹700/mo effective).',
    price: 2100,
    cycleId: '3_MONTHS',
    durationDays: 90,
    tableLimit: 9999,
    popular: true,
    isWelcomePlan: true,
    features: [
      'One-Time Welcome Offer • 90 Days',
      'Unlimited Tables & QR Standees',
      'Unlimited Menu Items & Live KDS',
      'Automated GST & 80mm Thermal Print',
      '24/7 Priority WhatsApp Support',
    ],
  },
  {
    id: 'PLN-STARTER-3M',
    name: 'Starter Quarterly',
    desc: '3-month starter plan for boutique cafes (Effective ₹833/mo).',
    price: 2499,
    cycleId: '3_MONTHS',
    durationDays: 90,
    tableLimit: 10,
    popular: false,
    features: [
      'Up to 10 Tables',
      'Digital QR Menu',
      'Kitchen Display System (KDS)',
      'Basic GST Billing & Thermal Print',
      'Email Support',
    ],
  },
  {
    id: 'PLN-PROFESSIONAL-3M',
    name: 'Professional Quarterly',
    desc: '3-month growth plan with full CRM & AI Analytics (₹2,000/mo).',
    price: 5999,
    cycleId: '3_MONTHS',
    durationDays: 90,
    tableLimit: 30,
    popular: false,
    features: [
      'Up to 30 Tables',
      'Customer CRM & Loyalty Directory',
      'Real-time AI Analytics & Forecasting',
      'Staff Management & Live KDS',
      'Priority Support (24/7)',
    ],
  },
  {
    id: 'PLN-ENTERPRISE-3M',
    name: 'Enterprise Quarterly',
    desc: '3-month multi-outlet license with white-label branding & SLA.',
    price: 11999,
    cycleId: '3_MONTHS',
    durationDays: 90,
    tableLimit: 9999,
    popular: false,
    features: [
      'Unlimited Tables & Outlets',
      'Full CRM Suite & White-Label Branding',
      'Custom API Integrations',
      'Dedicated Account Manager',
      'Enterprise ISO Security SLA',
    ],
  },
  {
    id: 'PLN-STARTER-1Y',
    name: 'Starter Annual',
    desc: 'Annual starter plan (₹799/mo effective — Save 20%).',
    price: 9588,
    cycleId: 'ANNUALLY',
    durationDays: 365,
    tableLimit: 10,
    popular: false,
    features: [
      'Up to 10 Tables',
      'Digital QR Menu',
      'Kitchen Display System (KDS)',
      'Basic Analytics & GST Billing',
      'Email Support',
    ],
  },
  {
    id: 'PLN-PROFESSIONAL-1Y',
    name: 'Professional Annual',
    desc: 'Annual growth plan with CRM & AI Analytics (₹1,999/mo effective — Save 20%).',
    price: 23988,
    cycleId: 'ANNUALLY',
    durationDays: 365,
    tableLimit: 30,
    popular: true,
    features: [
      'Up to 30 Tables',
      'Advanced Customer CRM & Loyalty',
      'Real-time AI Analytics & Forecasting',
      'Staff Management & Live KDS',
      'Priority Support (24/7)',
    ],
  },
  {
    id: 'PLN-ENTERPRISE-1Y',
    name: 'Enterprise Annual',
    desc: 'Annual multi-outlet license with white-label branding & SLA (₹3,999/mo effective).',
    price: 47988,
    cycleId: 'ANNUALLY',
    durationDays: 365,
    tableLimit: 9999,
    popular: false,
    features: [
      'Unlimited Tables & Outlets',
      'Full CRM Suite & White-Label Branding',
      'Custom API Integrations',
      'Dedicated Account Manager',
      'Enterprise ISO Security SLA',
    ],
  },
]

const normalizePlan = (p) => {
  const parsed = parsePlanCycle(p)
  const rawCycle = (parsed.cycleId || '').toUpperCase()
  const isQuarterly =
    rawCycle === '3_MONTHS' ||
    rawCycle === 'QUARTERLY' ||
    parsed.durationDays === 90
  const isAnnual = rawCycle === 'ANNUALLY' || parsed.durationDays >= 360
  const isWelcomePlan =
    p.id === 'PLN-UNLIMITED' ||
    String(p.name || '').toLowerCase().includes('unlimited') ||
    String(p.name || '').toLowerCase().includes('welcome')

  const rawFeatures =
    Array.isArray(p.features) && p.features.length > 0
      ? p.features
      : FALLBACK_PLANS[1].features

  return {
    id: p.id || `PLN-${p.name}`,
    name: p.name,
    desc: parsed.cleanDescription || p.desc || 'Complete operating system for modern dining venues.',
    price: parseInt(p.price || 0, 10),
    cycleId: isQuarterly ? '3_MONTHS' : isAnnual ? 'ANNUALLY' : 'MONTHLY',
    durationDays: parsed.durationDays || 30,
    tableLimit: parseInt(p.table_limit || p.tableLimit || 9999, 10),
    popular: Boolean(p.popular),
    isWelcomePlan,
    features: rawFeatures.slice(0, 5),
  }
}

export default function PricingSection() {
  const [billing, setBilling] = useState('monthly')
  const [dbPlans, setDbPlans] = useState(FALLBACK_PLANS)
  const sliderRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true

    const fetchPlans = async () => {
      try {
        const { data, error } = await supabase
          .from('subscription_plans')
          .select('*')
          .order('price', { ascending: true })

        if (!error && data && data.length > 0 && active) {
          const activeRows = data.filter((p) => p.active !== false).map(normalizePlan)
          if (activeRows.length > 0) {
            setDbPlans(activeRows)
          }
        }
      } catch {
        // Keep fallback plans if offline
      }
    }

    fetchPlans()

    const channel = supabase
      .channel('public:landing_subscription_plans_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'subscription_plans' },
        () => {
          fetchPlans()
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [])

  const monthlyPlans = dbPlans.filter((p) => p.cycleId === 'MONTHLY')
  const quarterlyPlans = dbPlans.filter((p) => p.cycleId === '3_MONTHS')
  const annualPlansFromDb = dbPlans.filter((p) => p.cycleId === 'ANNUALLY')

  const effectiveMonthly =
    monthlyPlans.length > 0
      ? monthlyPlans
      : dbPlans === FALLBACK_PLANS
      ? FALLBACK_PLANS.filter((p) => p.cycleId === 'MONTHLY')
      : []

  const effectiveQuarterly =
    quarterlyPlans.length > 0
      ? quarterlyPlans
      : dbPlans === FALLBACK_PLANS
      ? FALLBACK_PLANS.filter((p) => p.cycleId === '3_MONTHS')
      : []

  const visiblePlans =
    billing === 'quarterly'
      ? effectiveQuarterly
      : billing === 'annual'
      ? annualPlansFromDb.length > 0
        ? annualPlansFromDb.map((p) => ({
            ...p,
            displayPrice: p.price >= 5000 ? Math.round(p.price / 12) : p.price,
            isDiscountedAnnual: true,
          }))
        : effectiveMonthly.map((p) => ({
            ...p,
            displayPrice: Math.round(p.price * 0.8),
            isDiscountedAnnual: true,
          }))
      : effectiveMonthly

  const scrollSlider = (direction) => {
    if (!sliderRef.current) return
    const container = sliderRef.current
    const step =
      container.clientWidth < 640
        ? container.clientWidth + 24
        : Math.max(320, Math.round(container.clientWidth * 0.72))
    container.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    })
  }

  const handleBillingChange = (nextMode) => {
    setBilling(nextMode)
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'smooth' })
    }
  }

  const handleSelectPlan = async (plan) => {
    const isEnterprise =
      plan.name.toLowerCase().includes('enterprise') && billing !== 'quarterly'
    if (isEnterprise) {
      navigate('/contact')
      return
    }

    const finalPrice = plan.displayPrice ?? plan.price
    try {
      sessionStorage.setItem(
        'intended_plan',
        JSON.stringify({
          id: plan.id,
          name: plan.name,
          price: finalPrice,
          durationDays: billing === 'annual' ? 365 : plan.durationDays,
          cycleId: billing === 'annual' ? 'ANNUALLY' : plan.cycleId,
        })
      )
    } catch {
      // ignore storage errors
    }

    try {
      const { data: { session } } = await getCachedSession()
      if (session?.user) {
        navigate('/pricing')
        return
      }
    } catch {
      // continue to register
    }
    navigate('/register')
  }

  return (
    <section id="pricing" className="py-20 lg:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">
            Transparent Billing
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-navy-900">
            Simple flat pricing. <span className="italic brand-gradient-text">Zero order cuts.</span>
          </h2>
          <p className="mt-4 text-slate-600 text-base">
            Choose a plan that fits your dining floor. Synced live with our merchant catalog—no hidden fees, cancel anytime.
          </p>

          {/* Monthly / Quarterly / Annual Billing Toggle */}
          <div className="mt-7 inline-flex flex-nowrap items-center justify-center gap-0.5 sm:gap-1 p-1 rounded-full bg-slate-100 border border-slate-200 max-w-full">
            <button
              type="button"
              onClick={() => handleBillingChange('monthly')}
              className={`px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-sm font-semibold whitespace-nowrap transition-all ${
                billing === 'monthly'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => handleBillingChange('quarterly')}
              className={`px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-sm font-semibold whitespace-nowrap transition-all flex items-center gap-1 sm:gap-1.5 ${
                billing === 'quarterly'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <span>Quarterly</span>
              <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-brand-100 text-brand-700 whitespace-nowrap">
                <span className="sm:hidden">₹2,100</span>
                <span className="hidden sm:inline">₹2,100 Welcome</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleBillingChange('annual')}
              className={`px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-sm font-semibold whitespace-nowrap transition-all flex items-center gap-1 sm:gap-1.5 ${
                billing === 'annual'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <span>Annual</span>
              <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-100 text-emerald-700 whitespace-nowrap">
                <span className="sm:hidden">-20%</span>
                <span className="hidden sm:inline">Save 20%</span>
              </span>
            </button>
          </div>
        </div>

        {/* Slidable Carousel Controls */}
        <div className="flex items-center justify-between mb-3 px-1">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {billing === 'quarterly'
              ? '3-Month Plans • Includes One-Time Welcome Offer'
              : billing === 'annual'
              ? 'Annual Plans • 20% Off'
              : 'Monthly Plans • Cancel Anytime'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollSlider('prev')}
              aria-label="Previous pricing plans"
              className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-navy-900 flex items-center justify-center shadow-xs transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollSlider('next')}
              aria-label="Next pricing plans"
              className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-navy-900 flex items-center justify-center shadow-xs transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slidable Cards Track */}
        <div
          ref={sliderRef}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pt-5 pb-4 px-0 sm:px-1 items-stretch"
        >
          {visiblePlans.map((plan) => {
            const shownPrice = plan.displayPrice ?? plan.price
            const isEnterprise =
              plan.name.toLowerCase().includes('enterprise') && billing !== 'quarterly'
            const isQuarterly = billing === 'quarterly' || plan.cycleId === '3_MONTHS'

            return (
              <div
                key={plan.id}
                className={`snap-center sm:snap-start shrink-0 w-full sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] min-h-[440px] rounded-3xl p-6 sm:p-7 flex flex-col justify-between relative ${
                  plan.popular ? 'surface-card-featured' : 'surface-card'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-3.5 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-brand-600 to-brand-violet text-white shadow-brand flex items-center gap-1">
                    {plan.isWelcomePlan ? (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>One-Time Welcome Plan</span>
                      </>
                    ) : (
                      <span>Most Chosen</span>
                    )}
                  </span>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-lg font-bold text-navy-900">{plan.name}</p>
                    {plan.isWelcomePlan && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                        1x Only
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-sm mt-1 line-clamp-2 min-h-[40px] ${
                      plan.popular ? 'text-slate-600' : 'text-slate-500'
                    }`}
                  >
                    {plan.desc}
                  </p>

                  <div className="mt-5 flex items-baseline gap-1.5">
                    <span
                      className={`font-display text-4xl font-extrabold ${
                        plan.popular ? 'brand-gradient-text' : 'text-navy-900'
                      }`}
                    >
                      ₹{shownPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-sm text-slate-500">
                      {isQuarterly ? '/ 3 months' : '/ month'}
                    </span>
                  </div>

                  <p
                    className={`text-xs mt-1 ${
                      plan.popular ? 'text-brand-700 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {plan.isWelcomePlan
                      ? `One-time welcome offer • ₹${Math.round(shownPrice / 3).toLocaleString('en-IN')}/mo effective`
                      : isQuarterly
                      ? `Effective ₹${Math.round(shownPrice / 3).toLocaleString('en-IN')}/mo • 0% commission`
                      : billing === 'annual'
                      ? 'Billed annually (Save 20%) • 0% order commission'
                      : isEnterprise
                      ? 'Billed monthly • Multi-outlet ready'
                      : 'Billed monthly • 0% order commission'}
                  </p>

                  <ul
                    className={`mt-6 space-y-2.5 text-sm ${
                      plan.popular ? 'text-slate-700 font-medium' : 'text-slate-600'
                    }`}
                  >
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-brand-600 shrink-0" />
                        <span className="truncate">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan)}
                  className={
                    plan.popular
                      ? 'mt-7 w-full py-3.5 rounded-full bg-navy-900 hover:bg-navy-800 text-sm font-semibold text-white transition-all shadow-navy'
                      : 'mt-7 w-full py-3 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-navy-900 transition-colors'
                  }
                >
                  {isEnterprise
                    ? 'Talk to Enterprise Sales'
                    : plan.isWelcomePlan
                    ? `Claim Welcome Offer — ₹${shownPrice.toLocaleString('en-IN')}`
                    : isQuarterly
                    ? `Start 3 Months — ₹${shownPrice.toLocaleString('en-IN')}`
                    : 'Start 14-Day Free Trial'}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
