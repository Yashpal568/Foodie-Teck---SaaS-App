import { useState, useEffect } from 'react'
import { 
  QrCode, 
  Download, 
  Plus, 
  Minus,
  Table, 
  Smartphone, 
  Scan, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Menu, 
  Cloud, 
  Sparkles,
  ShieldCheck,
  Copy,
  ExternalLink,
  Search,
  Layers,
  Settings2,
  Check,
  Zap,
  Trash2,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import Sidebar from '../layout/Sidebar'
import Logo from '@/components/ui/Logo'
import NotificationDropdown from '@/components/ui/NotificationDropdown'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { getCachedRestaurantId, getMyRestaurant, configureRestaurantTables, getTableSessions, supabase, ensureValidRestaurantUUID } from '@/lib/api'
import { generateRestaurantSignature, generateTableSignature, getPublicMenuOrigin } from '@/utils/tableSecurity'
import UpgradePlanModal from './UpgradePlanModal'
import QRTemplateStudioModal from './QRTemplateStudioModal'
import { getPlanDetails } from '@/utils/planLimits'

// Cryptographic Universal Restaurant QR generator (Single Master QR for entire venue)
const generateMasterQRCode = async (restaurantId) => {
  const sig = generateRestaurantSignature(restaurantId)
  const origin = getPublicMenuOrigin()
  const url = `${origin}/menu?restaurant=${restaurantId}&sig=${sig}`

  let qrDataUrl = ''
  try {
    qrDataUrl = await QRCode.toDataURL(url, {
      width: 400,
      margin: 1,
      color: { dark: '#000000', light: '#FFFFFF' },
      errorCorrectionLevel: 'H'
    })
  } catch (err) {
    qrDataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(url)}&format=png&margin=1`
  }

  return {
    url,
    signature: sig,
    qrImageUrl: qrDataUrl,
    qrDataUrl,
    tableNumber: null,
    isUniversal: true,
    restaurantId,
    generatedAt: new Date().toISOString()
  }
}

// Cryptographic table QR generator (Optional per-table locked mode)
const generateQRCode = async (restaurantId, tableNumber) => {
  const sig = generateTableSignature(restaurantId, tableNumber)
  const origin = getPublicMenuOrigin()
  const url = `${origin}/menu?restaurant=${restaurantId}&table=${tableNumber}&sig=${sig}`
  
  let qrDataUrl = ''
  try {
    qrDataUrl = await QRCode.toDataURL(url, {
      width: 320,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      errorCorrectionLevel: 'M'
    })
  } catch (err) {
    qrDataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}&format=png&margin=1`
  }

  return {
    url,
    signature: sig,
    qrImageUrl: qrDataUrl,
    qrDataUrl: qrDataUrl,
    tableNumber: Number(tableNumber),
    restaurantId,
    generatedAt: new Date().toISOString()
  }
}

// Load QR codes + configured floor table count dynamically from Supabase / Demo store
const loadQRCodesFromStorage = async (restaurantId, limit = 10) => {
  try {
    if (!restaurantId) return []
    const isDemo = restaurantId === 'demo-merchant' || restaurantId === 'demo'
    const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)
    const validId = isDemo ? 'demo-merchant' : (isUUID(restaurantId) ? restaurantId : (await ensureValidRestaurantUUID(restaurantId) || restaurantId))

    let countToGenerate = 0

    // Prefer live table_sessions as source of truth so QR Fleet & Floor POS stay 1:1 synced
    const sessions = await getTableSessions(validId)
    if (Array.isArray(sessions) && sessions.length > 0) {
      countToGenerate = sessions.length
    } else if (!isDemo && isUUID(validId)) {
      try {
        const { data } = await supabase.from('qr_codes').select('table_number').eq('restaurant_id', validId).order('table_number', { ascending: true })
        if (data && data.length > 0) {
          countToGenerate = data.length
        }
      } catch {
        // fallback below
      }
    }

    if (countToGenerate <= 0) {
      return []
    }

    const effectiveCap = limit > 0 ? limit : countToGenerate
    const targetCount = Math.min(countToGenerate, effectiveCap)
    const codes = []
    for (let i = 1; i <= targetCount; i++) {
      codes.push(await generateQRCode(validId, i))
    }
    return codes
  } catch (error) {
    console.error('Error loading QR codes:', error)
  }
  return []
}

