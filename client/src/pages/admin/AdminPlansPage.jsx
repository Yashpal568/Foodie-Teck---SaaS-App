import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Plus, Edit3, Trash2, Users, TrendingUp, Zap, Crown, 
  Rocket, Star, Shield, Check, ChevronRight, BarChart3,
  ArrowUpRight, Sparkles, Package, X, Save, Layers, Lock, 
  IndianRupee, Store, FileCheck, ExternalLink, RefreshCw,
  QrCode, UtensilsCrossed, ChefHat, Receipt, AlertCircle,
  Clock, ShieldCheck, Calendar
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getPlanDetails } from '@/utils/planLimits'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog'
import { supabase, ensureAdminSession } from '@/lib/adminSupabase'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import { BILLING_CYCLES, parsePlanCycle, encodePlanDescription } from '@/utils/planCycles'

const defaultPlans = [
  {
    "id": "PLN-STARTER",
    "name": "Basic",
    "price": 699,
    "durationDays": 30,
    "cycleId": "MONTHLY",
    "tableLimit": 10,
    "menuItemLimit": 150,
    "color": "blue",
    "popular": false,
    "desc": "Essential QR ordering, POS billing and kitchen workflow for small restaurants.",
    "features": [
      "Up to 10 Tables & QR Codes",
      "Up to 150 Menu Items",
      "Digital QR Menu & Direct Ordering",
      "POS Billing with GST Calculation",
      "Kitchen Display System (KDS)",
      "Thermal & PDF Receipts",
      "Basic Sales Reports"
    ]
  },
  {
    "id": "PLN-PROFESSIONAL",
    "name": "Pro",
    "price": 1499,
    "durationDays": 30,
    "cycleId": "MONTHLY",
    "tableLimit": 30,
    "menuItemLimit": 500,
    "color": "indigo",
    "popular": true,
    "desc": "More capacity plus customer tools and deeper sales insights for growing restaurants.",
    "features": [
      "Up to 30 Tables & QR Codes",
      "Up to 500 Menu Items",
      "Everything in Basic",
      "Customer Directory & CRM",
      "Customer Loyalty Features",
      "Advanced Sales & Menu Analytics",
      "Split Payment Support",
      "Bulk Menu Import / Export"
    ]
  },
  {
    "id": "PLN-ENTERPRISE",
    "name": "Premium",
    "price": 2999,
    "durationDays": 30,
    "cycleId": "MONTHLY",
    "tableLimit": 9999,
    "menuItemLimit": 9999,
    "color": "purple",
    "popular": false,
    "desc": "Full-capacity restaurant operations with expanded menu, table and reporting limits.",
    "features": [
      "Unlimited Tables & QR Codes",
      "Unlimited Menu Items",
      "Everything in Pro",
      "Table Sessions & Live Order Tracking",
      "Complete Sales & Revenue Reports",
      "Advanced Menu Management",
      "58mm / 80mm & A4 / A5 Printing",
      "PDF Invoice & Receipt Export"
    ]
  },
  {
    "id": "PLN-STARTER-3M",
    "name": "Basic Quarterly",
    "price": 2099,
    "durationDays": 90,
    "cycleId": "3_MONTHS",
    "tableLimit": 10,
    "menuItemLimit": 150,
    "color": "blue",
    "popular": false,
    "desc": "Basic features for 90 days, billed quarterly.",
    "features": [
      "Up to 10 Tables & QR Codes",
      "Up to 150 Menu Items",
      "Digital QR Menu & Direct Ordering",
      "POS Billing with GST Calculation",
      "Kitchen Display System (KDS)",
      "Thermal & PDF Receipts",
      "Basic Sales Reports"
    ]
  },
  {
    "id": "PLN-PROFESSIONAL-3M",
    "name": "Pro Quarterly",
    "price": 3999,
    "durationDays": 90,
    "cycleId": "3_MONTHS",
    "tableLimit": 30,
    "menuItemLimit": 500,
    "color": "indigo",
    "popular": true,
    "desc": "Pro features for 90 days, billed quarterly.",
    "features": [
      "Up to 30 Tables & QR Codes",
      "Up to 500 Menu Items",
      "Everything in Basic",
      "Customer Directory & CRM",
      "Customer Loyalty Features",
      "Advanced Sales & Menu Analytics",
      "Split Payment Support",
      "Bulk Menu Import / Export"
    ]
  },
  {
    "id": "PLN-ENTERPRISE-3M",
    "name": "Premium Quarterly",
    "price": 7999,
    "durationDays": 90,
    "cycleId": "3_MONTHS",
    "tableLimit": 9999,
    "menuItemLimit": 9999,
    "color": "purple",
    "popular": false,
    "desc": "Premium features for 90 days, billed quarterly.",
    "features": [
      "Unlimited Tables & QR Codes",
      "Unlimited Menu Items",
      "Everything in Pro",
      "Table Sessions & Live Order Tracking",
      "Complete Sales & Revenue Reports",
      "Advanced Menu Management",
      "58mm / 80mm & A4 / A5 Printing",
      "PDF Invoice & Receipt Export"
    ]
  },
  {
    "id": "PLN-STARTER-1Y",
    "name": "Basic Annual",
    "price": 6999,
    "durationDays": 365,
    "cycleId": "ANNUALLY",
    "tableLimit": 10,
    "menuItemLimit": 150,
    "color": "blue",
    "popular": false,
    "desc": "Basic features for 12 months, billed annually.",
    "features": [
      "Up to 10 Tables & QR Codes",
      "Up to 150 Menu Items",
      "Digital QR Menu & Direct Ordering",
      "POS Billing with GST Calculation",
      "Kitchen Display System (KDS)",
      "Thermal & PDF Receipts",
      "Basic Sales Reports"
    ]
  },
  {
    "id": "PLN-PROFESSIONAL-1Y",
    "name": "Pro Annual",
    "price": 14399,
    "durationDays": 365,
    "cycleId": "ANNUALLY",
    "tableLimit": 30,
    "menuItemLimit": 500,
    "color": "indigo",
    "popular": true,
    "desc": "Pro features for 12 months, billed annually.",
    "features": [
      "Up to 30 Tables & QR Codes",
      "Up to 500 Menu Items",
      "Everything in Basic",
      "Customer Directory & CRM",
      "Customer Loyalty Features",
      "Advanced Sales & Menu Analytics",
      "Split Payment Support",
      "Bulk Menu Import / Export"
    ]
  },
  {
    "id": "PLN-ENTERPRISE-1Y",
    "name": "Premium Annual",
    "price": 28799,
    "durationDays": 365,
    "cycleId": "ANNUALLY",
    "tableLimit": 9999,
    "menuItemLimit": 9999,
    "color": "purple",
    "popular": false,
    "desc": "Premium features for 12 months, billed annually.",
    "features": [
      "Unlimited Tables & QR Codes",
      "Unlimited Menu Items",
      "Everything in Pro",
      "Table Sessions & Live Order Tracking",
      "Complete Sales & Revenue Reports",
      "Advanced Menu Management",
      "58mm / 80mm & A4 / A5 Printing",
      "PDF Invoice & Receipt Export"
    ]
  }  {
    "id": "PLN-UNLIMITED",
    "name": "Welcome Offer",
    "price": 2100,
    "durationDays": 90,
    "cycleId": "3_MONTHS",
    "tableLimit": 9999,
    "menuItemLimit": 9999,
    "color": "amber",
    "popular": true,
    "desc": "One-time 90-day launch offer with the complete Premium feature set. After the offer period, continue on Premium at its regular price of ₹2,999/month.",
    "features": [
      "Unlimited Tables & QR Codes",
      "Unlimited Menu Items",
      "Everything in Pro",
      "Table Sessions & Live Order Tracking",
      "Complete Sales & Revenue Reports",
      "Advanced Menu Management",
      "58mm / 80mm & A4 / A5 Printing",
      "PDF Invoice & Receipt Export"
    ]
  },

]

