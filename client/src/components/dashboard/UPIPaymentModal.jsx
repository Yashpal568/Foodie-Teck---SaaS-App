import { useState, useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { motion } from 'framer-motion'
import { 
  Copy, 
  Check, 
  Clock, 
  Upload,
  X,
  Image as ImageIcon
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { triggerPushNotification } from '@/lib/pushNotifications'
import { recordPendingPayment } from '@/lib/adminDataService'
import { validateImageAsset } from '@/services/cloudinary.service'
import { uploadPrivateDocument, cleanupOrphanedUpload, PRIVATE_BUCKETS } from '@/services/privateStorage.service'

export default function UPIPaymentModal({ 
  open, 
  onOpenChange, 
  planName = 'All-in-One Unlimited', 
  amount = 2100, 
  restaurantId, 
  merchantEmail, 
  merchantName,
  onPaymentSubmitted 
}) {
  const [utrNumber, setUtrNumber] = useState('')
  const [copiedUpi, setCopiedUpi] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [generatedQR, setGeneratedQR] = useState('')
  const [proofFile, setProofFile] = useState(null)
  const [proofPreview, setProofPreview] = useState('')
  const proofInputRef = useRef(null)

  const upiId = import.meta.env.VITE_PLATFORM_UPI_ID || 'yash38687-1@oksbi'
  const payeeName = 'Servora Platform'

  useEffect(() => {
    if (!open) {
      setUtrNumber('')
      setSubmitted(false)
      setProofFile(null)
      setProofPreview('')
      if (proofInputRef.current) proofInputRef.current.value = ''
    }
  }, [open])

  useEffect(() => {
    const upiURI = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(payeeName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Servora Plan ${planName}`)}`
    QRCode.toDataURL(upiURI, {
       width: 320,
       margin: 2,
       color: {
          dark: '#0f172a',
          light: '#ffffff'
       }
    })
    .then(url => setGeneratedQR(url))
    .catch(err => console.warn('Failed to generate dynamic UPI QR:', err))
  }, [upiId, payeeName, amount, planName])

  const copyUPI = () => {
    navigator.clipboard.writeText(upiId)
    setCopiedUpi(true)
    toast.success('UPI ID Copied', { description: upiId })
    setTimeout(() => setCopiedUpi(false), 2000)
  }

  const handleProofSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      validateImageAsset(file)
      setProofFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        if (typeof reader.result === 'string') setProofPreview(reader.result)
      }
      reader.readAsDataURL(file)
    } catch (err) {
      toast.error('Invalid Payment Proof', { description: err.message })
    }
  }

  const clearProofFile = () => {
    setProofFile(null)
    setProofPreview('')
    if (proofInputRef.current) proofInputRef.current.value = ''
  }

  const handleSubmitPayment = async (e) => {
    e.preventDefault()
    const cleanedUTR = utrNumber.trim().toUpperCase()
    
    if (!/^[A-Z0-9]{10,22}$/.test(cleanedUTR)) {
       toast.error('Invalid Transaction Number', { description: 'Please enter a valid 10–22 character alphanumeric UTR / Reference Number.' })
       return
    }

    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(restaurantId || ''))
    if (!isUUID) {
       toast.error('Authentication Required', { description: 'Please sign in as a verified restaurant owner before submitting a payment verification.' })
       return
    }

    let uploadedProofMeta = null
    try {
       setIsSubmitting(true)

       const { data: { user } } = await supabase.auth.getUser()
       if (!user) {
          throw new Error('Active authenticated merchant session required to submit payment.')
       }

       const subPayload = {
          restaurant_id: restaurantId,
          plan_name: planName,
          price: amount,
          status: 'PENDING_APPROVAL',
          utr_number: cleanedUTR,
          start_date: new Date().toISOString()
       }

       // 1. Authoritative Supabase DB sync (merchants can INSERT pending subscriptions; Admin activates on approval)
       const { data: existingSub, error: subFetchErr } = await supabase
          .from('subscriptions')
          .select('id, status')
          .eq('restaurant_id', restaurantId)
          .limit(1)
          .maybeSingle()

       if (subFetchErr) throw subFetchErr

       if (!existingSub?.id) {
          const { error: subInsertErr } = await supabase
             .from('subscriptions')
             .insert(subPayload)
          if (subInsertErr) throw subInsertErr
       }

       // 2. Upload optional payment proof screenshot to private Supabase Storage (never auto-approves payment)
       let paymentProofUrl = ''
       if (proofFile) {
          uploadedProofMeta = await uploadPrivateDocument({
             fileOrBase64: proofFile,
             bucket: PRIVATE_BUCKETS.PAYMENT_PROOF,
             restaurantId,
             category: 'Payment Proof',
             originalFilename: proofFile.name,
             mimeType: proofFile.type,
             fileSize: proofFile.size,
             relatedEntityId: cleanedUTR,
          })
          if (uploadedProofMeta?.storageRef) {
             paymentProofUrl = uploadedProofMeta.storageRef
          }
       }

       // 3. Real-Time Admin Queue Sync
       const effectiveEmail = (merchantEmail && merchantEmail.includes('@'))
          ? merchantEmail
          : user.email

       await recordPendingPayment({
          restaurantId,
          merchantName: merchantName || 'Servora Merchant',
          merchantEmail: effectiveEmail,
          planName,
          amount,
          utrNumber: cleanedUTR,
          paymentProofUrl
       })

       await supabase.from('audit_logs').insert({
          restaurant_id: restaurantId,
          action: `Payment Submitted: UTR #${cleanedUTR} (${planName} - ₹${amount})`,
          actor: effectiveEmail || 'Merchant User',
          severity: 'SECURITY',
          type: 'PAYMENT_SUBMITTED'
       }).then(({ error }) => {
          if (error) console.warn('Audit log write warning:', error.message)
       })

       setSubmitted(true)
       
       triggerPushNotification({
          title: '💳 Payment Request Submitted',
          body: `UTR #${cleanedUTR} registered. Waiting for Admin verification.`,
          sound: true
       })

       toast.success('Payment Request Submitted', {
          description: `UTR #${cleanedUTR} registered. Waiting for Admin verification.`
       })

       if (onPaymentSubmitted) onPaymentSubmitted(cleanedUTR)
    } catch (err) {
       if (uploadedProofMeta) {
          await cleanupOrphanedUpload({
             bucket: uploadedProofMeta.bucket,
             storagePath: uploadedProofMeta.storagePath,
             restaurantId,
             category: 'Payment Proof',
             storageRef: uploadedProofMeta.storageRef,
          })
       }
       console.error('Payment submission failed:', err)
       const msg = String(err?.message || '').includes('idx_payment_verifications_utr_unique')
         ? 'This UTR reference number has already been submitted.'
         : (err?.message || 'Unable to submit payment request.')
       toast.error('Submission Failed', { description: msg })
    } finally {
       setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent overlayClassName="z-[110]" className="w-[calc(100vw-1.5rem)] sm:max-w-[430px] max-h-[calc(100vh-110px)] overflow-y-auto !top-[calc(50%+24px)] rounded-3xl p-4 sm:p-5 gap-2.5 bg-white text-slate-950 border-slate-200/80 shadow-2xl font-sans z-[120]">
        
        <DialogHeader className="space-y-1 text-left">
           <div className="flex items-center justify-between gap-2">
              <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-mono font-black uppercase tracking-wider px-2.5 py-0.5">
                 Servora Secure Payment
              </Badge>
              <Badge variant="outline" className="text-slate-600 border-slate-200 font-mono text-[10px]">
                 {planName} &bull; ₹{amount.toLocaleString('en-IN')}
              </Badge>
           </div>
           <DialogTitle className="text-lg sm:text-xl font-black text-slate-950 tracking-tight leading-tight pt-1">
              UPI QR Code &amp; Verification
           </DialogTitle>
           <DialogDescription className="text-[11px] font-semibold text-slate-500 leading-snug">
              Pay via any UPI app &amp; submit your 12-digit reference number
           </DialogDescription>
        </DialogHeader>

        {submitted ? (
           <motion.div 
             initial={{ opacity: 0, scale: 0.9 }} 
             animate={{ opacity: 1, scale: 1 }} 
             className="py-8 text-center space-y-6"
           >
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/10">
                 <Clock className="w-8 h-8 animate-spin" />
              </div>
              <div className="space-y-2">
                 <h3 className="text-xl font-black text-slate-950 tracking-tight">Payment Verification Pending</h3>
                 <p className="text-xs text-slate-500 font-medium max-w-sm mx-auto leading-relaxed">
                    Your UTR transaction number <span className="font-mono font-black text-slate-900 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">{utrNumber}</span> has been submitted to the Admin team. Once verified, your subscription will activate automatically!
                 </p>
              </div>
              <Button 
                onClick={() => onOpenChange(false)} 
                className="rounded-2xl h-12 px-8 font-black text-xs uppercase tracking-widest bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl shadow-indigo-600/20"
              >
                 Return to Console
              </Button>
           </motion.div>
        ) : (
           <form onSubmit={handleSubmitPayment} className="space-y-2.5 pt-0.5">
              
              {/* QR Code & Payee Display Card */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-center space-y-2 shadow-2xs relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
                 
                 {/* Dynamic & Scannable UPI QR Image */}
                 <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm inline-block mx-auto relative group">
                    {generatedQR ? (
                       <img 
                         src={generatedQR} 
                         alt="Dynamic UPI Payment QR Code" 
                         className="w-28 h-28 sm:w-32 sm:h-32 object-contain rounded-xl"
                       />
                    ) : (
                       <img 
                         src="/upi_qr.png" 
                         alt="UPI Payment QR Code" 
                         className="w-28 h-28 sm:w-32 sm:h-32 object-contain rounded-xl"
                         onError={(e) => {
                            const target = e.currentTarget;
                            if (target && target.src.endsWith('.png')) {
                               target.src = '/upi_qr.jpg'
                            } else {
                               target.style.display = 'none';
                            }
                         }}
                       />
                    )}
                 </div>

                 {/* Payee Info & Copy UPI ID */}
                 <div className="space-y-1.5">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Payee: <span className="text-slate-950 font-black">Yash</span></p>
                    
                    <div 
                      onClick={copyUPI}
                      className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-[11px] font-mono font-black text-indigo-700 cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/50 transition-all shadow-2xs group"
                    >
                       <span>{upiId}</span>
                       {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />}
                    </div>
                 </div>
              </div>

              {/* Transaction Number Input */}
              <div className="space-y-1.5">
                 <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-0.5 flex items-center justify-between">
                    <span>12-Digit UTR / Transaction Reference No.</span>
                    <span className="text-indigo-600 font-bold">Required</span>
                 </label>
                 <input 
                   type="text"
                   required
                   value={utrNumber}
                   onChange={(e) => setUtrNumber(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                   placeholder="e.g. 202688991234 or UTR Ref No."
                   className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 rounded-xl px-3.5 font-mono font-bold text-xs text-slate-900 outline-none transition-all placeholder:font-sans placeholder:font-medium placeholder:text-slate-400"
                 />
                 <p className="text-[10px] font-medium text-slate-400 leading-tight ml-0.5">
                    Enter the 12-digit UTR/Reference number from your Google Pay, PhonePe, Paytm, or UPI receipt.
                 </p>
              </div>

              {/* Optional Payment Screenshot Upload */}
              <div className="space-y-1.5">
                 <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-0.5 flex items-center justify-between">
                    <span>Payment Screenshot</span>
                    <span className="text-slate-400 font-semibold normal-case tracking-normal">Optional &mdash; You can skip this</span>
                 </label>
                 <input
                   ref={proofInputRef}
                   type="file"
                   accept="image/jpeg,image/png,image/webp,image/avif"
                   className="hidden"
                   onChange={handleProofSelect}
                 />
                 {proofFile ? (
                   <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60">
                     <div className="flex items-center gap-2.5 min-w-0">
                       {proofPreview ? (
                         <img src={proofPreview} alt="Payment proof preview" className="w-9 h-9 rounded-lg object-cover border border-emerald-200 shrink-0" />
                       ) : (
                         <ImageIcon className="w-5 h-5 text-emerald-600 shrink-0" />
                       )}
                       <div className="min-w-0">
                         <p className="text-xs font-bold text-slate-900 truncate">{proofFile.name}</p>
                         <p className="text-[10px] text-emerald-700 font-semibold">
                           {Math.max(1, Math.round(proofFile.size / 1024))} KB &bull; Attached for Admin Review
                         </p>
                       </div>
                     </div>
                     <button
                       type="button"
                       onClick={clearProofFile}
                       className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                       title="Remove screenshot"
                     >
                       <X className="w-4 h-4" />
                     </button>
                   </div>
                 ) : (
                   <button
                     type="button"
                     onClick={() => proofInputRef.current?.click()}
                     className="w-full h-9 rounded-xl border-2 border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-xs font-bold text-slate-600 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                   >
                     <Upload className="w-3.5 h-3.5 text-indigo-500" />
                     <span>Attach UPI Payment Screenshot (Optional)</span>
                   </button>
                 )}
              </div>

              <DialogFooter className="gap-2 pt-0.5">
                 <Button 
                   type="button" 
                   variant="ghost" 
                   onClick={() => onOpenChange(false)}
                   className="rounded-xl h-9 text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-950 hover:bg-slate-100 cursor-pointer"
                 >
                    Cancel
                 </Button>
                 <Button 
                   type="submit" 
                   disabled={isSubmitting || !utrNumber.trim()}
                   className="rounded-xl h-9 px-5 font-bold text-xs uppercase tracking-wider bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer"
                 >
                    {isSubmitting ? 'Submitting...' : 'Submit Payment Request'}
                 </Button>
              </DialogFooter>
           </form>
        )}

      </DialogContent>
    </Dialog>
  )
}
