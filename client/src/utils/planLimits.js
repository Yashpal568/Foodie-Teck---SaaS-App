// Servora Subscription Plan Limits & Entitlements Engine

export const PLAN_TIERS = {
  Starter: {
    id: 'PLN-STARTER', name: 'Basic', price: 699, formattedPrice: '₹699',
    billingPeriod: '1 Month', durationDays: 30, monthlyEquivalent: '₹699/mo',
    tableLimit: 10, menuItemLimit: 150, orderMonthlyLimit: 2000,
    crmUnlocked: false, advancedAnalytics: false, customHardware: false,
    color: 'blue', popular: false,
    tagline: 'QR ordering, POS billing and live KDS for small restaurants',
    features: ['Up to 10 Tables & QR Codes','Up to 150 Menu Items','Digital QR Menu & Direct Ordering','POS Billing with GST Calculation','Kitchen Display System (KDS)','Thermal & PDF Receipts','Basic Sales Reports'],
  },
  Professional: {
    id: 'PLN-PROFESSIONAL', name: 'Pro', price: 1499, formattedPrice: '₹1,499',
    billingPeriod: '1 Month', durationDays: 30, monthlyEquivalent: '₹1,499/mo',
    tableLimit: 30, menuItemLimit: 500, orderMonthlyLimit: 25000,
    crmUnlocked: true, advancedAnalytics: true, customHardware: false,
    color: 'indigo', popular: true,
    tagline: 'More capacity, customer tools and deeper sales insights',
    features: ['Up to 30 Tables & QR Codes','Up to 500 Menu Items','Everything in Basic','Customer Directory & CRM','Customer Loyalty Features','Advanced Sales & Menu Analytics','Split Payment Support','Bulk Menu Import / Export'],
  },
  Enterprise: {
    id: 'PLN-ENTERPRISE', name: 'Premium', price: 2999, formattedPrice: '₹2,999',
    billingPeriod: '1 Month', durationDays: 30, monthlyEquivalent: '₹2,999/mo',
    tableLimit: 9999, menuItemLimit: 9999, orderMonthlyLimit: 999999,
    crmUnlocked: true, advancedAnalytics: true, customHardware: true,
    color: 'purple', popular: false,
    tagline: 'Full-capacity restaurant operations and reporting',
    features: ['Unlimited Tables & QR Codes','Unlimited Menu Items','Everything in Pro','Table Sessions & Live Order Tracking','Complete Sales & Revenue Reports','Advanced Menu Management','58mm / 80mm & A4 / A5 Printing','PDF Invoice & Receipt Export'],
  },
  Unlimited: {
    id: 'PLN-UNLIMITED', name: 'Welcome Offer', price: 2100, formattedPrice: '₹2,100',
    billingPeriod: '3 Months', durationDays: 90, monthlyEquivalent: '₹700/mo',
    tableLimit: 9999, menuItemLimit: 9999, orderMonthlyLimit: 999999,
    crmUnlocked: true, advancedAnalytics: true, customHardware: true,
    color: 'indigo', popular: false,
    tagline: 'Pay once for 90 days with the full Premium feature set. After 90 days, choose Premium at ₹2,999/month to continue.',
    features: ['Unlimited Tables & QR Codes','Unlimited Menu Items','Everything in Pro','Table Sessions & Live Order Tracking','Complete Sales & Revenue Reports','Advanced Menu Management','58mm / 80mm & A4 / A5 Printing','PDF Invoice & Receipt Export'],
  },
}

import { parsePlanCycle } from './planCycles'

export function getPlanDetails(planName, dbPlanRow = null) {
  const normalized = String(planName || '').trim().toLowerCase()
  let base = PLAN_TIERS.Starter
  if (normalized.includes('unlimited') || normalized.includes('all-in-one') || normalized.includes('welcome')) base = PLAN_TIERS.Unlimited
  else if (normalized.includes('premium') || normalized.includes('enterprise')) base = PLAN_TIERS.Enterprise
  else if (normalized.includes('professional') || normalized === 'pro' || normalized.startsWith('pro ') || normalized.includes(' pro')) base = PLAN_TIERS.Professional
  else if (normalized.includes('starter') || normalized.includes('basic') || normalized.includes('free')) base = PLAN_TIERS.Starter

  if (!dbPlanRow) return base
  const parsed = parsePlanCycle(dbPlanRow)
  return {
    ...base,
    id: dbPlanRow.id || base.id,
    name: dbPlanRow.name || base.name,
    price: Number(dbPlanRow.price ?? base.price),
    durationDays: parsed.durationDays || dbPlanRow.duration_days || base.durationDays,
    tableLimit: Number(dbPlanRow.table_limit ?? dbPlanRow.tableLimit ?? base.tableLimit),
    menuItemLimit: Number(dbPlanRow.menu_item_limit ?? dbPlanRow.menuItemLimit ?? base.menuItemLimit),
    crmUnlocked: parsed.crmUnlocked !== null ? parsed.crmUnlocked : base.crmUnlocked,
    advancedAnalytics: parsed.advancedAnalytics !== null ? parsed.advancedAnalytics : base.advancedAnalytics,
    features: Array.isArray(dbPlanRow.features) && dbPlanRow.features.length > 0 ? dbPlanRow.features : base.features,
  }
}

export function isLimitReached(currentCount, limit) {
  if (!limit || limit >= 9999) return false
  return Number(currentCount || 0) >= Number(limit)
}

export function getUsagePercentage(currentCount, limit) {
  if (!limit || limit >= 9999) return 0
  return Math.min(100, Math.round((Number(currentCount || 0) / Math.max(1, Number(limit))) * 100))
}
