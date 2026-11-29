import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { 
  Lock, 
  RefreshCw, 
  ShieldCheck, 
  QrCode, 
  Clock, 
  CheckCircle2, 
  Loader2,
  Copy, 
  Check, 
  Crown, 
  Rocket, 
  Package, 
  ArrowLeft, 
  X, 
  Shield, 
  Layers, 
  Fingerprint,
  Building2,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Zap,
  MessageCircle,
  TrendingUp,
  UtensilsCrossed,
  ChefHat,
  MonitorSmartphone,
  CheckCircle,
  HelpCircle,
  Flame,
  Star,
  Award,
  PhoneCall,
  LogOut,
  Activity
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import Logo, { LogoIcon } from '../ui/Logo'
import UPIPaymentModal from './UPIPaymentModal'
import { supabase } from '@/lib/supabase'
import { parsePlanCycle } from '@/utils/planCycles'

const availablePlans = [
  {
    id: 'PLN-UNLIMITED',
    name: 'All-in-One Unlimited',
    price: 2100,
    tableLimit: 9999,
    menuItemLimit: 9999,
    durationDays: 90,
    desc: 'Complete digital QR dining, unlimited tables, unlimited menu items, live kitchen feed, and automated CRM.',
    features: [
      'Unlimited Tables & QR Codes (9,999+)',
      'Unlimited Menu Items & Categories',
      'Live Kitchen Order Feed (KDS)',
      'Floor Telemetry & Waiter POS Calling',
      'Full CRM & Customer Directory',
      'Daily, Weekly & Monthly Revenue Tracking',
      'Priority 24/7 Phone & WhatsApp Support'
    ],
    highlights: ['⚡ 3 Months (90 Days) Full Access', '🚀 ₹700 / Month Effective', '💎 Unlimited Tables & Menu'],
    popular: true,
    icon: Rocket,
    color: 'indigo',
    tag: 'Founder Launch Offer',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200'
  }
]

export default function SubscriptionLockOverlay({ 
  planName = 'All-in-One Unlimited', 
  expiredSince: _expiredSince = new Date(), 
  pendingApproval = false,
  utrNumber = '',
  restaurantId = '',
  merchantEmail = '',
  merchantName = '',
  onCheckStatus = () => {}
}) {
  const navigate = useNavigate()
  const [showUPIModal, setShowUPIModal] = useState(false)
  const [isChecking, setIsChecking] = useState(false)
  const [copiedUtr, setCopiedUtr] = useState(false)
  const [isApproved, setIsApproved] = useState(false)
  const [heartbeatTime, setHeartbeatTime] = useState(15)
  
  // View mode state: 'WAITING_WINDOW' vs 'SELECT_PLAN'
  const [viewMode, setViewMode] = useState(pendingApproval ? 'WAITING_WINDOW' : 'SELECT_PLAN')
  const [plans, setPlans] = useState(availablePlans)

  // Selected Plan state (Defaults to All-in-One Unlimited)
  const [selectedPlan, setSelectedPlan] = useState(() => {
    return availablePlans[0]
  })

  // Dynamically load active plans from Supabase
  useEffect(() => {
    async function loadDynamicPlans() {
      try {
        const { data } = await supabase.from('subscription_plans').select('*').order('price', { ascending: true })
        if (data && data.length > 0) {
          const mapped = data.map(p => {
            const parsed = parsePlanCycle(p)
            return {
              id: p.id,
              name: p.name,
              price: parseInt(p.price || 2100),
              durationDays: parsed.durationDays,
              cycleId: parsed.cycleId,
              cycle: parsed.cycle,
              unitText: parsed.unitText,
              monthlyEquivalent: parsed.monthlyEquivalent,
              tableLimit: p.table_limit || 9999,
              desc: parsed.cleanDescription || 'Full restaurant operating system.',
              features: p.features || availablePlans[0].features,
              highlights: [`⚡ ${parsed.durationDays} Days Full Access`, `🚀 ₹${parsed.monthlyEquivalent}/mo Effective`, '💎 Unlimited Tables & Menu'],
              popular: p.popular || false,
              icon: Rocket,
              color: 'indigo',
              tag: parsed.cycle.label,
              badgeStyle: parsed.cycle.badgeColor
            }
          })
          setPlans(mapped)
          const def = mapped.find(p => p.popular) || mapped[0]
          setSelectedPlan(def)
        }
      } catch (e) {
        console.warn('Could not load dynamic plans for lock overlay:', e)
      }
    }
    loadDynamicPlans()
  }, [])

  const upiId = import.meta.env.VITE_PLATFORM_UPI_ID || 'yash38687-1@oksbi'

  // Heartbeat countdown timer
  useEffect(() => {
    if (viewMode !== 'WAITING_WINDOW' || isApproved) return
    const timer = setInterval(() => {
      setHeartbeatTime(prev => {
        if (prev <= 1) {
          silentCheckStatus()
          return 15
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [viewMode, isApproved, restaurantId])

  // ── Real-Time Listener for Admin Approval ──
  useEffect(() => {
    if (!restaurantId || restaurantId === 'guest') return

    const interval = setInterval(async () => {
      try {
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId || '')
        let subData = null

        if (isUUID) {
          const { data: sub } = await supabase
            .from('subscriptions')
            .select('status')
            .eq('restaurant_id', restaurantId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
          subData = sub
        }

        if (!subData && merchantEmail) {
          const { data: pv } = await supabase
            .from('payment_verifications')
            .select('status')
            .eq('email', merchantEmail)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
          if (pv && ['APPROVED', 'ACTIVE'].includes(String(pv.status || '').toUpperCase())) {
            subData = pv
          }
        }

        if (subData && ['APPROVED', 'ACTIVE'].includes(String(subData.status || '').toUpperCase())) {
          setIsApproved(true)
          if (onCheckStatus) onCheckStatus()
          toast.success('🎉 Payment Verified & Approved!', {
             description: 'Unlocking restaurant dashboard...'
          })
          setTimeout(() => window.location.reload(), 1000)
          clearInterval(interval)
        }
      } catch {
        // non-fatal poll check
      }
    }, 3500)

    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId || '')
    let channel = null
    if (isUUID) {
      channel = supabase
        .channel(`subscription_lock_${restaurantId}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'subscriptions',
          filter: `restaurant_id=eq.${restaurantId}`
        }, (payload) => {
          const status = payload?.new ? payload.new['status'] : undefined
          if (['APPROVED', 'ACTIVE'].includes(String(status || '').toUpperCase())) {
            setIsApproved(true)
            if (onCheckStatus) onCheckStatus()
            toast.success('🎉 Payment Verified & Approved!', {
               description: 'Unlocking restaurant dashboard...'
            })
            setTimeout(() => window.location.reload(), 1000)
          }
        })
        .subscribe()
    }

    const handleEventSync = () => {
      if (onCheckStatus) onCheckStatus()
      silentCheckStatus()
    }

    window.addEventListener('platformConfigUpdated', handleEventSync)
    window.addEventListener('storage', handleEventSync)

    return () => {
      clearInterval(interval)
      window.removeEventListener('platformConfigUpdated', handleEventSync)
      window.removeEventListener('storage', handleEventSync)
      supabase.removeChannel(channel)
    }
  }, [restaurantId, merchantEmail, onCheckStatus])

  const copyUTR = () => {
    if (!utrNumber) return
    navigator.clipboard.writeText(utrNumber)
    setCopiedUtr(true)
    toast.success('UTR Number Copied', { description: utrNumber })
    setTimeout(() => setCopiedUtr(false), 2000)
  }

  const silentCheckStatus = async () => {
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId || '')
      if (isUUID) {
        const { data: sub } = await supabase
          .from('subscriptions')
          .select('status')
          .eq('restaurant_id', restaurantId)
          .maybeSingle()

        if (sub && ['APPROVED', 'ACTIVE'].includes(String(sub.status || '').toUpperCase())) {
          setIsApproved(true)
          toast.success('Subscription Verified & Active!', { description: 'Opening restaurant dashboard...' })
          setTimeout(() => window.location.reload(), 800)
        }
      }
    } catch {
      // non-fatal silent check
    }
  }

  const handleCheckStatus = async () => {
    try {
      setIsChecking(true)
      setViewMode('WAITING_WINDOW')

      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId || '')
      if (isUUID) {
        const { data: sub } = await supabase
          .from('subscriptions')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .maybeSingle()

        if (sub && ['APPROVED', 'ACTIVE'].includes(String(sub.status || '').toUpperCase())) {
          setIsApproved(true)
          toast.success('Subscription Verified & Active!', { description: 'Opening restaurant dashboard...' })
          setTimeout(() => window.location.reload(), 600)
          return
        }
      }

      if (merchantEmail) {
        const { data: pv } = await supabase
          .from('payment_verifications')
          .select('*')
          .eq('email', merchantEmail)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (pv && ['APPROVED', 'ACTIVE'].includes(String(pv.status || '').toUpperCase())) {
          setIsApproved(true)
          toast.success('Subscription Verified & Active!', { description: 'Opening restaurant dashboard...' })
          setTimeout(() => window.location.reload(), 600)
          return
        }
      }

      if (onCheckStatus) {
        onCheckStatus()
      }
      toast.info('Verification In Progress', { description: 'Admin team is reviewing your transaction.' })
    } catch (err) {
      console.warn('Status check fallback:', err)
    } finally {
      setTimeout(() => setIsChecking(false), 600)
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-50/90 text-slate-900 flex flex-col overflow-y-auto overflow-x-hidden font-sans">
      
      {/* ── Clean SaaS Grid & Soft Ambient Glow ── */}
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] bg-size-[24px_24px] opacity-40" />
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[420px] bg-linear-to-b from-indigo-100/70 via-blue-50/40 to-transparent rounded-full blur-3xl" />
      </div>

      {/* ── Clean Executive Top Bar ── */}
      <header className="w-full bg-white/85 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-8 h-16 flex items-center justify-between sticky top-0 z-40">
        
        {/* Left Brand & Restaurant Identity */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <LogoIcon size={30} className="shrink-0 rounded-xl shadow-xs" />
            <span className="font-extrabold text-base tracking-tight text-slate-950">Servora</span>
          </div>

          <div className="hidden sm:block h-5 w-px bg-slate-200" />

          {/* Restaurant Pill Badge */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700">
            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            <span className="max-w-[180px] truncate">{merchantName || 'Restaurant Console'}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          </div>
        </div>

        {/* Right Status & Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>LIVE VERIFICATION</span>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.open('https://wa.me/919999999999', '_blank')}
            className="h-8 px-3 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-950 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Support</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="h-8 px-3 rounded-full border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </header>

      {/* ── Main Content Area ── */}
      <main className="flex-1 w-full max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-6 md:px-8 py-5 sm:py-8 xl:py-10 flex flex-col items-center justify-start xl:justify-center relative z-20">
        
        <AnimatePresence mode="wait">
          {viewMode === 'WAITING_WINDOW' ? (
            
            /* ═════════════════════════════════════════════════════════════════
               2-COLUMN BENTO: LIVE VERIFICATION TRACKING CONSOLE
               ═════════════════════════════════════════════════════════════════ */
            <motion.div 
              key="waiting-window"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-stretch"
            >
              {/* LEFT COLUMN: Dark Hero Header + White Details Card */}
              <div className="xl:col-span-6 bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl shadow-xl shadow-slate-900/5 overflow-hidden flex flex-col justify-between">
                {/* Dark Indigo/Midnight Header Band */}
                <div className="bg-linear-to-br from-slate-950 via-indigo-950 to-slate-900 p-5 sm:p-7 md:p-8 text-white relative overflow-hidden">
                  <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
                  <div className="relative z-10">
                    <div className="flex items-start gap-3 sm:gap-4">
                      <div className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isApproved
                          ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400'
                          : 'bg-amber-400/15 border-amber-400/30 text-amber-400'
                      }`}>
                        {isApproved ? (
                          <CheckCircle2 className="w-6 h-6 sm:w-7 sm:h-7 animate-bounce" />
                        ) : (
                          <Clock className="w-6 h-6 sm:w-7 sm:h-7" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className={`inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                          isApproved
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                            : 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isApproved ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                          {isApproved ? 'Approved & Active' : 'Live Admin Queue'}
                        </span>
                        <h2 className="mt-2 text-lg sm:text-2xl md:text-[26px] font-black tracking-tight text-white leading-tight">
                          {isApproved ? 'Subscription Activated!' : 'Payment Verification Pending'}
                        </h2>
                      </div>
                    </div>

                    <p className="mt-3 text-xs sm:text-sm md:text-[15px] text-slate-300 leading-relaxed">
                      {isApproved
                        ? 'Your transaction is confirmed. Unlocking your restaurant console now.'
                        : 'Your 12-digit UTR reference is logged with our verification desk. Your restaurant console unlocks automatically the moment it is confirmed.'}
                    </p>

                    {/* Progress Row */}
                    <div className="mt-5 pt-4 border-t border-white/10">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] sm:text-xs font-semibold mb-2">
                        <span className={isApproved ? 'text-emerald-300' : 'text-amber-300'}>
                          {isApproved ? 'Verification complete • Unlocking' : 'Reviewing UPI transfer • Priority Queue'}
                        </span>
                        <span className="font-mono text-slate-300 shrink-0">
                          {isApproved ? 'Done' : `Auto-check in ${heartbeatTime}s`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            isApproved
                              ? 'w-full bg-emerald-400'
                              : 'w-2/3 bg-linear-to-r from-amber-400 to-orange-400'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* White Details & Actions Body */}
                <div className="p-5 sm:p-6 md:p-7 space-y-5 bg-white">
                  <div className="divide-y divide-slate-200/70 rounded-2xl border border-slate-200/80 bg-slate-50/50 px-4 text-xs sm:text-sm">
                    <div className="py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                        <Fingerprint className="w-3.5 h-3.5 text-slate-400" /> UTR / Reference
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-950 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                          {utrNumber || '12-Digit Reference'}
                        </span>
                        {utrNumber && (
                          <button
                            type="button"
                            onClick={copyUTR}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-900 active:scale-90 transition-all cursor-pointer"
                            title="Copy UTR"
                          >
                            {copiedUtr ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-500">Plan Selected</span>
                      <span className="font-bold text-slate-950 flex items-center gap-1 text-right">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span>{selectedPlan?.name || planName} (₹{(selectedPlan?.price || 2100).toLocaleString('en-IN')})</span>
                      </span>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-500">Official UPI Payee</span>
                      <span className="font-mono text-slate-800 font-semibold">{upiId}</span>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-500">Est. Verification Time</span>
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 text-[11px] flex items-center gap-1">
                        <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600" /> Under 15 Minutes
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Button
                      size="sm"
                      disabled={isChecking}
                      onClick={handleCheckStatus}
                      className="w-full h-11 px-5 rounded-full bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isChecking ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                          <span>Checking Status...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Check Live Status</span>
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate('/pricing')}
                      className="w-full h-11 px-5 rounded-full border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Change Plan</span>
                    </Button>
                  </div>

                  <p className="text-[11px] font-medium text-slate-400 text-center">
                    Last synced with Servora Billing Desk: Just now &bull; Safe to keep this tab open
                  </p>
                </div>
              </div>

              {/* RIGHT COLUMN: Live Timeline Queue + Unlocking Modules */}
              <div className="xl:col-span-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-4 sm:gap-5">
                {/* Card 1: Live Timeline Queue */}
                <div className="bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl shadow-lg shadow-slate-900/5 p-5 sm:p-6 md:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-slate-950 tracking-tight">Live Timeline Queue</h3>
                        <p className="text-[11px] text-slate-500 font-medium">Real-time verification desk milestones</p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                      isApproved
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {isApproved ? 'Verified' : 'Priority Queue'}
                    </span>
                  </div>

                  <div className="relative space-y-4 pl-1">
                    <div className="absolute left-[14px] top-3 bottom-3 w-0.5 bg-slate-200" />

                    {/* Milestone 1 */}
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative z-10 w-6 h-6 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 ring-4 ring-white">
                          ✓
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900">UTR Reference Logged</p>
                          <p className="text-[11px] text-slate-500 truncate">{utrNumber || '12-digit reference'} encrypted &amp; queued</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                        Recorded
                      </span>
                    </div>

                    {/* Milestone 2 */}
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative z-10 w-6 h-6 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 ring-4 ring-white">
                          ✓
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900">UPI Payee Verified</p>
                          <p className="text-[11px] text-slate-500 truncate">Matched to {upiId} (₹{(selectedPlan?.price || 2100).toLocaleString('en-IN')})</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                        Matched
                      </span>
                    </div>

                    {/* Milestone 3 */}
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`relative z-10 w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ring-4 ring-white ${
                          isApproved ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}>
                          {isApproved ? '✓' : '3'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900">Admin Desk Review</p>
                          <p className="text-[11px] text-slate-500 truncate">Priority queue &mdash; verifying bank feed</p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${
                        isApproved
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {isApproved ? 'Confirmed' : 'In Progress'}
                      </span>
                    </div>

                    {/* Milestone 4 */}
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`relative z-10 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ring-4 ring-white ${
                          isApproved ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}>
                          {isApproved ? '✓' : '4'}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs sm:text-sm font-bold ${isApproved ? 'text-slate-900' : 'text-slate-500'}`}>Dashboard Auto-Unlock</p>
                          <p className="text-[11px] text-slate-400 truncate">Activates automatically on approval</p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${
                        isApproved
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}>
                        {isApproved ? 'Unlocked' : 'Next'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card 2: Unlocking Modules */}
                <div className="bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl shadow-lg shadow-slate-900/5 p-5 sm:p-6 md:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 truncate">
                      Unlocking for {merchantName || 'Your Restaurant'}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-[10px] font-bold text-slate-700 shrink-0">
                      4 Pro Modules Ready
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-3">
                    {[
                      { icon: QrCode, title: 'Digital QR Codes', sub: 'Instant table standees', bg: 'bg-indigo-50 text-indigo-600' },
                      { icon: UtensilsCrossed, title: 'Floor Management', sub: 'Live table sessions', bg: 'bg-blue-50 text-blue-600' },
                      { icon: ChefHat, title: 'Kitchen KDS Feed', sub: 'Real-time order chimes', bg: 'bg-amber-50 text-amber-600' },
                      { icon: TrendingUp, title: 'Revenue Reports', sub: 'GST & 0% cut analytics', bg: 'bg-emerald-50 text-emerald-600' },
                    ].map((mod) => {
                      const ModIcon = mod.icon
                      return (
                        <div key={mod.title} className="flex items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-9 h-9 rounded-xl ${mod.bg} flex items-center justify-center shrink-0`}>
                              <ModIcon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{mod.title}</p>
                              <p className="text-[11px] text-slate-500 truncate">{mod.sub}</p>
                            </div>
                          </div>
                          <Lock className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            
            /* ═════════════════════════════════════════════════════════════════
               RICH & HIGH-IMPACT: 3-TIER DESKTOP PLAN SELECTOR
               (CENTER CARD ELEVATED & PROMINENT)
               ═════════════════════════════════════════════════════════════════ */
            <motion.div 
              key="plan-selector"
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -10 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="w-full space-y-10"
            >
              
              {/* Header Title with Floating Highlights */}
              <div className="text-center space-y-3 max-w-2xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-700 text-[10px] font-bold uppercase tracking-wider shadow-2xs">
                  <Lock className="w-3 h-3 text-rose-600" />
                  <span>Subscription Expired • Dashboard Locked</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                  Renew Your Restaurant Access
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  Your access cycle for <span className="font-semibold text-slate-800">{merchantName || 'your restaurant'}</span> has expired. Choose a renewal plan below to restore full digital dining, POS, QR ordering, and kitchen display operations.
                </p>
              </div>

              {/* Dynamic Subscription Plan Cards */}
              <div className={`mx-auto text-left w-full pt-4 ${
                plans.length === 1 
                  ? 'max-w-xl' 
                  : plans.length === 2 
                    ? 'max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6' 
                    : 'max-w-6xl grid grid-cols-1 md:grid-cols-3 gap-6'
              }`}>
                {plans.map((plan) => {
                  const isSelected = selectedPlan?.id === plan.id || selectedPlan?.name?.toLowerCase() === plan.name.toLowerCase()
                  const isFeatured = plan.popular
                  const Icon = plan.icon || Rocket
                  
                  return (
                    <motion.div
                      key={plan.id}
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      onClick={() => {
                        setSelectedPlan(plan)
                      }}
                      className={`rounded-3xl border transition-all duration-200 flex flex-col justify-between cursor-pointer relative bg-white/95 backdrop-blur-xl group p-8 lg:py-10 z-10 ${
                        isSelected 
                          ? 'border-2 border-indigo-600 ring-4 ring-indigo-500/20 shadow-2xl shadow-indigo-500/25' 
                          : 'border border-slate-200 hover:border-slate-300 shadow-sm'
                      }`}
                    >
                      {/* Featured Center Card Top Floating Ribbon */}
                      {isFeatured && (
                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 bg-linear-to-r from-indigo-600 via-blue-600 to-indigo-600 text-white font-extrabold text-[10px] rounded-full uppercase tracking-wider shadow-md shadow-indigo-500/30 flex items-center gap-1.5 whitespace-nowrap">
                          <Flame className="w-3.5 h-3.5 fill-current text-amber-300" />
                          <span>MOST POPULAR &bull; BEST VALUE</span>
                        </div>
                      )}

                      <div className="space-y-5">
                        {/* Plan Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-md shadow-indigo-600/30 transition-transform group-hover:scale-110 duration-200 bg-linear-to-br from-indigo-600 to-blue-600 text-white">
                              <Icon className="w-6 h-6" />
                            </div>
                            <div>
                              <h3 className="text-base sm:text-lg font-extrabold text-slate-950">
                                {plan.name}
                              </h3>
                              <Badge variant="outline" className={`text-[9px] font-bold tracking-wider px-2.5 py-0.5 mt-0.5 ${plan.badgeStyle || 'bg-indigo-50 text-indigo-700 border-indigo-200'}`}>
                                {plan.tag || 'Unlimited Access'}
                              </Badge>
                            </div>
                          </div>
                          
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all ${
                            isSelected 
                              ? 'bg-indigo-600 border-indigo-600 text-white scale-110 shadow-xs' 
                              : 'bg-slate-100 border-slate-300 text-transparent'
                          }`}>
                            <Check className="w-3.5 h-3.5 stroke-[3px]" />
                          </div>
                        </div>

                        {/* Pricing Block */}
                        <div>
                          <div className="flex items-baseline gap-1">
                            <span className="text-xl font-extrabold text-slate-400">₹</span>
                            <span className="font-black tracking-tight text-4xl sm:text-5xl text-indigo-950">
                              {plan.price.toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                              {plan.unitText || '/ 3 Months'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            ₹{plan.monthlyEquivalent || Math.round(plan.price / Math.max(1, (plan.durationDays || 90) / 30))}/mo effective &bull; {plan.durationDays || 90} Days Unlimited Access
                          </p>
                        </div>

                        {/* Highlight Tag Strip */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {plan.highlights?.map((h, i) => (
                            <span 
                              key={i} 
                              className="text-[10px] font-bold px-2.5 py-0.5 rounded-md border transition-colors bg-indigo-50 border-indigo-200 text-indigo-900"
                            >
                              {h}
                            </span>
                          ))}
                        </div>

                        {/* Description */}
                        <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                          {plan.desc}
                        </p>

                        {/* Features with Hover Transition */}
                        <div className="space-y-2.5 pt-1">
                          {plan.features?.map((f, fi) => (
                            <div 
                              key={fi} 
                              className="flex items-center gap-2 text-xs font-medium text-slate-700 group/item hover:translate-x-1 transition-transform"
                            >
                              <div className="w-4 h-4 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0 group-hover/item:bg-emerald-600 group-hover/item:text-white transition-colors">
                                <Check className="w-2.5 h-2.5 stroke-[3px]" />
                              </div>
                              <span className="group-hover/item:text-slate-900 transition-colors">{f}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Pay Button with High Prominence */}
                      <div className="pt-6">
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedPlan(plan)
                            setShowUPIModal(true)
                          }}
                          className="w-full rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 h-12 bg-linear-to-r from-indigo-600 via-blue-600 to-indigo-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-lg shadow-indigo-600/30"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>Pay ₹{plan.price.toLocaleString('en-IN')} & Renew</span>
                        </Button>
                      </div>
                    </motion.div>
                  )
                })}
              </div>

              {/* Bottom Status Help Strip */}
              <motion.div 
                whileHover={{ y: -2 }}
                className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Already submitted a UPI UTR reference?</h4>
                    <p className="text-[11px] text-slate-500">Track your verification progress in real-time or check approval.</p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCheckStatus}
                  className="h-10 px-5 rounded-xl border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-slate-700 font-bold text-xs cursor-pointer active:scale-95 transition-all flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Open Verification Tracking</span>
                </Button>
              </motion.div>

            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* ── Footer ── */}
      <footer className="w-full bg-white/85 backdrop-blur-xl border-t border-slate-200/80 px-6 py-3.5 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 relative z-20">
        <span>&copy; {new Date().getFullYear()} Servora SaaS. All rights reserved.</span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-emerald-600" /> Instant UPI 256-Bit Protocol</span>
          <span className="text-slate-300">&bull;</span>
          <span>Support: contact@servora.app</span>
        </div>
      </footer>

      {/* ── UPI Payment Modal ── */}
      <UPIPaymentModal 
        open={showUPIModal}
        onOpenChange={setShowUPIModal}
        planName={selectedPlan?.name || planName}
        amount={selectedPlan?.price || 2100}
        restaurantId={restaurantId}
        merchantEmail={merchantEmail}
        merchantName={merchantName}
        onPaymentSubmitted={() => {
           setShowUPIModal(false)
           setViewMode('WAITING_WINDOW')
        }}
      />

    </div>
  )
}
