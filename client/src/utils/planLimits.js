// Servora Subscription Plan Limits & Entitlements Engine

export const PLAN_TIERS = {
  Starter: {
    id: 'PLN-STARTER',
    name: 'Starter',
    price: 999,
    formattedPrice: '₹999',
    billingPeriod: '1 Month',
    durationDays: 30,
    monthlyEquivalent: '₹999/mo',
    tableLimit: 10,
    menuItemLimit: 150,
    orderMonthlyLimit: 2000,
    crmUnlocked: false,
    advancedAnalytics: false,
    customHardware: false,
    color: 'blue',
    popular: false,
    tagline: 'Essential QR Menu, POS Billing & Live KDS for up to 10 tables',
    features: [
      'Up to 10 Dining Tables & QR Codes',
      'Up to 150 Menu Items',
      'Digital QR Menu (0% Commission)',
      'Live Kitchen Display System (KDS)',
      'Basic GST Billing & Thermal Printing',
      'Email Support',
    ],
  },
  Professional: {
    id: 'PLN-PROFESSIONAL',
    name: 'Professional',
    price: 2499,
    formattedPrice: '₹2,499',
    billingPeriod: '1 Month',
    durationDays: 30,
    monthlyEquivalent: '₹2,499/mo',
    tableLimit: 30,
    menuItemLimit: 500,
    orderMonthlyLimit: 25000,
    crmUnlocked: true,
    advancedAnalytics: true,
    customHardware: false,
    color: 'indigo',
    popular: true,
    tagline: 'Full CRM, AI Analytics & Live KDS for growing restaurants',
    features: [
      'Up to 30 Dining Tables & QR Codes',
      'Up to 500 Menu Items',
      'Customer CRM & Loyalty Directory',
      'Real-time AI Analytics & Forecasting',
      'Staff Management & Live KDS',
      'Priority Support (24/7)',
    ],
  },
  Enterprise: {
    id: 'PLN-ENTERPRISE',
    name: 'Enterprise',
    price: 4999,
    formattedPrice: '₹4,999',
    billingPeriod: '1 Month',
    durationDays: 30,
    monthlyEquivalent: '₹4,999/mo',
    tableLimit: 9999,
    menuItemLimit: 9999,
    orderMonthlyLimit: 999999,
    crmUnlocked: true,
    advancedAnalytics: true,
    customHardware: true,
    color: 'purple',
    popular: false,
    tagline: 'Unlimited multi-outlet operating system with custom integrations',
    features: [
      'Unlimited Tables & Outlets',
      'Unlimited Menu Items & Categories',
      'Full CRM Suite & White-Label Branding',
      'Custom API Integrations',
      'Dedicated Account Manager',
      'Enterprise ISO Security SLA',
    ],
  },
  Unlimited: {
    id: 'PLN-UNLIMITED',
    name: 'All-in-One Unlimited',
    price: 2100,
    formattedPrice: '₹2,100',
    billingPeriod: '3 Months',
    durationDays: 90,
    monthlyEquivalent: '₹700/mo',
    tableLimit: 9999,
    menuItemLimit: 9999,
    orderMonthlyLimit: 999999,
    crmUnlocked: true,
    advancedAnalytics: true,
    customHardware: true,
    color: 'indigo',
    popular: true,
    tagline: 'Complete 3-Month Restaurant Operating System with Zero Limitations',
    features: [
      'Unlimited Dining Tables & QR Codes',
      'Unlimited Menu Items & Categories',
      '3 Months Access (Effective ₹700/month)',
      '0% Commission Direct UPI Ordering',
      'Sub-100ms Kitchen Display System (KDS)',
      'Automated GST Invoicing & Thermal Printing',
      'Multi-Payer Split Bills Engine',
      'High-Resolution QR Standee Studio',
      'Real-Time Sales & Revenue Analytics',
      'Priority 24/7 Phone & WhatsApp Support',
    ],
  },
}

import { parsePlanCycle } from './planCycles'

/**
 * Normalizes any plan name string to its entitlement tier,
 * optionally overridden by a live `subscription_plans` DB row from Admin Panel.
 */
export function getPlanDetails(planName, dbPlanRow = null) {
  const normalized = String(planName || '').trim().toLowerCase()
  let base = PLAN_TIERS.Starter

  if (normalized.includes('unlimited') || normalized.includes('all-in-one') || normalized.includes('welcome')) {
    base = PLAN_TIERS.Unlimited
  } else if (normalized.includes('enterprise')) {
    base = PLAN_TIERS.Enterprise
  } else if (normalized.includes('professional') || normalized.includes('pro')) {
    base = PLAN_TIERS.Professional
  } else if (normalized.includes('starter') || normalized.includes('basic') || normalized.includes('free')) {
    base = PLAN_TIERS.Starter
  }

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

/**
 * Checks if a specific feature count reaches or exceeds the plan limit.
 */
export function isLimitReached(currentCount, limit) {
  if (!limit || limit >= 9999) return false
  return Number(currentCount || 0) >= Number(limit)
}

/**
 * Calculates usage percentage for UI meters.
 */
export function getUsagePercentage(currentCount, limit) {
  if (!limit || limit >= 9999) return 0
  return Math.min(100, Math.round((Number(currentCount || 0) / Math.max(1, Number(limit))) * 100))
}
