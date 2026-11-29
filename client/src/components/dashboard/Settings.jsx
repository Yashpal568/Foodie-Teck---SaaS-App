import React, { useState, useEffect, useRef } from 'react'
import { 
  User, 
  Settings as SettingsIcon, 
  Bell, 
  ShieldCheck, 
  CreditCard, 
  Store, 
  Mail, 
  Phone, 
  MapPin, 
  Camera, 
  Save, 
  Lock,
  Smartphone, 
  Landmark,
  Eye, 
  EyeOff, 
  CheckCircle2,
  Loader2, 
  ShoppingCart, 
  Users, 
  X, 
  Info,
  LogOut,
  Percent, 
  Receipt, 
  Crown,
  ArrowRight,
  Trash2,
  Plus,
  AlertCircle,
  Sparkles,
  RefreshCw,
  RotateCcw
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from '@/components/ui/tabs'
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle,
  CardFooter
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'

import UpgradePlanModal from './UpgradePlanModal'
import TaxSettings from '../settings/TaxSettings'
import SecuritySettings from '../settings/SecuritySettings'
import NotificationSettings from '../settings/NotificationSettings'
import BillingSettings from '../settings/BillingSettings'
import ProfileSettings from '../settings/ProfileSettings'
import { 
  fetchGstSettings, 
  saveGstSettings, 
  getCachedRestaurantId,
  getMyRestaurant,
  updateRestaurantProfile,
  ensureValidRestaurantUUID,
  supabase
} from '@/lib/api'

export default function Settings({ activeItem, setActiveItem, navigate, restaurantId, plan, onUpgradeClick }) {
  const profileRef = useRef(null)
  const coverRef = useRef(null)
  const fssaiDocRef = useRef(null)

  const [isSaving, setIsSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTabState] = useState('profile')
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)

  const [profileData, setProfileData] = useState({
    name: '',
    owner_name: '',
    restaurant_type: 'Fine Dining',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pin_code: '',
    fssai_number: '',
    fssai_doc_url: '',
    description: '',
    avatar: '',
    cover: ''
  })

  const [securityData, setSecurityData] = useState({
    mfaEnabled: true,
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  const [billingData, setBillingData] = useState({
    paymentMethods: [],
    plan: 'All-in-One Unlimited',
    price: '2100'
  })

  const [gstData, setGstData] = useState({
    enabled: false,
    rate: '5',
    label: 'GST',
    gstin: ''
  })

  const [notifications, setNotifications] = useState({
    orders: true,
    revenue: true,
    inventory: false,
    customers: true
  })

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type })
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000)
  }

  const [isAddCardOpen, setIsAddCardOpen] = useState(false)
  const [addCardError, setAddCardError] = useState('')
  const [newPaymentMethod, setNewPaymentMethod] = useState({
    type: 'CREDIT_CARD',
    name: '',
    number: '',
    expiry: '',
    cvv: '',
    upiId: '',
    accountNumber: '',
    ifsc: ''
  })

  const loadCloudConfig = async () => {
    try {
      setLoading(true)

      const isDemo = restaurantId === 'demo-merchant' || restaurantId === 'demo' || restaurantId === 'guest'
      if (isDemo) {
        setProfileData({
          name: 'Servora Demo Kitchen',
          email: 'demo@servora.app',
          phone: '',
          address: '',
          description: 'Multi-Cuisine • Gourmet Dining',
          avatar: '',
          cover: ''
        })
        let demoGst = { enabled: false, rate: '0', label: 'GST', gstin: '' }
        try {
          const savedDemoGst = window.localStorage.getItem('servora_demo_gst_settings')
          if (savedDemoGst) {
            const parsed = JSON.parse(savedDemoGst)
            demoGst = {
              enabled: Boolean(parsed?.enabled),
              rate: String(parsed?.rate ?? '0'),
              label: String(parsed?.label || 'GST'),
              gstin: String(parsed?.gstin || '').trim().toUpperCase()
            }
          }
        } catch {
          // ignore localStorage read failure
        }
        setGstData(demoGst)
        return
      }

      let restaurant = null

      if (restaurantId) {
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId)
        if (isUUID) {
          const { data } = await supabase
            .from('restaurants')
            .select('*')
            .eq('id', restaurantId)
            .maybeSingle()
          restaurant = data
        } else if (restaurantId.includes('@')) {
          const { data } = await supabase
            .from('restaurants')
            .select('*')
            .eq('email', restaurantId.toLowerCase())
            .maybeSingle()
          restaurant = data
        } else {
          const uuid = await ensureValidRestaurantUUID(restaurantId)
          if (uuid) {
            const { data } = await supabase
              .from('restaurants')
              .select('*')
              .eq('id', uuid)
              .maybeSingle()
            restaurant = data
          }
        }
      } else {
        restaurant = await getMyRestaurant()
      }

      if (restaurant) {
        setProfileData({
          name: restaurant.business_name || '',
          owner_name: restaurant.owner_name || '',
          restaurant_type: restaurant.restaurant_type || 'Fine Dining',
          email: restaurant.email || '',
          phone: restaurant.phone || '',
          address: restaurant.address || '',
          city: restaurant.city || '',
          state: restaurant.state || '',
          pin_code: restaurant.pin_code || '',
          fssai_number: restaurant.fssai_number || '',
          fssai_doc_url: restaurant.fssai_doc_url || '',
          description: restaurant.description || '',
          avatar: restaurant.logo_url || '',
          cover: restaurant.cover_url || ''
        })

        const gst = await fetchGstSettings(restaurant.id)
        if (gst) {
          setGstData({
            enabled: gst.enabled,
            rate: (gst.rate || 0).toString(),
            label: gst.label || 'GST',
            gstin: (gst.gstin || restaurant.gstin || '').toString().trim().toUpperCase()
          })
        }

        let planName = 'All-in-One Unlimited'
        let planPrice = '2100'
        try {
          const joinedSubs = restaurant.subscriptions
          const activeSub = Array.isArray(joinedSubs)
            ? joinedSubs
                .filter(s => !['Cancelled', 'CANCELLED', 'cancelled', 'Rejected'].includes(s.status))
                .sort((a, b) => new Date(b.start_date || 0).getTime() - new Date(a.start_date || 0).getTime())[0]
            : null

          if (activeSub?.plan_name) {
            planName = activeSub.plan_name
            planPrice = activeSub.price
              ? activeSub.price.toString()
              : '2100'
          } else {
            const { data: sub } = await supabase
              .from('subscriptions')
              .select('plan_name, price, status')
              .eq('restaurant_id', restaurant.id)
              .not('status', 'in', '("Cancelled","CANCELLED","cancelled","Rejected")')
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle()

            if (sub?.plan_name) {
              planName = sub.plan_name
              planPrice = sub.price
                ? sub.price.toString()
                : '2100'
            } else {
              const { data: verif } = await supabase
                .from('payment_verifications')
                .select('plan_name, status')
                .eq('restaurant_id', restaurant.id)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle()

              if (verif?.plan_name) {
                planName = verif.plan_name
                planPrice = '2100'
              }
            }
          }
        } catch (e) {
          console.warn('Could not load subscription:', e)
        }

        setBillingData(prev => ({
          ...prev,
          plan: planName,
          price: planPrice
        }))

        try {
          const { data: pms } = await supabase
            .from('payment_methods')
            .select('*')
            .eq('restaurant_id', restaurant.id)
            .order('created_at', { ascending: true })
          if (pms) {
            setBillingData(prev => ({ ...prev, paymentMethods: pms }))
          }
        } catch (e) {
          console.warn('Could not load payment methods:', e)
        }
      }
    } catch (err) {
      console.error('Failed to load settings:', err)
      showToast('Cloud sync warning: Using cached settings.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const lastLoadedId = React.useRef(null)
  useEffect(() => {
    if (!restaurantId) return
    if (lastLoadedId.current === restaurantId) return
    lastLoadedId.current = restaurantId
    loadCloudConfig()
  }, [restaurantId])

  const handleImageUpload = (e, type) => {
    const file = e.target.files[0]
    if (file) {
      if (type === 'fssaiDoc') {
        setProfileData(prev => ({
          ...prev,
          fssai_doc_url: file,
          fssaiDocMeta: {
            originalFilename: file.name,
            mimeType: file.type || 'application/pdf',
            fileSize: file.size || 0
          }
        }))
        showToast('FSSAI Document attached for private upload. Click Save to deploy.', 'success')
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result
        if (typeof result !== 'string') return

        const img = new Image()
        img.src = result
        img.onload = () => {
          const canvas = document.createElement('canvas')
          const MAX_WIDTH = 800
          const MAX_HEIGHT = 800
          let width = img.width
          let height = img.height

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width
              width = MAX_WIDTH
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height
              height = MAX_HEIGHT
            }
          }
          
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          
          const compressedData = canvas.toDataURL('image/jpeg', 0.6)
          const metaKey = type === 'avatar' ? 'logoMeta' : type === 'cover' ? 'coverMeta' : 'fssaiDocMeta'

          setProfileData(prev => ({
            ...prev,
            [type === 'fssaiDoc' ? 'fssai_doc_url' : type]: compressedData,
            [metaKey]: {
              originalFilename: file.name,
              mimeType: file.type || 'image/jpeg',
              fileSize: file.size || 0
            }
          }))
          const label = type === 'avatar' ? 'Logo' : type === 'cover' ? 'Cover' : 'FSSAI Document'
          showToast(`${label} updated in preview. Click Save to deploy.`, 'success')
        }
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    const isDemo = restaurantId === 'demo-merchant' || restaurantId === 'demo' || restaurantId === 'guest'
    if (isDemo) {
      try {
        window.localStorage.setItem(
          'servora_demo_gst_settings',
          JSON.stringify({
            enabled: Boolean(gstData?.enabled),
            rate: Number(gstData?.rate || 0),
            label: String(gstData?.label || 'GST'),
            gstin: String(gstData?.gstin || '').trim().toUpperCase()
          })
        )
        window.dispatchEvent(new CustomEvent('gstSettingsUpdated', { detail: { restaurantId } }))
      } catch {
        // ignore localStorage write failure
      }
      setIsSaving(false)
      showToast('Demo sandbox preview updated locally (cloud settings require a live restaurant account).', 'success')
      return
    }
    const rawRid = restaurantId || getCachedRestaurantId()
    
    try {
      if (rawRid) {
        const targetRid = await ensureValidRestaurantUUID(rawRid)
        if (!targetRid) throw new Error("Could not resolve valid restaurant account.")

        const updatedProfile = await updateRestaurantProfile(targetRid, {
          name: profileData.name,
          owner_name: profileData.owner_name,
          restaurant_type: profileData.restaurant_type,
          phone: profileData.phone,
          address: profileData.address,
          city: profileData.city,
          state: profileData.state,
          pin_code: profileData.pin_code,
          fssai_number: profileData.fssai_number,
          fssai_doc_url: profileData.fssai_doc_url,
          description: profileData.description,
          gstin: gstData.gstin,
          avatar: profileData.avatar,
          cover: profileData.cover,
          logoMeta: profileData.logoMeta,
          coverMeta: profileData.coverMeta,
          fssaiDocMeta: profileData.fssaiDocMeta
        })

        if (updatedProfile) {
          setProfileData(prev => ({
            ...prev,
            avatar: updatedProfile.logo_url || prev.avatar,
            cover: updatedProfile.cover_url || prev.cover,
            fssai_doc_url: updatedProfile.fssai_doc_url ?? prev.fssai_doc_url
          }))
        }

        if (gstData) {
          await saveGstSettings(targetRid, gstData)
        }

        // Broadcast profile update event so Navbar, Sidebar & Header for THIS restaurant immediately update
        window.dispatchEvent(new CustomEvent('restaurantProfileUpdated', {
          detail: {
            restaurantId: targetRid,
            business_name: profileData.name,
            logo_url: updatedProfile?.logo_url || profileData.avatar,
            cover_url: updatedProfile?.cover_url || profileData.cover
          }
        }))

        showToast('Settings & Profile successfully synchronized to cloud.', 'success')
      }
    } catch (err) {
      console.error('Save failed:', err)
      showToast(`Save failed: ${err.message || 'Database update error.'}`, 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handlePasswordUpdate = async () => {
    if (!securityData.newPassword || !securityData.confirmPassword) {
      showToast('Please fill all password fields.', 'error')
      return;
    }
    if (securityData.newPassword !== securityData.confirmPassword) {
      showToast('New passwords do not match.', 'error')
      return;
    }
    if (securityData.newPassword.length < 8) {
      showToast('Password must be at least 8 characters.', 'error')
      return;
    }

    setIsSaving(true)
    
    try {
      const { error: passError } = await supabase.auth.updateUser({
        password: securityData.newPassword
      })
      if (passError) throw passError
      
      setSecurityData(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }))
      showToast('Password updated successfully.', 'success')
    } catch (err) {
      console.error('Password update failed:', err)
      if (err.message && err.message.toLowerCase().includes('different from the old password')) {
        showToast('Please choose a new password that is different from your current one.', 'error')
      } else {
        showToast(`Password update failed: ${err.message}`, 'error')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleDiscard = () => {
    if (window.confirm('Discard all unsaved changes and reload settings?')) {
      loadCloudConfig()
      showToast('Changes discarded.', 'success')
    }
  }

  const handleRemoveCard = async (id) => {
    try {
      await supabase.from('payment_methods').delete().eq('id', id)
      setBillingData(prev => ({
        ...prev,
        paymentMethods: prev.paymentMethods.filter(pm => pm.id !== id)
      }))
      showToast('Payment method removed.', 'success')
    } catch (e) {
      showToast('Failed to remove payment method.', 'error')
    }
  }

  const handleSignOut = async () => {
    sessionStorage.clear()
    localStorage.removeItem('servora_restaurant_id')
    localStorage.removeItem('servora_user_email')
    try { await supabase.auth.signOut() } catch (e) {}
    if (navigate) navigate('/login', { replace: true })
  }

  const handleAddCard = async (e) => {
    e.preventDefault()
    setAddCardError('')
    
    let details = {}
    
    if (newPaymentMethod.type === 'CREDIT_CARD' || newPaymentMethod.type === 'DEBIT_CARD') {
      if (!newPaymentMethod.number || newPaymentMethod.number.length < 15) {
        setAddCardError('Please enter a valid card number.')
        return
      }
      if (!newPaymentMethod.expiry || !newPaymentMethod.expiry.includes('/')) {
        setAddCardError('Expiry date must be in MM/YY format.')
        return
      }
      details = {
        name: newPaymentMethod.name,
        last4: newPaymentMethod.number.slice(-4),
        expiry: newPaymentMethod.expiry
      }
    } else if (newPaymentMethod.type === 'UPI') {
      if (!newPaymentMethod.upiId || !newPaymentMethod.upiId.includes('@')) {
        setAddCardError('Please enter a valid UPI handle.')
        return
      }
      details = { upiId: newPaymentMethod.upiId }
    } else if (newPaymentMethod.type === 'ACCOUNT_TRANSFER') {
      if (!newPaymentMethod.accountNumber || !newPaymentMethod.ifsc) {
        setAddCardError('Account number and IFSC are required.')
        return
      }
      details = {
        accountNumber: newPaymentMethod.accountNumber,
        ifsc: newPaymentMethod.ifsc
      }
    }

    setIsSaving(true)
    try {
      const targetRid = restaurantId || getCachedRestaurantId()
      const { data, error } = await supabase.from('payment_methods').insert({
        restaurant_id: targetRid,
        type: newPaymentMethod.type,
        details: details
      }).select().single()

      if (error) throw error

      setBillingData(prev => ({
        ...prev,
        paymentMethods: [...(prev.paymentMethods || []), data]
      }))

      setNewPaymentMethod({ type: 'CREDIT_CARD', name: '', number: '', expiry: '', cvv: '', upiId: '', accountNumber: '', ifsc: '' })
      setIsAddCardOpen(false)
      showToast('Payment method successfully added.', 'success')
    } catch (e) {
      console.error(e)
      setAddCardError('Database error. Please make sure you have run the schema update script.')
    } finally {
      setIsSaving(false)
    }
  }

  const tabs = [
    { id: 'profile', label: 'Profile & Brand', icon: Store },
    { id: 'notifications', label: 'Alerts & Chimes', icon: Bell },
    { id: 'security', label: 'Security & Access', icon: ShieldCheck },
    { id: 'billing', label: 'Billing & Plan', icon: CreditCard },
    { id: 'tax', label: 'GST & Taxes', icon: Percent }
  ]

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#f8fafc] relative selection:bg-indigo-500 selection:text-white">
      {/* 🌟 AMBIENT GLOW MESH IN BACKGROUND 🌟 */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-10 left-1/4 w-125 h-125 bg-indigo-500/5 rounded-full blur-[140px]" />
        <div className="absolute top-1/2 right-1/4 w-100 h-100 bg-purple-500/5 rounded-full blur-[140px]" />
      </div>

      {/* 🔔 FLOATING LUXURY NOTIFICATION TOAST 🔔 */}
      <div className={cn(
        "fixed top-6 left-1/2 -translate-x-1/2 z-100 transition-all duration-500 pointer-events-none transform",
        toast.show ? "opacity-100 translate-y-0 scale-100" : "opacity-0 -translate-y-6 scale-95"
      )}>
        <div className={cn(
          "px-6 py-3.5 rounded-2xl shadow-2xl backdrop-blur-2xl border flex items-center gap-3.5 min-w-[320px]",
          toast.type === 'success' 
            ? "bg-slate-950/95 text-white border-slate-800 shadow-slate-950/30" 
            : "bg-rose-950/95 text-white border-rose-800 shadow-rose-950/30"
        )}>
          {toast.type === 'success' ? (
            <div className="w-8 h-8 bg-emerald-500/20 rounded-xl flex items-center justify-center border border-emerald-500/40 shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
          ) : (
            <div className="w-8 h-8 bg-rose-500/20 rounded-xl flex items-center justify-center border border-rose-500/40 shrink-0">
              <AlertCircle className="w-4 h-4 text-rose-400" />
            </div>
          )}
          <div className="flex flex-col">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Servora Cloud Sync</p>
            <p className="text-xs font-bold tracking-tight text-white">{toast.message}</p>
          </div>
        </div>
      </div>

      {/* 🎨 TWO-TIER EXECUTIVE SETTINGS HEADER 🎨 */}
      <style>{`
        @keyframes servora-btn-shimmer {
          0% { transform: translateX(-120%) skewX(-18deg); }
          100% { transform: translateX(220%) skewX(-18deg); }
        }
        .servora-btn-shimmer::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 45%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent);
          animation: servora-btn-shimmer 2.8s ease-in-out infinite;
          pointer-events: none;
        }
      `}</style>
      <div className="sticky top-0 z-30 bg-[#F4F7FB]/95 backdrop-blur-xl border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 py-3 sm:py-3.5">
        <div className="max-w-6xl mx-auto w-full space-y-3">
          {/* Row 1: Title + Cloud Synced + Discard / Save Changes */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#3B4BFF] to-[#635BFF] text-white flex items-center justify-center shadow-lg shadow-[#3B4BFF]/25 shrink-0">
                <SettingsIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-xl lg:text-2xl font-extrabold text-[#090D1F] tracking-tight leading-tight">
                    Restaurant Settings
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Cloud Synced
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  Manage outlet branding, alerts, security, subscription invoices &amp; GST engine
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={handleDiscard}
                className="flex-1 md:flex-none h-10 px-4 rounded-xl border-slate-200 bg-white hover:bg-slate-50 hover:text-slate-900 text-xs font-semibold text-[#090D1F] flex items-center justify-center gap-2 shadow-2xs active:scale-95 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
                <span>Discard</span>
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="servora-btn-shimmer relative overflow-hidden flex-1 md:flex-none h-10 px-5 rounded-xl bg-gradient-to-r from-[#3B4BFF] to-[#635BFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_8px_20px_-6px_rgba(59,75,255,0.55)] active:scale-95 transition-all cursor-pointer border-0"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-white" />
                )}
                <span>{isSaving ? 'Deploying...' : 'Save Changes'}</span>
              </Button>
            </div>
          </div>

          {/* Row 2: Horizontal Snap-Scrolling 5-Tab Pill Bar */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-xs snap-x">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTabState(tab.id)}
                  className={cn(
                    "snap-start min-h-[40px] px-3.5 lg:px-4 rounded-xl text-xs flex items-center gap-2 whitespace-nowrap transition-all shrink-0 cursor-pointer",
                    isActive
                      ? "bg-[#090D1F] text-white font-bold shadow-sm"
                      : "text-slate-600 font-semibold hover:bg-slate-50 hover:text-[#090D1F]"
                  )}
                >
                  <tab.icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 📂 MAIN SETTINGS CONTENT AREA 📂 */}
      <div className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-12 relative z-10">
        <div className="max-w-6xl mx-auto w-full space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTabState} className="w-full">
          <TabsList className="hidden"><></></TabsList>

          <TabsContent value="profile" className="mt-0 outline-none">
            <ProfileSettings 
              profileData={profileData} 
              setProfileData={setProfileData} 
              coverRef={coverRef} 
              profileRef={profileRef} 
              fssaiDocRef={fssaiDocRef}
              handleImageUpload={handleImageUpload} 
              handleSignOut={handleSignOut} 
            />
          </TabsContent>

          <TabsContent value="notifications" className="mt-0 outline-none">
            <NotificationSettings 
              notifications={notifications} 
              setNotifications={setNotifications} 
            />
          </TabsContent>

          <TabsContent value="security" className="mt-0 outline-none">
            <SecuritySettings 
              securityData={securityData} 
              setSecurityData={setSecurityData} 
              isSaving={isSaving}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              handlePasswordUpdate={handlePasswordUpdate}
            />
          </TabsContent>

          <TabsContent value="billing" className="mt-0 outline-none">
            <BillingSettings 
              restaurantId={restaurantId}
              merchantProfile={profileData}
              billingData={billingData}
              setShowUpgradeModal={setShowUpgradeModal}
              isAddCardOpen={isAddCardOpen}
              setIsAddCardOpen={setIsAddCardOpen}
              newPaymentMethod={newPaymentMethod}
              setNewPaymentMethod={setNewPaymentMethod}
              addCardError={addCardError}
              handleAddCard={handleAddCard}
              handleRemoveCard={handleRemoveCard}
              isSaving={isSaving}
            />
          </TabsContent>

          <TabsContent value="tax" className="mt-0 outline-none">
            <TaxSettings 
              gstData={gstData} 
              setGstData={setGstData} 
              isSaving={isSaving} 
              handleSave={handleSave} 
            />
          </TabsContent>
        </Tabs>
        </div>
      </div>

      {/* 🚀 UPGRADE SUBSCRIPTION MODAL 🚀 */}
      <UpgradePlanModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        currentPlanName={billingData.plan}
        restaurantId={restaurantId}
        merchantEmail={profileData.email}
        merchantName={profileData.name}
        onUpgradeSuccess={() => {
          loadCloudConfig()
          showToast('Plan upgraded successfully!', 'success')
        }}
      />
    </div>
  )
}