export default function AdminPlansPage() {
  const [plans, setPlans] = useState([])
  const [liveMetrics, setLiveMetrics] = useState({})
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editMode, setEditMode] = useState(false)
  
  // Plan form fields
  const [planId, setPlanId] = useState('')
  const [planName, setPlanName] = useState('')
  const [planPrice, setPlanPrice] = useState('699')
  const [billingCycle, setBillingCycle] = useState('3_MONTHS')
  const [durationDays, setDurationDays] = useState(90)
  const [planLimit, setPlanLimit] = useState('9999')
  const [menuItemLimit, setMenuItemLimit] = useState('9999')
  const [planDesc, setPlanDesc] = useState('')
  const [planFeaturesText, setPlanFeaturesText] = useState('')
  const [crmUnlocked, setCrmUnlocked] = useState(true)
  const [advancedAnalytics, setAdvancedAnalytics] = useState(true)
  const [isPopular, setIsPopular] = useState(false)
  
  const [, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [activeMerchantsCount, setActiveMerchantsCount] = useState(0)
  const [cycleFilter, setCycleFilter] = useState('ALL')

  const fetchPlansAndMetrics = async () => {
    try {
      setLoading(true)
      let activePlans = defaultPlans.map((p) => ({ ...p, isUnsynced: true }))
      try {
        const { data: dbPlans } = await supabase
          .from('subscription_plans')
          .select('*')
          .order('created_at', { ascending: true })

        if (dbPlans && dbPlans.length > 0) {
          const normalizedDb = dbPlans.map((p) => {
            const parsed = parsePlanCycle(p)
            return {
              id: p.id || `PLN-${p.name}`,
              name: p.name,
              price: parseInt(p.price || 2100, 10),
              durationDays: parsed.durationDays,
              cycleId: parsed.cycleId,
              cycle: parsed.cycle,
              unitText: parsed.unitText,
              monthlyEquivalent: parsed.monthlyEquivalent,
              tableLimit: parseInt(p.table_limit || p.tableLimit || 9999, 10),
              menuItemLimit: parseInt(p.menu_item_limit || 9999, 10),
              crmUnlocked: parsed.crmUnlocked,
              advancedAnalytics: parsed.advancedAnalytics,
              color: p.color || 'indigo',
              popular: p.popular !== undefined ? p.popular : true,
              desc: parsed.cleanDescription || 'Complete feature access for venues.',
              features:
                Array.isArray(p.features) && p.features.length > 0
                  ? p.features
                  : defaultPlans[0].features,
              isUnsynced: false,
            }
          })

          // Merge DB plans with defaultPlans and auto-post missing plans from Admin Panel to Supabase
          const dbById = new Map(normalizedDb.map((p) => [p.id, p]))
          const missingDefaults = defaultPlans.filter((def) => !dbById.has(def.id))

          if (missingDefaults.length > 0) {
            try {
              const adminUser = await ensureAdminSession()
              if (adminUser) {
                const missingPayload = missingDefaults.map((p) => ({
                  id: p.id,
                  name: p.name,
                  price: p.price,
                  table_limit: p.tableLimit,
                  menu_item_limit: p.menuItemLimit,
                  duration_days: p.durationDays,
                  description: encodePlanDescription(p.desc, p.cycleId, p.durationDays),
                  features: p.features,
                  color: p.color,
                  popular: p.popular,
                  active: true,
                }))
                const { error: autoSyncErr } = await supabase
                  .from('subscription_plans')
                  .upsert(missingPayload)
                if (!autoSyncErr) {
                  missingDefaults.forEach((def) => {
                    dbById.set(def.id, { ...def, isUnsynced: false })
                  })
                }
              }
            } catch (syncErr) {
              console.warn('Auto-sync missing plans skipped:', syncErr)
            }
          }

          const merged = [...normalizedDb]
          missingDefaults.forEach((def) => {
            const synced = dbById.get(def.id)
            merged.push(synced || { ...def, isUnsynced: true })
          })
          activePlans = merged
        } else {
          // Empty DB catalog: post defaultPlans directly from Admin Panel if authenticated
          try {
            const adminUser = await ensureAdminSession()
            if (adminUser) {
              const initialPayload = defaultPlans.map((p) => ({
                id: p.id,
                name: p.name,
                price: p.price,
                table_limit: p.tableLimit,
                menu_item_limit: p.menuItemLimit,
                duration_days: p.durationDays,
                description: encodePlanDescription(p.desc, p.cycleId, p.durationDays),
                features: p.features,
                color: p.color,
                popular: p.popular,
                active: true,
              }))
              const { error: initErr } = await supabase
                .from('subscription_plans')
                .upsert(initialPayload)
              if (!initErr) {
                activePlans = defaultPlans.map((p) => ({ ...p, isUnsynced: false }))
              }
            }
          } catch (initSyncErr) {
            console.warn('Initial admin catalog sync skipped:', initSyncErr)
          }
        }
      } catch (err) {
        console.warn('Using default plans:', err)
      }
      setPlans(activePlans)

      try {
        const [{ data: subs }, { data: rests }] = await Promise.all([
          supabase.from('subscriptions').select('*'),
          supabase.from('restaurants').select('id, business_name, email, status')
        ])

        const activeRests = (rests || []).filter(r => String(r.status || '').toLowerCase() !== 'suspended')
        setActiveMerchantsCount(activeRests.length)

        const nowTime = Date.now()
        const trulyActiveSubs = (subs || []).filter(s => {
          const upper = String(s.status || '').trim().toUpperCase()
          const isStatusActive = ['ACTIVE', 'APPROVED', 'VERIFIED', 'TRIAL'].includes(upper)
          const notCancelled = !['CANCELLED', 'REJECTED', 'EXPIRED'].includes(upper)
          const isUnexpired = s.end_date ? new Date(s.end_date).getTime() > nowTime : true
          return isStatusActive && notCancelled && isUnexpired
        })

        const expiredSubs = (subs || []).filter(s => {
          const upper = String(s.status || '').trim().toUpperCase()
          if (['CANCELLED', 'REJECTED'].includes(upper)) return false
          return (s.end_date && new Date(s.end_date).getTime() <= nowTime) || upper === 'EXPIRED'
        })

        const subMatchesPlan = (sub, plan) => {
          const subPlanName = String(sub.plan_name || '').trim().toLowerCase()
          const subPrice = Number(sub.price || 0)
          const planNameLower = String(plan.name || '').trim().toLowerCase()

          if (sub.plan_id && sub.plan_id === plan.id) return true
          if (subPlanName && subPlanName === planNameLower) return true

          // Match historical "All-in-One Unlimited" / ₹2,100 subscribers to PLN-UNLIMITED
          if (plan.id === 'PLN-UNLIMITED') {
            if (
              subPlanName.includes('unlimited') ||
              subPlanName.includes('welcome') ||
              subPlanName.includes('all-in-one') ||
              subPrice === 2100
            ) {
              return true
            }
          }

          if (plan.id === 'PLN-STARTER' && (subPlanName === 'basic' || subPlanName === 'starter')) {
            return true
          }
          if (plan.id === 'PLN-PROFESSIONAL' && (subPlanName === 'professional' || subPlanName === 'pro')) {
            return true
          }
          if (plan.id === 'PLN-ENTERPRISE' && (subPlanName === 'enterprise' || subPlanName === 'premium')) {
            return true
          }
          return false
        }

        const metrics = {}

        activePlans.forEach(p => {
          const matchingActive = trulyActiveSubs.filter(s => subMatchesPlan(s, p))
          const matchingExpired = expiredSubs.filter(s => subMatchesPlan(s, p))

          const uniqueStores = new Set(matchingActive.map(s => s.restaurant_id || s.id))
          const activeCount = uniqueStores.size
          const activeMRR = matchingActive.reduce((acc, sub) => acc + parseInt(sub.price || p.price || 0, 10), 0)

          metrics[p.id] = { 
            subscribers: activeCount, 
            mrr: activeMRR,
            expiredCount: matchingExpired.length
          }
        })
        setLiveMetrics(metrics)
      } catch (err) {
        console.error("Failed to load plan metrics:", err)
      }
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    const init = async () => {
      await ensureAdminSession()
      await fetchPlansAndMetrics()
    }
    init()

    const channel = supabase
      .channel('public:admin_plans_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscription_plans' }, fetchPlansAndMetrics)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions' }, fetchPlansAndMetrics)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, fetchPlansAndMetrics)
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  const totalMRR = Object.values(liveMetrics).reduce((a, m) => a + (m.mrr || 0), 0)
  const totalActiveSubs = Object.values(liveMetrics).reduce((a, m) => a + (m.subscribers || 0), 0)
  const totalExpiredSubs = Object.values(liveMetrics).reduce((a, m) => a + (m.expiredCount || 0), 0)

  const syncCatalogToDb = async () => {
    try {
      const adminUser = await ensureAdminSession()
      if (!adminUser) {
        toast.error('Admin Session Required', { description: 'Please sign in as Platform Admin to sync plans.' })
        return
      }
      const payload = defaultPlans.map((p) => {
        const tierDefaults = getPlanDetails(p.name)
        return {
          id: p.id,
          name: p.name,
          price: p.price,
          table_limit: p.tableLimit,
          menu_item_limit: p.menuItemLimit,
          duration_days: p.durationDays,
          description: encodePlanDescription(p.desc, p.cycleId, p.durationDays, {
            crmUnlocked: tierDefaults.crmUnlocked,
            advancedAnalytics: tierDefaults.advancedAnalytics,
          }),
          features: p.features,
          color: p.color,
          popular: p.popular,
          active: true,
        }
      })
      const { error } = await supabase.from('subscription_plans').upsert(payload)
      if (error) throw error

      toast.success('All 10 plans, including the Welcome Offer, synced to Supabase', {
        description: 'Basic, Pro, Premium and the one-time Welcome Offer are now synced.',
      })
      fetchPlansAndMetrics()
    } catch (err) {
      toast.error('Failed to sync catalog', { description: err?.message || 'Check admin permissions' })
    }
  }

  const openNewPlan = () => {
    setEditMode(false)
    setPlanId(`PLN-${Date.now().toString().slice(-4)}`)
    setPlanName('')
    setBillingCycle('3_MONTHS')
    setDurationDays(90)
    setPlanPrice('699')
    setPlanLimit('9999')
    setMenuItemLimit('9999')
    setPlanDesc('Complete operating system with unlimited tables, QR menus, and 0% commission direct ordering.')
    setPlanFeaturesText(defaultPlans[0].features.join('\n'))
    setCrmUnlocked(true)
    setAdvancedAnalytics(true)
    setIsPopular(plans.length === 0)
    setDialogOpen(true)
  }

  const applyPreset = (presetKey) => {
    switch (presetKey) {
      case 'MONTHLY':
        setBillingCycle('MONTHLY')
        setDurationDays(30)
        setPlanName('All-in-One Monthly')
        setPlanPrice('799')
        setPlanLimit('9999')
        setPlanDesc('Monthly recurring access for agile restaurants with unlimited tables and menu items.')
        break
      case '3_MONTHS':
        setBillingCycle('3_MONTHS')
        setDurationDays(90)
        setPlanName('All-in-One Unlimited (Quarterly)')
        setPlanPrice('2100')
        setPlanLimit('9999')
        setPlanDesc('Complete 3-month operating system with unlimited dining tables, unlimited menu items, and 0% commission.')
        break
      case '6_MONTHS':
        setBillingCycle('6_MONTHS')
        setDurationDays(180)
        setPlanName('All-in-One Growth (6 Months)')
        setPlanPrice('3900')
        setPlanLimit('9999')
        setPlanDesc('6-month high-growth package with priority setup, live kitchen KDS, and WhatsApp marketing.')
        break
      case 'ANNUALLY':
        setBillingCycle('ANNUALLY')
        setDurationDays(365)
        setPlanName('All-in-One Enterprise (Annual)')
        setPlanPrice('6999')
        setPlanLimit('9999')
        setPlanDesc('Full 1-year comprehensive license with dedicated operational support and custom branding.')
        break
      default:
        break
    }
  }

  const handleCycleChange = (cycleKey) => {
    setBillingCycle(cycleKey)
    const meta = BILLING_CYCLES[cycleKey]
    if (meta && cycleKey !== 'CUSTOM') {
      setDurationDays(meta.durationDays)
    }
  }

  const openModifyPlan = (p) => {
    const resolvedAccess = getPlanDetails(p.name, p)
    setEditMode(true)
    setPlanId(p.id)
    setPlanName(p.name)
    setPlanPrice(String(p.price))
    setBillingCycle(p.cycleId || '3_MONTHS')
    setDurationDays(p.durationDays || 90)
    setPlanLimit(String(p.tableLimit || 9999))
    setMenuItemLimit(String(p.menuItemLimit || resolvedAccess.menuItemLimit || 9999))
    setPlanDesc(p.desc || '')
    setPlanFeaturesText((p.features || defaultPlans[0].features).join('\n'))
    setCrmUnlocked(Boolean(resolvedAccess.crmUnlocked))
    setAdvancedAnalytics(Boolean(resolvedAccess.advancedAnalytics))
    setIsPopular(Boolean(p.popular))
    setDialogOpen(true)
  }

  const handleDelete = async (id) => {
    const remaining = plans.filter(p => p.id !== id)
    if (remaining.length === 0) {
      toast.error('Cannot Delete Sole Plan', { description: 'At least one active plan must remain configured.' })
      return
    }
    try {
      const adminUser = await ensureAdminSession()
      if (!adminUser) {
        toast.error('Admin Session Required', { description: 'Please sign in as Platform Admin to delete plans.' })
        return
      }
      const { error } = await supabase.from('subscription_plans').delete().eq('id', id)
      if (error) throw error
      setPlans(remaining)
      toast.success('Subscription Tier Deleted', { description: `Plan ID ${id} removed from Supabase.` })
    } catch (err) {
      toast.error('Failed to Delete Plan', { description: err?.message || 'Check admin permissions and retry.' })
    }
  }

  const handleSave = async () => {
    if (!planName || !planPrice || !planLimit) {
      toast.error('Missing Required Fields', { description: 'Please fill in Name, Price, and Table Limit.' })
      return
    }

    const priceNum = parseInt(planPrice, 10)
    const durationNum = parseInt(durationDays, 10) || 90
    const tableNum = parseInt(planLimit, 10) || 9999
    const menuNum = parseInt(menuItemLimit, 10) || 9999
    const encodedDescription = encodePlanDescription(planDesc, billingCycle, durationNum, {
      crmUnlocked,
      advancedAnalytics,
    })

    const parsedFeatures = planFeaturesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const cycleMeta = BILLING_CYCLES[billingCycle] || BILLING_CYCLES['3_MONTHS']
    const existingPlan = editMode ? plans.find((p) => p.id === planId) : null
    const rawFeatures =
      parsedFeatures.length > 0
        ? parsedFeatures
        : existingPlan?.features?.length > 0
        ? existingPlan.features
        : defaultPlans[0].features

    // Keep "Up to X Tables" feature bullet automatically in sync with Table Limit
    const finalFeatures = rawFeatures.map((line) => {
      if (/^up to \d+ tables?$/i.test(line.trim())) {
        return tableNum >= 9999 ? 'Unlimited Tables' : `Up to ${tableNum} Tables`
      }
      if (/^up to \d+ menu items?$/i.test(line.trim())) {
        return menuNum >= 9999 ? 'Unlimited Menu Items' : `Up to ${menuNum} Menu Items`
      }
      return line
    })

    const newObj = {
      id: planId,
      name: planName,
      price: priceNum,
      durationDays: durationNum,
      cycleId: billingCycle,
      cycle: cycleMeta,
      unitText: cycleMeta.unitText,
      monthlyEquivalent: Math.round(priceNum / Math.max(1, durationNum / 30)),
      tableLimit: tableNum,
      menuItemLimit: menuNum,
      crmUnlocked,
      advancedAnalytics,
      color: existingPlan?.color || 'indigo',
      desc: planDesc || 'Complete operating system with unlimited tables and menu items.',
      popular: isPopular,
      features: finalFeatures,
      isUnsynced: false,
    }

    try {
      const adminUser = await ensureAdminSession()
      if (!adminUser) {
        toast.error('Admin Session Required', { description: 'Please sign in as Platform Admin to save changes.' })
        return
      }
      const { error } = await supabase.from('subscription_plans').upsert({
        id: planId,
        name: planName,
        price: priceNum,
        table_limit: tableNum,
        menu_item_limit: menuNum,
        duration_days: durationNum,
        description: encodedDescription,
        features: finalFeatures,
        color: newObj.color,
        popular: isPopular,
        active: true,
      })
      if (error) throw error
    } catch (err) {
      toast.error('Failed to Save Plan to Supabase', {
        description: err?.message || 'Check admin permissions and retry.',
      })
      return
    }

    let updated = [...plans]
    if (editMode) {
      updated = updated.map((p) => (p.id === planId ? { ...p, ...newObj } : p))
    } else {
      updated.push(newObj)
    }
    setPlans(updated)

    setDialogOpen(false)
    toast.success(editMode ? 'Tier Architecture Updated' : 'New Subscription Tier Provisioned', {
      description: `${planName} (₹${priceNum} ${cycleMeta.unitText}) saved directly to Supabase.`,
    })
  }

  const activeCycleMeta = BILLING_CYCLES[billingCycle] || BILLING_CYCLES['3_MONTHS']
  const effectiveMonthly = Math.round((parseInt(planPrice) || 0) / Math.max(1, durationDays / 30))

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-8 max-w-7xl mx-auto font-sans select-none">
      
      {/* ─── ⚡ SHADCN STUDIO ENTERPRISE HEADER ──────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200/80">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Admin Platform Control
            </span>
            <span className="text-slate-300">•</span>
            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 px-2.5 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Multi-Cadence Plan Engine Active
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Subscription Plans & Pricing Architecture
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-500 max-w-2xl">
            Configure SaaS commercial pricing tiers across Monthly, 3-Month, 6-Month, and Annual cycles. Changes sync in real-time to public checkout and merchant dashboard locks.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button 
            onClick={() => {
              setIsRefreshing(true)
              fetchPlansAndMetrics()
            }}
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            className="h-9 px-3.5 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Sync DB</span>
          </Button>

          <a 
            href="/pricing" 
            target="_blank" 
            rel="noopener noreferrer"
          >
            <Button 
              variant="outline"
              size="sm"
              className="h-9 px-3.5 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              <span>Public Pricing View</span>
            </Button>
          </a>

          <Button 
            onClick={openNewPlan}
            size="sm"
            className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Provision New Tier</span>
          </Button>
        </div>
      </div>

      {/* ─── 📊 SHADCN STUDIO COMPACT KPI STRIP ──────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xs hover:shadow-sm transition-all overflow-hidden">
          <div className="h-0.5 w-full bg-gradient-to-r from-blue-500 to-indigo-500" />
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Active Subscribers
              </span>
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Store className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900 tabular-nums tracking-tight">
                {totalActiveSubs}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">stores</span>
            </div>
            <p className="text-[10.5px] font-semibold text-amber-600 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              <span className="truncate">
                {totalExpiredSubs > 0 ? `${totalExpiredSubs} Expired / Due` : `${activeMerchantsCount} Provisioned`}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xs hover:shadow-sm transition-all overflow-hidden">
          <div className="h-0.5 w-full bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Platform Yield
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900 tabular-nums tracking-tight">
                ₹{totalMRR.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[10.5px] font-semibold text-emerald-600 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3" />
              <span>{totalActiveSubs === 0 ? 'Awaiting renewals' : 'Active billing run-rate'}</span>
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xs hover:shadow-sm transition-all overflow-hidden">
          <div className="h-0.5 w-full bg-gradient-to-r from-indigo-500 to-violet-500" />
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Billing Cadences
              </span>
              <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900 tracking-tight">4 Cycles</span>
            </div>
            <p className="text-[10.5px] font-medium text-slate-500">
              1mo • 3mo • 6mo • Annual
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xs hover:shadow-sm transition-all overflow-hidden">
          <div className="h-0.5 w-full bg-gradient-to-r from-purple-500 to-pink-500" />
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Commercial Tiers
              </span>
              <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                <Layers className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900 tabular-nums tracking-tight">
                {plans.length}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">deployed</span>
            </div>
            <p className="text-[10.5px] font-semibold text-emerald-600 flex items-center gap-1">
              <Check className="w-3 h-3 stroke-[3px]" />
              <span>Synced with storefront</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ─── 📦 SHADCN STUDIO LUXURY PLANS CATALOG ─────────────────── */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
              Configured Commercial Plans ({plans.length})
            </h2>
            <p className="text-xs text-slate-500">
              Compact multi-cadence catalog synced live to public checkout &amp; merchant workspace entitlements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={cycleFilter} onValueChange={setCycleFilter}>
              <TabsList className="h-9 bg-slate-100/90 border border-slate-200/80 p-1 rounded-xl">
                <TabsTrigger value="ALL" className="text-[11px] font-bold rounded-lg px-2.5 h-7">
                  All ({plans.length})
                </TabsTrigger>
                <TabsTrigger value="MONTHLY" className="text-[11px] font-bold rounded-lg px-2.5 h-7">
                  Monthly ({plans.filter(x => x.cycleId === 'MONTHLY').length})
                </TabsTrigger>
                <TabsTrigger value="3_MONTHS" className="text-[11px] font-bold rounded-lg px-2.5 h-7">
                  Quarterly ({plans.filter(x => x.cycleId === '3_MONTHS').length})
                </TabsTrigger>
                <TabsTrigger value="ANNUALLY" className="text-[11px] font-bold rounded-lg px-2.5 h-7">
                  Annual ({plans.filter(x => x.cycleId === 'ANNUALLY').length})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              onClick={syncCatalogToDb}
              size="sm"
              variant="outline"
              className="h-9 px-3 rounded-xl border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync All Plans</span>
            </Button>
            <Button 
              onClick={openNewPlan}
              size="sm"
              variant="outline"
              className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Plan</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          <AnimatePresence>
            {plans
              .filter((p) => cycleFilter === 'ALL' || p.cycleId === cycleFilter)
              .map((p, idx) => {
              const metrics = liveMetrics[p.id] || { subscribers: 0, mrr: 0, expiredCount: 0 }
              const isPop = p.popular
              const isWelcome = p.id === 'PLN-UNLIMITED'
              const cycleMeta = BILLING_CYCLES[p.cycleId] || BILLING_CYCLES['3_MONTHS']
              const effectiveMo = p.monthlyEquivalent || Math.round(p.price / Math.max(1, p.durationDays / 30))

              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.18, delay: idx * 0.03 }}
                  className="flex flex-col h-full"
                >
                  <Card
                    className={`rounded-2xl flex flex-col justify-between h-full transition-all relative overflow-hidden group ${
                      isWelcome
                        ? 'bg-gradient-to-b from-slate-950 via-[#0C1229] to-[#0A0F24] text-white border border-indigo-500/40 shadow-lg shadow-indigo-950/20'
                        : isPop
                        ? 'bg-white border-2 border-indigo-500/75 shadow-sm ring-2 ring-indigo-500/10'
                        : 'bg-white border border-slate-200/90 shadow-2xs hover:border-slate-300 hover:shadow-sm'
                    }`}
                  >
                    {/* Top Hairline Accent */}
                    <div
                      className={`h-1 w-full ${
                        isWelcome
                          ? 'bg-gradient-to-r from-amber-400 via-indigo-400 to-blue-500'
                          : isPop
                          ? 'bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600'
                          : 'bg-slate-200/80'
                      }`}
                    />

                    <CardContent className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3.5">
                      {/* Header */}
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3
                                className={`text-base font-black tracking-tight truncate ${
                                  isWelcome ? 'text-white' : 'text-slate-900'
                                }`}
                              >
                                {p.name}
                              </h3>
                              {isWelcome && (
                                <Badge className="bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[9px] font-extrabold px-1.5 py-0">
                                  1x Welcome
                                </Badge>
                              )}
                              {isPop && !isWelcome && (
                                <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-extrabold px-1.5 py-0">
                                  Popular
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={`font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                                  isWelcome
                                    ? 'bg-white/10 text-slate-300'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {p.id}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                  isWelcome
                                    ? 'bg-indigo-500/20 text-indigo-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {cycleMeta.label} • {p.durationDays}d
                              </span>
                              {p.isUnsynced && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                  Template
                                </span>
                              )}
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 border ${
                              isWelcome
                                ? 'bg-white/10 text-white border-white/15'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            {p.tableLimit >= 9999 ? '∞ Tables' : `${p.tableLimit} Tbls`}
                          </span>
                        </div>

                        <p
                          className={`text-[11.5px] line-clamp-1 leading-snug ${
                            isWelcome ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {p.desc}
                        </p>
                      </div>

                      {/* Combined Luxury Price + Live Telemetry Bento Strip */}
                      <div
                        className={`rounded-xl p-3 grid grid-cols-12 gap-2 items-center border ${
                          isWelcome
                            ? 'bg-white/[0.06] border-white/10'
                            : 'bg-slate-50/90 border-slate-200/70'
                        }`}
                      >
                        <div className="col-span-7">
                          <div className="flex items-baseline gap-1">
                            <span
                              className={`text-2xl font-black tabular-nums tracking-tight ${
                                isWelcome ? 'text-white' : 'text-slate-900'
                              }`}
                            >
                              ₹{p.price.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`text-[10.5px] font-semibold ${
                                isWelcome ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {p.unitText || cycleMeta.unitText}
                            </span>
                          </div>
                          <span
                            className={`inline-block mt-0.5 text-[10px] font-bold ${
                              isWelcome ? 'text-indigo-300' : 'text-indigo-600'
                            }`}
                          >
                            ₹{effectiveMo.toLocaleString('en-IN')}/mo effective
                          </span>
                        </div>

                        <div
                          className={`col-span-5 text-right pl-2 border-l ${
                            isWelcome ? 'border-white/10' : 'border-slate-200/80'
                          }`}
                        >
                          <p
                            className={`text-xs font-black tabular-nums ${
                              isWelcome ? 'text-emerald-300' : 'text-slate-900'
                            }`}
                          >
                            {metrics.subscribers} {metrics.subscribers === 1 ? 'Store' : 'Stores'}
                          </p>
                          <p
                            className={`text-[11px] font-extrabold tabular-nums ${
                              isWelcome ? 'text-indigo-200' : 'text-indigo-600'
                            }`}
                          >
                            ₹{metrics.mrr.toLocaleString('en-IN')} Yield
                          </p>
                          {metrics.expiredCount > 0 && (
                            <p className="text-[9.5px] font-bold text-amber-500">
                              {metrics.expiredCount} Due
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Compact Capabilities Preview (Max 4 lines so card fits cleanly) */}
                      <div className="space-y-1.5">
                        {(p.features || defaultPlans[0].features).slice(0, 4).map((f, fi) => (
                          <div
                            key={fi}
                            className={`flex items-center gap-2 text-[11.5px] ${
                              isWelcome ? 'text-slate-200' : 'text-slate-600'
                            }`}
                          >
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 stroke-[2.5px] ${
                                isWelcome ? 'text-emerald-400' : 'text-emerald-600'
                              }`}
                            />
                            <span className="font-medium truncate">{f}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>

                    <Separator className={isWelcome ? 'bg-white/10' : 'bg-slate-100'} />

                    {/* Compact Actions Footer */}
                    <div
                      className={`px-4 py-2.5 flex items-center justify-between gap-2 ${
                        isWelcome ? 'bg-white/[0.03]' : 'bg-slate-50/60'
                      }`}
                    >
                      <Button
                        onClick={() => openModifyPlan(p)}
                        variant={isWelcome ? 'secondary' : 'outline'}
                        size="sm"
                        className={`flex-1 h-8 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                          isWelcome
                            ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit Tier</span>
                      </Button>

                      <Button
                        onClick={() => handleDelete(p.id)}
                        variant="ghost"
                        size="sm"
                        className={`h-8 w-8 p-0 rounded-lg cursor-pointer ${
                          isWelcome
                            ? 'text-rose-300 hover:bg-rose-500/20 hover:text-rose-200'
                            : 'text-rose-600 hover:bg-rose-50'
                        }`}
                        title="Delete Plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>

          {/* Quick Add Plan Card Slot */}
          <button 
            onClick={openNewPlan}
            className="rounded-3xl border-2 border-dashed border-slate-200 bg-gradient-to-b from-white to-slate-50/40 hover:bg-white hover:border-indigo-400 hover:shadow-md transition-all p-8 flex flex-col items-center justify-center gap-3.5 text-center cursor-pointer min-h-[380px] group"
          >
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all flex items-center justify-center shadow-xs">
              <Plus className="w-7 h-7 stroke-[2.5px]" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Provision New Tier
              </p>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                Add Monthly (30d), Quarterly (90d), Semi-Annual (180d), or Annual (365d) plans to your commercial catalog.
              </p>
            </div>
            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 group-hover:bg-indigo-100 px-3 py-1 rounded-full transition-colors">
              + Launch Tier
            </span>
          </button>
        </div>
      </div>

      {/* ─── 🛡️ SHADCN STUDIO MULTI-CYCLE PROVISION / EDIT PLAN DIALOG ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-xl rounded-3xl p-6 sm:p-7 border-slate-200 bg-white font-sans space-y-5 max-h-[90vh] overflow-y-auto">
          <DialogHeader className="space-y-1.5">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-xl font-black text-slate-950 tracking-tight flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <span>{editMode ? 'Modify Plan Architecture' : 'Provision Subscription Tier'}</span>
              </DialogTitle>
              <Badge className={`text-[10px] font-bold border ${activeCycleMeta.badgeColor}`}>
                {activeCycleMeta.label}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Select billing duration, configure commercial pricing, table capacity, and checkout terms.
            </p>
          </DialogHeader>

          {/* Quick Presets Strip */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Quick Presets (1-Click Fill)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => applyPreset('MONTHLY')}
                className={`p-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  billingCycle === 'MONTHLY' 
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold shadow-2xs' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1 font-bold">
                  <span>⚡ Monthly</span>
                </div>
                <span className="text-[10px] text-slate-500 block">30d &bull; ₹799</span>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('3_MONTHS')}
                className={`p-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  billingCycle === '3_MONTHS' 
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold shadow-2xs' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1 font-bold">
                  <span>🚀 3 Months</span>
                </div>
                <span className="text-[10px] text-slate-500 block">90d &bull; ₹2,100</span>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('6_MONTHS')}
                className={`p-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  billingCycle === '6_MONTHS' 
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold shadow-2xs' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1 font-bold">
                  <span>💎 6 Months</span>
                </div>
                <span className="text-[10px] text-slate-500 block">180d &bull; ₹3,900</span>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('ANNUALLY')}
                className={`p-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  billingCycle === 'ANNUALLY' 
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold shadow-2xs' 
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1 font-bold">
                  <span>👑 Annual</span>
                </div>
                <span className="text-[10px] text-slate-500 block">365d &bull; ₹6,999</span>
              </button>
            </div>
          </div>

          <div className="space-y-4 pt-1">
            
            {/* 1. Billing Cycle Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center justify-between">
                <span>Billing Cycle & Duration</span>
                <span className="text-indigo-600 font-semibold lowercase">
                  license duration: {durationDays} days
                </span>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {[
                  { key: 'MONTHLY', label: 'Monthly', days: '30d' },
                  { key: '3_MONTHS', label: '3 Months', days: '90d' },
                  { key: '6_MONTHS', label: '6 Months', days: '180d' },
                  { key: 'ANNUALLY', label: 'Annual', days: '365d' },
                  { key: 'CUSTOM', label: 'Custom', days: 'Days' }
                ].map(c => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => handleCycleChange(c.key)}
                    className={`h-10 rounded-xl border font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer ${
                      billingCycle === c.key
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span>{c.label}</span>
                    <span className={`text-[9px] font-normal ${billingCycle === c.key ? 'text-indigo-100' : 'text-slate-400'}`}>
                      {c.days}
                    </span>
                  </button>
                ))}
              </div>

              {billingCycle === 'CUSTOM' && (
                <div className="pt-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Custom Duration in Days:</span>
                    <Input 
                      type="number"
                      value={durationDays}
                      onChange={e => setDurationDays(Math.max(1, parseInt(e.target.value) || 1))}
                      placeholder="e.g. 45 or 120"
                      className="h-8 w-28 text-xs font-mono font-bold rounded-lg border-slate-200"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. Plan Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">Plan Name</label>
              <Input 
                value={planName}
                onChange={e => setPlanName(e.target.value)}
                placeholder="e.g. All-in-One Unlimited, Growth Plan"
                className="h-10 text-xs rounded-xl border-slate-200 font-semibold"
              />
            </div>

            {/* 3. Dynamic Price & Quota Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Price for {activeCycleMeta.label} (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                  <Input 
                    type="number"
                    value={planPrice}
                    onChange={e => setPlanPrice(e.target.value)}
                    placeholder="2100"
                    className="h-10 pl-7 text-xs font-mono font-bold rounded-xl border-slate-200"
                  />
                </div>
                <span className="text-[10px] text-slate-500 font-medium block">
                  Effective: <span className="font-bold text-indigo-700">₹{effectiveMonthly}/mo</span> ({durationDays} days upfront)
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">Table Limit</label>
                <Input 
                  type="number"
                  value={planLimit}
                  onChange={e => setPlanLimit(e.target.value)}
                  placeholder="9999 for unlimited"
                  className="h-10 text-xs font-mono font-bold rounded-xl border-slate-200"
                />
                <span className="text-[10px] text-slate-400 block">9999 = unlimited tables</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">Menu Item Limit</label>
                <Input 
                  type="number"
                  value={menuItemLimit}
                  onChange={e => setMenuItemLimit(e.target.value)}
                  placeholder="9999 for unlimited"
                  className="h-10 text-xs font-mono font-bold rounded-xl border-slate-200"
                />
                <span className="text-[10px] text-slate-400 block">9999 = unlimited menu items</span>
              </div>
            </div>

            {/* 4. Marketing Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">Marketing Description</label>
              <Input 
                value={planDesc}
                onChange={e => setPlanDesc(e.target.value)}
                placeholder="Short tagline shown to merchants during checkout..."
                className="h-10 text-xs rounded-xl border-slate-200"
              />
            </div>

            {/* 5. Included Features (1 per line) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Included Features (One per line — shown on Website &amp; Admin)
              </label>
              <Textarea
                value={planFeaturesText}
                onChange={e => setPlanFeaturesText(e.target.value)}
                rows={4}
                placeholder={"Up to 10 Tables\nDigital QR Menu\nKitchen Display System (KDS)"}
                className="text-xs rounded-xl border-slate-200 leading-relaxed"
              />
            </div>

            {/* 6. Dashboard Module Entitlements */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Customer CRM</span>
                  <span className="text-[10px] text-slate-500">Unlock CRM tab in Dashboard</span>
                </div>
                <input
                  type="checkbox"
                  checked={crmUnlocked}
                  onChange={e => setCrmUnlocked(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">AI Analytics</span>
                  <span className="text-[10px] text-slate-500">Unlock Analytics tab in Dashboard</span>
                </div>
                <input
                  type="checkbox"
                  checked={advancedAnalytics}
                  onChange={e => setAdvancedAnalytics(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                />
              </label>
            </div>

            {/* 7. Highlight as Most Popular Toggle */}
            <div className="pt-1 flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-900 block flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  <span>Highlight as "Most Popular"</span>
                </span>
                <span className="text-[11px] text-slate-500">Shows ribbon badge on public pricing and lock overlay</span>
              </div>
              <input 
                type="checkbox"
                checked={isPopular}
                onChange={e => setIsPopular(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
              />
            </div>

          </div>

          <DialogFooter className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
            <Button 
              onClick={() => setDialogOpen(false)}
              variant="outline"
              size="sm"
              className="w-1/2 h-10 rounded-xl border-slate-200 text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-50"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSave}
              size="sm"
              className="w-1/2 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 cursor-pointer active:scale-95 transition-all"
            >
              {editMode ? 'Save Architecture' : `Launch ${activeCycleMeta.label} Tier`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}
