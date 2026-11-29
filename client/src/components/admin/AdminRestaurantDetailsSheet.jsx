import { useState, useEffect, useRef } from 'react'
import {
  User,
  Store,
  FileText,
  Image as ImageIcon,
  CreditCard,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Eye,
  X,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  QrCode,
  Loader2,
  ExternalLink,
  Lock,
  RefreshCw,
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { getAdminRestaurantDetails } from '@/lib/adminDataService'
import { createPrivateSignedUrl, parsePrivateStorageRef } from '@/services/privateStorage.service'
import { toast } from 'sonner'

const ASSET_FILTERS = ['All', 'Logo', 'Cover Banner', 'Menu Item', 'FSSAI Document', 'Payment Proof']

const VISIBILITY_LABELS = {
  public_media: { label: 'Public Media', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  private_legal: { label: 'Private Legal', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  private_payment_proof: { label: 'Private Payment Proof', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
}

const formatFileSize = (bytes) => {
  const n = Number(bytes || 0)
  if (!n) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

const formatTimestamp = (val) => {
  if (!val) return 'Not recorded'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return 'Not recorded'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminRestaurantDetailsSheet({ restaurantId, open, onOpenChange }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [details, setDetails] = useState(null)
  const [assetFilter, setAssetFilter] = useState('All')
  const [previewAsset, setPreviewAsset] = useState(null)
  const [resolvingAssetId, setResolvingAssetId] = useState(null)
  const signedUrlCacheRef = useRef(new Map())

  useEffect(() => {
    let active = true
    if (!open || !restaurantId) return

    const load = async () => {
      setLoading(true)
      setError('')
      setAssetFilter('All')
      try {
        const res = await getAdminRestaurantDetails(restaurantId)
        if (active) setDetails(res)
      } catch (err) {
        if (active) setError(err?.message || 'Unable to load restaurant details.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()

    return () => {
      active = false
    }
  }, [restaurantId, open])

  const resolveAssetUrl = async (asset, { forceRefresh = false } = {}) => {
    if (!asset?.isValidUrl) {
      throw new Error('File URL is unavailable or invalid.')
    }
    if (!asset.isPrivateStorage) {
      return asset.url
    }

    const cacheKey = asset.storageRef || `${asset.storageBucket}/${asset.storagePath}`
    const cached = signedUrlCacheRef.current.get(cacheKey)
    if (!forceRefresh && cached && Date.now() < cached.expiresAt - 5000) {
      return cached.signedUrl
    }

    const { signedUrl, expiresAt } = await createPrivateSignedUrl({
      bucket: asset.storageBucket,
      storagePath: asset.storagePath,
      storageRef: asset.storageRef,
      requireAdmin: true,
    })
    signedUrlCacheRef.current.set(cacheKey, { signedUrl, expiresAt })
    return signedUrl
  }

  const handlePreviewAsset = async (asset, { forceRefresh = false } = {}) => {
    if (!asset?.isValidUrl) {
      toast.error('File URL is unavailable or invalid.')
      return
    }
    try {
      setResolvingAssetId(asset.id)
      const resolvedUrl = await resolveAssetUrl(asset, { forceRefresh })
      setPreviewAsset({ ...asset, resolvedUrl, refreshedOnce: forceRefresh })
    } catch (err) {
      toast.error(err?.message || 'Unable to generate secure preview link.')
    } finally {
      setResolvingAssetId(null)
    }
  }

  const handleDownloadAsset = async (asset) => {
    if (!asset?.isValidUrl) {
      toast.error('File URL is unavailable or invalid.')
      return
    }
    try {
      setResolvingAssetId(asset.id)
      const targetUrl = await resolveAssetUrl(asset)
      const response = await fetch(targetUrl)
      if (!response.ok) throw new Error('Download failed')
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = asset.originalFilename || 'servora-asset'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(objectUrl)
    } catch (err) {
      toast.error(err?.message || 'Unable to download asset securely.')
    } finally {
      setResolvingAssetId(null)
    }
  }

  const r = details?.restaurant
  const gst = details?.gstSettings
  const subs = details?.subscriptions || []
  const verifs = details?.verifications || []
  const onboarding = details?.onboarding
  const assets = details?.uploadedAssets || []
  const uploadHistory = details?.uploadHistory || []
  const historicalReplacements = uploadHistory.filter((u) => u.verificationStatus === 'replaced' || u.verificationStatus === 'deleted')
  const filteredAssets =
    assetFilter === 'All' ? assets : assets.filter((a) => a.category === assetFilter)

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewAsset(null)
          onOpenChange(nextOpen)
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col bg-white border-l border-slate-200 overflow-hidden"
        >
          <SheetHeader className="p-5 sm:p-6 bg-slate-950 text-white border-b border-white/10 shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-lg sm:text-xl font-black text-white truncate">
                    {r?.business_name || 'Restaurant Details'}
                  </SheetTitle>
                  {r?.status && (
                    <Badge className="bg-white/10 text-white border-white/20 text-[10px] font-bold">
                      {r.status}
                    </Badge>
                  )}
                </div>
                <SheetDescription className="text-xs text-slate-300 mt-1">
                  Complete merchant profile, onboarding progress, legal details, and uploaded assets.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                <p className="text-xs font-semibold">Loading verified restaurant records...</p>
              </div>
            ) : error ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : details ? (
              <>
                {/* 1. Owner & Contact Information */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Owner &amp; Contact Information</span>
                  </h3>
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Owner Full Name</span>
                      <span className="font-semibold text-slate-900 mt-0.5 block">
                        {r.owner_name || <span className="text-amber-600">Not provided yet</span>}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Registered Email</span>
                      <span className="font-semibold text-slate-900 flex items-center gap-1.5 mt-0.5 break-all">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {r.email || 'Not provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Mobile / Phone</span>
                      <span className="font-semibold text-slate-900 flex items-center gap-1.5 mt-0.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {r.phone || <span className="text-amber-600">Not added yet</span>}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Owner Auth ID</span>
                      <span className="font-mono text-[11px] text-slate-700 mt-0.5 block truncate">
                        {r.owner_id || 'Unbound (Legacy)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Registered On</span>
                      <span className="font-semibold text-slate-700 mt-0.5 block">
                        {formatTimestamp(r.created_at)}
                      </span>
                    </div>
                  </div>
                </section>

                {/* 2. Restaurant Profile */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Restaurant Profile</span>
                  </h3>
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Address &amp; Location</span>
                        <span className="font-semibold text-slate-900 flex items-start gap-1.5 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>
                            {r.address || <span className="text-amber-600">Address not configured</span>}
                            {(r.city || r.state || r.pin_code) && (
                              <span className="block text-[11px] text-slate-500 mt-0.5">
                                {[r.city, r.state, r.pin_code].filter(Boolean).join(', ')}
                              </span>
                            )}
                          </span>
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Category / Capacity</span>
                        <span className="font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                          <QrCode className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>{r.restaurant_type || 'Fine Dining'} • {details.qrCount} QRs • {details.menuItemsCount} Items</span>
                        </span>
                      </div>
                    </div>
                    {r.description && (
                      <div className="pt-2 border-t border-slate-200/70">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Description</span>
                        <p className="text-slate-700 mt-0.5">{r.description}</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* 3. Business & Legal Documents */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Business &amp; Legal Details</span>
                  </h3>
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">GSTIN</span>
                      <span className="font-mono font-bold text-slate-900 mt-0.5 block">
                        {r.gstin || gst?.gstin || <span className="font-sans text-amber-600">Not provided</span>}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">GST Billing</span>
                      <span className="font-semibold text-slate-900 mt-0.5 block">
                        {gst?.gst_enabled ? `${gst.gst_label || 'GST'} (${gst.gst_rate || 5}%)` : 'Disabled'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">FSSAI Registration</span>
                      <span className="font-mono font-bold text-slate-900 mt-0.5 block">
                        {r.fssai_number || <span className="font-sans font-normal text-slate-500">Not provided (Optional)</span>}
                      </span>
                      {r.fssai_doc_url ? (
                        <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5">Certificate Uploaded</span>
                      ) : (
                        <span className="text-[10px] text-slate-400 block mt-0.5">Certificate: Not provided (Optional)</span>
                      )}
                    </div>
                  </div>
                </section>

                {/* 4. Onboarding Progress */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Onboarding Progress</span>
                    </h3>
                    <Badge
                      className={
                        onboarding.pct === 100
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold'
                          : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold'
                      }
                    >
                      {onboarding.pct}% Complete ({onboarding.completedCount}/{onboarding.totalSteps})
                    </Badge>
                  </div>
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 flex flex-wrap gap-2">
                    {onboarding.steps.map((step) => (
                      <span
                        key={step.key}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          step.isComplete
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {step.isComplete ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        )}
                        {step.label}
                      </span>
                    ))}
                  </div>
                </section>

                {/* 5. Uploaded Images & Assets */}
                <section className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Uploaded Images &amp; Assets ({assets.length})</span>
                    </h3>
                    <div className="flex flex-wrap gap-1">
                      {ASSET_FILTERS.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setAssetFilter(cat)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                            assetFilter === cat
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredAssets.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      No uploaded files found for this filter.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {filteredAssets.map((asset) => (
                        <div
                          key={asset.id}
                          className="rounded-2xl border border-slate-200/90 bg-white p-3 flex items-start gap-3 shadow-2xs"
                        >
                          <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {asset.isPrivateStorage ? (
                              <div className="flex flex-col items-center justify-center text-amber-600">
                                <Lock className="w-4 h-4" />
                                <span className="text-[8px] font-black uppercase mt-0.5">Private</span>
                              </div>
                            ) : asset.isValidUrl ? (
                              <img
                                src={asset.url}
                                alt={asset.label}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none'
                                }}
                              />
                            ) : (
                              <ImageIcon className="w-5 h-5 text-slate-400" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <div className="flex items-center gap-1">
                                <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[9px] font-bold px-1.5 py-0">
                                  {asset.category}
                                </Badge>
                                {VISIBILITY_LABELS[asset.visibility] && (
                                  <Badge className={`${VISIBILITY_LABELS[asset.visibility].cls} text-[9px] font-bold px-1.5 py-0`}>
                                    {VISIBILITY_LABELS[asset.visibility].label}
                                  </Badge>
                                )}
                              </div>
                              <span className="text-[9.5px] font-mono text-slate-400">
                                {asset.mimeType}{asset.fileSize ? ` • ${formatFileSize(asset.fileSize)}` : ''}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-900 truncate">{asset.label}</p>
                            <p className="text-[10px] font-mono text-slate-400 truncate" title={asset.storagePath}>
                              {asset.storageProvider || 'cloudinary'}: {asset.storagePath}
                            </p>
                            <p className="text-[10px] text-slate-400">{formatTimestamp(asset.uploadedAt)}</p>

                            <div className="flex items-center gap-1.5 pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={!asset.isValidUrl || resolvingAssetId === asset.id}
                                onClick={() => handlePreviewAsset(asset)}
                                className="h-7 px-2 rounded-lg text-[10px] font-bold cursor-pointer"
                              >
                                {resolvingAssetId === asset.id ? (
                                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                ) : (
                                  <Eye className="w-3 h-3 mr-1" />
                                )}
                                Preview
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={!asset.isValidUrl}
                                onClick={() => handleDownloadAsset(asset)}
                                className="h-7 px-2 rounded-lg text-[10px] font-bold cursor-pointer"
                              >
                                <Download className="w-3 h-3 mr-1" />
                                Download
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {historicalReplacements.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Replaced / Deleted Asset History ({historicalReplacements.length})
                      </p>
                      {historicalReplacements.map((hist) => (
                        <div key={hist.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span className="truncate">
                            <span className="font-bold text-slate-800">{hist.category}</span> — {hist.originalFilename}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                            {hist.verificationStatus} • {formatTimestamp(hist.replacedAt || hist.uploadedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <Separator />

                {/* 6. Subscription & Payments */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Subscription &amp; Payments ({subs.length})</span>
                  </h3>
                  {subs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                      No subscription records yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {subs.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {s.plan_name || 'Plan'} • ₹{Number(s.price || 0).toLocaleString('en-IN')}
                            </p>
                            <p className="text-[10.5px] text-slate-500 mt-0.5">
                              UTR: <span className="font-mono font-semibold">{s.utr_number || 'N/A'}</span> •{' '}
                              {formatTimestamp(s.start_date || s.created_at)} → {formatTimestamp(s.end_date)}
                            </p>
                          </div>
                          <Badge className="bg-white border-slate-200 text-slate-700 text-[10px] font-bold">
                            {s.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}

                  {historicalReplacements.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Replaced / Deleted Asset History ({historicalReplacements.length})
                      </p>
                      {historicalReplacements.map((hist) => (
                        <div key={hist.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span className="truncate">
                            <span className="font-bold text-slate-800">{hist.category}</span> — {hist.originalFilename}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                            {hist.verificationStatus} • {formatTimestamp(hist.replacedAt || hist.uploadedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 7. Verification History */}
                <section className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Verification History ({verifs.length})</span>
                  </h3>
                  {verifs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                      No payment verification submissions yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {verifs.map((v) => (
                        <div
                          key={v.id}
                          className="rounded-xl border border-slate-200/90 bg-white p-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              UTR #{v.utr_number || 'N/A'} • ₹{Number(v.amount || 0).toLocaleString('en-IN')}
                            </p>
                            <p className="text-[10.5px] text-slate-500 mt-0.5">
                              {v.plan_name || 'Plan'} • Submitted {formatTimestamp(v.created_at)}
                              {v.rejection_reason ? ` • Reason: ${v.rejection_reason}` : ''}
                            </p>
                            {v.payment_proof_url ? (
                              parsePrivateStorageRef(v.payment_proof_url) ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePreviewAsset({
                                      id: `verif-proof-${v.id}`,
                                      label: `UTR #${v.utr_number || 'N/A'} Proof`,
                                      isValidUrl: true,
                                      isPrivateStorage: true,
                                      storageRef: v.payment_proof_url,
                                      mimeType: 'image/jpeg',
                                      originalFilename: `utr-${v.utr_number || v.id}.jpg`,
                                      storagePath: parsePrivateStorageRef(v.payment_proof_url).storagePath,
                                      storageBucket: parsePrivateStorageRef(v.payment_proof_url).bucket,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-indigo-600 hover:underline mt-1 cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  Preview Private Payment Proof
                                </button>
                              ) : (
                                <a
                                  href={v.payment_proof_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-indigo-600 hover:underline mt-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  View Attached Payment Proof
                                </a>
                              )
                            ) : (
                              <p className="text-[10px] text-slate-400 mt-1">
                                Payment Screenshot: Not provided (Optional)
                              </p>
                            )}
                          </div>
                          <Badge
                            className={
                              String(v.status || '').toUpperCase() === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold'
                                : String(v.status || '').toUpperCase() === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200 text-[10px] font-bold'
                                : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold'
                            }
                          >
                            {v.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}

                  {historicalReplacements.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Replaced / Deleted Asset History ({historicalReplacements.length})
                      </p>
                      {historicalReplacements.map((hist) => (
                        <div key={hist.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span className="truncate">
                            <span className="font-bold text-slate-800">{hist.category}</span> — {hist.originalFilename}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                            {hist.verificationStatus} • {formatTimestamp(hist.replacedAt || hist.uploadedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      {/* Asset Preview Lightbox (nested Radix Dialog to avoid Sheet pointer-events lock) */}
      <Dialog
        open={Boolean(previewAsset)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewAsset(null)
        }}
      >
        <DialogContent className="sm:max-w-xl p-0 rounded-3xl overflow-hidden bg-white border border-slate-200 shadow-2xl z-[120]">
          {previewAsset && (
            <>
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 pr-12">
                <div className="min-w-0">
                  <DialogTitle className="text-sm font-black text-slate-900 truncate">
                    {previewAsset.label}
                  </DialogTitle>
                  <DialogDescription className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                    {previewAsset.storagePath}
                  </DialogDescription>
                </div>
              </div>
              <div className="p-4 bg-slate-50 flex items-center justify-center max-h-[65vh] overflow-auto">
                {previewAsset.mimeType === 'application/pdf' ? (
                  <iframe
                    src={previewAsset.resolvedUrl || previewAsset.url}
                    title={previewAsset.label}
                    className="w-full h-[55vh] rounded-xl border border-slate-200 bg-white"
                  />
                ) : (
                  <img
                    src={previewAsset.resolvedUrl || previewAsset.url}
                    alt={previewAsset.label}
                    className="max-h-[55vh] w-auto rounded-xl object-contain"
                    onError={() => {
                      if (previewAsset.isPrivateStorage && !previewAsset.refreshedOnce) {
                        handlePreviewAsset(previewAsset, { forceRefresh: true })
                      }
                    }}
                  />
                )}
              </div>
              <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                {previewAsset.isPrivateStorage && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePreviewAsset(previewAsset, { forceRefresh: true })}
                    className="rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Refresh Signed URL
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(previewAsset.resolvedUrl || previewAsset.url, '_blank', 'noopener,noreferrer')}
                  className="rounded-xl text-xs font-bold cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Open Original
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleDownloadAsset(previewAsset)}
                  className="rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