export default function QRCodeManagement({ activeItem, setActiveItem, navigate, plan, liveDbPlan = null, restaurantId: propRestaurantId }) {
  const planDetails = getPlanDetails(plan?.name, liveDbPlan)
  const tableLimit = planDetails.tableLimit
  const initialRid = propRestaurantId || (typeof window !== 'undefined' && window.location.pathname.includes('/console/') ? decodeURIComponent(window.location.pathname.split('/console/')[1] || '').split('/')[0] : null) || 'demo-merchant'
  const [restaurantId, setRestaurantId] = useState(initialRid)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [restaurantProfile, setRestaurantProfile] = useState({})
  const [isStudioOpen, setIsStudioOpen] = useState(false)
  const [selectedStudioQR, setSelectedStudioQR] = useState(null)
  
  const effectiveLimit = tableLimit || 10
  const [tableCount, setTableCount] = useState(10)
  const [masterQR, setMasterQR] = useState(null)
  const [qrCodes, setQrCodes] = useState([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')
  const [copiedTableId, setCopiedTableId] = useState(null)
  const [copiedMaster, setCopiedMaster] = useState(false)
  const [showConfigDrawer, setShowConfigDrawer] = useState(false)
  const [showLegacyPerTable, setShowLegacyPerTable] = useState(false)

  // Fetch valid UUID & restaurant profile (strictly tenant-isolated, never cross-tenant cache)
  useEffect(() => {
    let active = true
    const repairSession = async () => {
      const target = propRestaurantId || restaurantId
      if (!target) return

      const isDemo = target === 'demo-merchant' || target === 'demo' || target === 'guest'
      if (isDemo) {
        if (active) {
          setRestaurantId('demo-merchant')
          setRestaurantProfile({
            id: 'demo-merchant',
            name: 'Servora Demo Kitchen',
            business_name: 'Servora Demo Kitchen',
            logo_url: '',
            status: 'Active'
          })
        }
        return
      }

      const uuid = await ensureValidRestaurantUUID(target)
      if (active && uuid) setRestaurantId(uuid)

      try {
        const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)
        let res = null
        let q = null
        if (uuid && isUUID(uuid)) {
          q = supabase.from('restaurants').select('*').eq('id', uuid).maybeSingle()
        } else if (isUUID(target)) {
          q = supabase.from('restaurants').select('*').eq('id', target).maybeSingle()
        } else if (String(target).includes('@')) {
          q = supabase.from('restaurants').select('*').eq('email', String(target).toLowerCase()).maybeSingle()
        }
        if (q) {
          const { data } = await q
          if (data) res = data
        }
        if (active) {
          setRestaurantProfile(res || { id: uuid || target, business_name: 'Restaurant', logo_url: '' })
        }
      } catch (e) {
        console.warn('Could not fetch restaurant profile for QR templates:', e)
      }
    }
    repairSession()
    return () => { active = false }
  }, [propRestaurantId])

  // Load Master QR + table configurations dynamically & sync on TableSessions changes
  useEffect(() => {
    let isMounted = true
    const loadData = async () => {
      if (!restaurantId) return
      const isDemo = restaurantId === 'demo-merchant' || restaurantId === 'demo'
      const validId = isDemo
        ? 'demo-merchant'
        : (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId)
          ? restaurantId
          : (await ensureValidRestaurantUUID(restaurantId) || restaurantId))

      const [master, savedQRCodes] = await Promise.all([
        generateMasterQRCode(validId),
        loadQRCodesFromStorage(validId, effectiveLimit)
      ])
      if (isMounted) {
        setMasterQR(master)
        if (savedQRCodes && savedQRCodes.length > 0) {
          setQrCodes(savedQRCodes)
          setTableCount(Math.min(savedQRCodes.length, effectiveLimit))
        } else {
          setQrCodes([])
          setTableCount(Math.min(8, effectiveLimit))
        }
      }
    }
    loadData()
    window.addEventListener('tableSessionsUpdated', loadData)
    return () => {
      isMounted = false
      window.removeEventListener('tableSessionsUpdated', loadData)
    }
  }, [restaurantId, effectiveLimit])

  // Sync Tables & Universal Master QR into table_sessions + qr_codes
  const generateAllQRCodes = async () => {
    if (tableCount > effectiveLimit) {
      setShowUpgradeModal(true)
      return
    }
    setIsGenerating(true)
    try {
      const isDemo = restaurantId === 'demo-merchant' || restaurantId === 'demo' || propRestaurantId === 'demo-merchant' || propRestaurantId === 'demo'
      const activeRid = isDemo
        ? 'demo-merchant'
        : (restaurantId || (await ensureValidRestaurantUUID(propRestaurantId)))

      if (!activeRid) {
        throw new Error('Could not resolve restaurant identifier.')
      }

      const targetCount = Math.min(tableCount, effectiveLimit)
      await configureRestaurantTables(activeRid, targetCount)

      const master = await generateMasterQRCode(activeRid)
      setMasterQR(master)

      const codes = []
      for (let i = 1; i <= targetCount; i++) {
        const qrCode = await generateQRCode(activeRid, i)
        codes.push(qrCode)
      }
      setQrCodes(codes)
      setShowConfigDrawer(false)

      toast.success(`Synced ${targetCount} Floor Tables`, {
        description: 'Universal QR & Table Sessions are now connected and live.'
      })
    } catch (error) {
      console.error('Error syncing floor tables:', error)
      toast.error('Failed to sync tables', {
        description: error?.message || 'Unable to save tables to database.'
      })
    } finally {
      setIsGenerating(false)
    }
  }

  // Copy Master Menu URL
  const handleCopyMasterUrl = () => {
    if (!masterQR?.url) return
    navigator.clipboard.writeText(masterQR.url)
    setCopiedMaster(true)
    setTimeout(() => setCopiedMaster(false), 2000)
  }

  // Download Master QR PNG
  const downloadMasterQRCode = () => {
    if (!masterQR) return
    try {
      const a = document.createElement('a')
      a.href = masterQR.qrDataUrl || masterQR.qrImageUrl
      const slug = (restaurantProfile?.name || restaurantProfile?.business_name || 'restaurant').toLowerCase().replace(/\s+/g, '-')
      a.download = `${slug}-master-menu-qr.png`
      document.body.appendChild(a)
      a.click()
      setTimeout(() => {
        document.body.removeChild(a)
      }, 100)
    } catch (error) {
      console.error('Error downloading Master QR:', error)
    }
  }

  // Copy Menu URL to clipboard
  const handleCopyUrl = (qr) => {
    navigator.clipboard.writeText(qr.url)
    setCopiedTableId(qr.tableNumber)
    setTimeout(() => setCopiedTableId(null), 2000)
  }

  // Download raw QR image
  const downloadQRCode = async (qrCode) => {
    try {
      const a = document.createElement('a')
      a.href = qrCode.qrDataUrl || qrCode.qrImageUrl
      a.download = `table-${qrCode.tableNumber}-qr.png`
      document.body.appendChild(a)
      a.click()
      setTimeout(() => {
        document.body.removeChild(a)
      }, 100)
    } catch (error) {
      console.error('Error downloading QR code:', error)
    }
  }

  // Filtered QR codes
  const filteredQRs = qrCodes.filter(qr => 
    !searchFilter || qr.tableNumber.toString().includes(searchFilter)
  )

  const isAtLimit = qrCodes.length >= effectiveLimit

  return (
    <div className="min-h-screen bg-slate-50/60 pb-28">
      {/* 🌟 Executive QR Header Card 🌟 */}
      <div className="bg-transparent">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 md:pt-5 pb-1">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_6px_24px_-10px_rgba(15,23,42,0.08)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-gradient-to-br from-indigo-100/60 via-blue-50/40 to-transparent blur-2xl"
            />
            <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              {/* Left Title & Status Beacon */}
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/20 flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Signatures
                    </span>
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-[0.18em]">
                      Universal QR Hub
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight leading-tight">
                    QR Fleet Command
                  </h1>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Single tamper-proof Universal QR for your entire restaurant &amp; floor table management.
                  </p>
                </div>
              </div>

              {/* Right Action Hub */}
              <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                {/* Plan Fleet Counter Pill */}
                <div className="h-9 px-3.5 rounded-xl text-xs font-bold border border-indigo-200/80 bg-indigo-50/70 text-indigo-700 flex items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                  <span>
                    {qrCodes.length} / {effectiveLimit >= 9999 ? '∞' : effectiveLimit} Tables
                  </span>
                </div>

                {/* Add / Change Tables Toggle */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowConfigDrawer(!showConfigDrawer)}
                  className="rounded-xl h-9 px-3.5 bg-white border-slate-200/90 text-slate-700 font-semibold shadow-xs hover:bg-slate-50 hover:border-slate-300 cursor-pointer flex items-center gap-1.5 transition-all shrink-0"
                >
                  {showConfigDrawer ? (
                    <>
                      <X className="w-3.5 h-3.5 text-slate-500" />
                      <span>Close</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 text-slate-500" />
                      <span>Configure Tables</span>
                    </>
                  )}
                </Button>

                {/* 🌟 HERO ACTION: Print Standee Studio */}
                <Button
                  size="sm"
                  onClick={() => { setSelectedStudioQR(masterQR || null); setIsStudioOpen(true); }}
                  disabled={!masterQR && qrCodes.length === 0}
                  className="bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl h-9 px-4 font-bold shadow-sm shadow-indigo-500/20 cursor-pointer flex items-center gap-1.5 transition-all shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Standee Studio</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 sm:space-y-6">

        {/* 🌟 3 Compact Professional Stat Cards 🌟 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          
          {/* Card 1: Active Fleet & Capacity Progress */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:shadow-xs transition-all duration-150 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <Table className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Dining Fleet</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-black text-slate-900 leading-tight">{qrCodes.length}</span>
                    <span className="text-[10px] font-bold text-slate-400">
                      / {effectiveLimit >= 9999 ? '∞' : `${effectiveLimit} max`}
                    </span>
                  </div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active
              </span>
            </div>

            {/* Slim Capacity Progress Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[9px] font-bold text-slate-400">
                <span>Capacity Utilized</span>
                <span className="text-indigo-600 font-black">
                  {effectiveLimit >= 9999 ? 'Unlimited' : `${Math.round((qrCodes.length / effectiveLimit) * 100)}%`}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div 
                  className="h-full rounded-full bg-linear-to-r from-indigo-500 to-purple-600 transition-all duration-300"
                  style={{ width: `${Math.min(100, (qrCodes.length / effectiveLimit) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card 2: Security & Signature Verification */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:shadow-xs transition-all duration-150 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Security</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-black text-slate-900 leading-tight">SHA-256</span>
                  </div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                Signed
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-500 pt-0.5">
              <span className="px-1.5 py-0.5 bg-slate-50 border border-slate-200/60 rounded-md">✓ Anti-Spoof</span>
              <span className="px-1.5 py-0.5 bg-slate-50 border border-slate-200/60 rounded-md">✓ Signed Restaurant ID</span>
              <span className="text-slate-400 ml-auto font-medium">Tamper-proof</span>
            </div>
          </div>

          {/* Card 3: 300 DPI Standee Studio */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:shadow-xs transition-all duration-150 flex flex-col justify-between space-y-2.5 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Standee Studio</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-black text-slate-900 leading-tight">8 Themes</span>
                    <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200/60">
                      300 DPI
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setSelectedStudioQR(masterQR || null); setIsStudioOpen(true); }}
                className="text-[9px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full transition-all cursor-pointer flex items-center gap-1"
              >
                <span>Studio</span>
                <span>→</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center -space-x-1">
                {['#f59e0b', '#10b981', '#f43f5e', '#0ea5e9', '#a855f7', '#0f172a'].map((color, i) => (
                  <div 
                    key={i} 
                    className="w-3.5 h-3.5 rounded-full border border-white shadow-2xs" 
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <span className="text-[9px] font-bold text-slate-400">Acrylic Tents & Blocks</span>
            </div>
          </div>
        </div>

        {/* 🌟 MASTER UNIVERSAL RESTAURANT QR HERO CARD 🌟 */}
        {masterQR && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border-2 border-indigo-500/20 shadow-md overflow-hidden">
            <div className="bg-linear-to-r from-slate-900 via-indigo-950 to-slate-900 px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Badge className="bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider px-2.5 py-0.5">
                  Universal Menu QR
                </Badge>
                <span className="text-xs font-bold text-slate-200">
                  1 QR Code for All Dining Tables
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                Signed & Tamper-Proof URL
              </span>
            </div>

            <div className="p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Left: Master QR Image */}
              <div className="md:col-span-4 flex flex-col items-center justify-center">
                <div className="p-4 sm:p-5 bg-slate-50 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-inner flex items-center justify-center">
                  <img
                    src={masterQR.qrImageUrl}
                    alt="Universal Restaurant Menu QR"
                    className="w-44 h-44 sm:w-52 sm:h-52 object-contain"
                  />
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-400 mt-2">
                  SIG: {masterQR.signature}
                </span>
              </div>

              {/* Right: Controls & Explanation */}
              <div className="md:col-span-8 space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                    Single Restaurant QR Code
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    Print & place this single QR code on any table, standee, or counter. Customers scan it to browse your live menu, enter/select their <strong className="text-slate-700">Table Number</strong> (and optional Name), and send orders straight to your kitchen — zero per-table reprinting required.
                  </p>
                </div>

                {/* Signed URL Copy Box */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                    Signed Universal Menu URL
                  </Label>
                  <button
                    type="button"
                    onClick={handleCopyMasterUrl}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-mono text-slate-700 flex items-center justify-between gap-3 transition-all cursor-pointer"
                    title="Click to copy signed menu link"
                  >
                    <span className="truncate">{masterQR.url}</span>
                    <span className="flex items-center gap-1.5 text-[11px] font-sans font-bold text-indigo-600 shrink-0">
                      {copiedMaster ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </span>
                  </button>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button
                    onClick={() => { setSelectedStudioQR(masterQR); setIsStudioOpen(true); }}
                    className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs uppercase tracking-wider shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Design Print Standee</span>
                  </Button>

                  <Button
                    variant="outline"
                    onClick={downloadMasterQRCode}
                    className="h-10 sm:h-11 px-4 rounded-xl border-slate-200 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-indigo-600" />
                    <span>Download PNG</span>
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => window.open(masterQR.url, '_blank')}
                    className="h-10 sm:h-11 px-4 rounded-xl border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 font-bold text-xs text-emerald-700 flex items-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Test Live Menu</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ⚙️ Expandable Fleet Configurator Panel (if toggled or empty) */}
        {(showConfigDrawer || qrCodes.length === 0) && (
          <div className="p-5 sm:p-7 bg-linear-to-br from-white to-indigo-50/40 rounded-2xl sm:rounded-3xl border border-indigo-200/80 shadow-lg animate-in fade-in-50 duration-200 space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-indigo-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Settings2 className="w-5 h-5 text-indigo-600" />
                  <span>Configure Table Capacity</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Set the total number of dining tables for your restaurant. QR codes will be cryptographically generated and synced.
                </p>
              </div>

              <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-black text-xs px-3 py-1 self-start sm:self-auto">
                Plan Limit: {effectiveLimit >= 9999 ? 'Unlimited' : `${effectiveLimit} Tables`}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
              
              {/* Table Stepper Controller */}
              <div className="md:col-span-6 space-y-2">
                <Label className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Total Dining Tables
                </Label>
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setTableCount(prev => Math.max(1, prev - 1))}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center font-bold hover:bg-slate-50 active:scale-95 transition-all shadow-xs cursor-pointer shrink-0"
                  >
                    <Minus className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <Input
                    type="number"
                    min="1"
                    max={effectiveLimit}
                    value={tableCount}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 1
                      if (val > effectiveLimit) {
                        setTableCount(effectiveLimit)
                        toast.info(`Table limit (${effectiveLimit}) reached on your ${planDetails.name} plan`)
                        setShowUpgradeModal(true)
                        return
                      }
                      setTableCount(Math.max(1, val))
                    }}
                    className="h-11 sm:h-12 text-center text-base sm:text-lg font-black rounded-xl sm:rounded-2xl bg-white border-slate-200"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      if (tableCount >= effectiveLimit) {
                        toast.info(`Table limit (${effectiveLimit}) reached on your ${planDetails.name} plan`)
                        setShowUpgradeModal(true)
                        return
                      }
                      setTableCount(prev => Math.min(effectiveLimit, prev + 1))
                    }}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center font-bold hover:bg-slate-50 active:scale-95 transition-all shadow-xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>
              </div>

              {/* Action Button */}
              <div className="md:col-span-6 flex flex-col justify-end pt-1 md:pt-6">
                <Button
                  onClick={generateAllQRCodes}
                  disabled={isGenerating}
                  className="h-11 sm:h-12 rounded-xl sm:rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20 hover:scale-[1.02] active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Generating & Signing...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate & Sync {tableCount} Table Codes</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 🌟 Active Floor Tables & Optional Per-Table QRs 🌟 */}
        {qrCodes.length > 0 && (
          <div className="space-y-4">
            <div className="p-4 sm:p-5 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                    <Table className="w-4 h-4 text-indigo-600" />
                    <span>Active Floor Tables ({qrCodes.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    These table numbers are shown as 1-tap quick-select options to customers when they scan the Universal QR.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  {setActiveItem && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveItem('tables')}
                      className="text-xs font-bold border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 rounded-xl cursor-pointer"
                    >
                      View Live Table Sessions →
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowLegacyPerTable(prev => !prev)}
                    className="text-xs font-bold border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl cursor-pointer"
                  >
                    {showLegacyPerTable ? 'Hide Per-Table QRs' : 'Individual Table-Locked QRs (Optional)'}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {qrCodes.map((qr) => (
                  <span
                    key={qr.tableNumber}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-700"
                  >
                    Table #{qr.tableNumber}
                  </span>
                ))}
              </div>
            </div>

            {showLegacyPerTable && (
              <div className="space-y-4 animate-in fade-in-50 duration-200">
                {/* Filter & Quick Search Bar */}
                <div className="p-3.5 sm:p-4 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input 
                      placeholder="Filter table number (e.g. 5)..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      className="h-9 sm:h-10 pl-9 rounded-xl sm:rounded-2xl bg-slate-50 border-slate-200 text-xs font-bold text-slate-900 focus:bg-white"
                    />
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                    <span className="text-xs font-bold text-slate-500">
                      Showing {filteredQRs.length} of {qrCodes.length} Tables
                    </span>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setSelectedStudioQR(null); setIsStudioOpen(true); }}
                      className="text-xs font-black text-indigo-600 hover:bg-indigo-50 rounded-xl cursor-pointer"
                    >
                      Bulk Print PDF →
                    </Button>
                  </div>
                </div>

                {/* 🌟 Grid of Table QR Cards (Optional Legacy Mode) 🌟 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                  {filteredQRs.map((qr) => (
                    <div 
                      key={qr.tableNumber}
                      className="group bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 hover:border-indigo-400 hover:shadow-xl transition-all duration-200 p-4 sm:p-5 flex flex-col justify-between space-y-3.5 sm:space-y-4 relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-slate-900 text-amber-400 border border-slate-800 font-black text-xs px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-xl shadow-xs">
                            Table #{qr.tableNumber}
                          </Badge>
                        </div>

                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          <span>Locked</span>
                        </span>
                      </div>

                      <div className="p-3 sm:p-4 bg-slate-50 rounded-xl sm:rounded-2xl border border-slate-100 flex items-center justify-center group-hover:scale-105 transition-transform duration-200 shadow-inner">
                        <img 
                          src={qr.qrImageUrl} 
                          alt={`Table ${qr.tableNumber}`} 
                          className="w-32 h-32 sm:w-36 sm:h-36 object-contain"
                          loading="lazy"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(qr)}
                          className="w-full h-8 px-2.5 sm:px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[10px] sm:text-[11px] font-mono text-slate-600 flex items-center justify-between transition-all cursor-pointer"
                          title="Click to copy menu link"
                        >
                          <span className="truncate">table={qr.tableNumber}&sig={qr.signature?.slice(0, 8)}...</span>
                          {copiedTableId === qr.tableNumber ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <Button 
                          onClick={() => { setSelectedStudioQR(qr); setIsStudioOpen(true); }}
                          className="h-9 sm:h-10 rounded-xl bg-slate-900 hover:bg-black text-amber-400 font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                          <span>Standee</span>
                        </Button>

                        <Button 
                          variant="outline"
                          onClick={() => downloadQRCode(qr)}
                          className="h-9 sm:h-10 rounded-xl border-slate-200 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700 shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-indigo-600" />
                          <span>PNG</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

      </div>
      {/* 🌟 UPGRADE PLAN MODAL 🌟 */}
      <UpgradePlanModal 
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        currentPlanName={planDetails.name}
        limitType="tables"
        currentUsage={qrCodes.length}
        maxLimit={tableLimit}
        restaurantId={restaurantId}
        merchantName={restaurantProfile.name || "Restaurant Admin"}
        onUpgradeSuccess={() => {
          setShowUpgradeModal(false)
        }}
      />

      {/* 🌟 PRINT-READY QR STANDEE TEMPLATE STUDIO MODAL 🌟 */}
      <QRTemplateStudioModal
        open={isStudioOpen}
        onOpenChange={setIsStudioOpen}
        qrCodes={qrCodes}
        restaurantProfile={restaurantProfile}
        selectedSingleQR={selectedStudioQR}
      />
    </div>
  )
}
