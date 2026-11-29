import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, Link } from 'react-router-dom'
import { 
  Building2, 
  Mail, 
  Lock, 
  ArrowRight, 
  CheckCircle, 
  ChefHat,
  Users,
  MapPin,
  ChevronRight,
  Loader2,
  ShieldCheck,
  Sparkles
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import Logo from '@/components/ui/Logo'
import { supabase } from '@/lib/supabase'

const RESTAURANT_TYPES = ['Fine Dining', 'Quick Service', 'Bar & Lounge', 'Cafe']

const getSafeAuthErrorMessage = (err) => {
  const msg = String(err?.message || '').trim()
  if (!msg) return 'Unable to complete registration right now. Please try again.'
  if (/failed to fetch|network|fetch/i.test(msg)) {
    return 'Network error while connecting to authentication server. Please check your connection and try again.'
  }
  if (/already registered|already exists|user already/i.test(msg)) {
    return 'An account with this email already exists. Please sign in instead.'
  }
  return msg
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    businessName: '',
    email: '',
    password: '',
    restaurantType: 'Fine Dining'
  })

  const [isInitializing, setIsInitializing] = useState(false)
  const [initStatus, setInitStatus] = useState('')
  const [error, setError] = useState(null)
  const [confirmationEmail, setConfirmationEmail] = useState('')

  const calculateStrength = (pass) => {
    let score = 0;
    if (pass.length > 5) score += 33;
    if (pass.length > 8) score += 33;
    if (/[A-Z]/.test(pass) && /[0-9]/.test(pass)) score += 34;
    return score;
  }
  
  const strength = calculateStrength(formData.password)

  const handleNextStep = () => {
    const cleanBusinessName = formData.businessName.trim()
    const cleanEmail = formData.email.trim().toLowerCase()
    if (!cleanBusinessName || !cleanEmail) {
      setError('Please enter your business name and email address to continue.')
      return
    }
    setError(null)
    setStep(2)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const cleanBusinessName = formData.businessName.trim()
    const cleanEmail = formData.email.trim().toLowerCase()
    const selectedType = RESTAURANT_TYPES.includes(formData.restaurantType)
      ? formData.restaurantType
      : 'Fine Dining'

    if (!cleanBusinessName || !cleanEmail || (step === 2 && !formData.password)) {
      setError('Please complete all fields to initialize your system.')
      return
    }

    if (step === 1) {
      handleNextStep()
      return
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setIsInitializing(true)
    setError(null)
    setInitStatus('Creating your merchant account...')

    try {
      // Ensure any previous merchant session is cleared before registering a new account
      try {
        sessionStorage.removeItem('servora_restaurant_id')
        await supabase.auth.signOut()
      } catch {
        // ignore signOut failure if no active session
      }

      // ── Real Supabase Auth ──
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: formData.password,
        options: {
          data: {
            business_name: cleanBusinessName,
            restaurant_type: selectedType
          }
        }
      })

      if (signUpError) {
        setError(getSafeAuthErrorMessage(signUpError))
        return
      }

      if (!data?.user) {
        setError('Account creation did not return a valid user. Please try again.')
        return
      }

      // When email confirmation is enabled, Supabase returns identities: [] for duplicate emails
      if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Please sign in instead.')
        return
      }

      // If Supabase Email Confirmation is enabled, signUp returns a user with session=null.
      // Do not attempt anon DB inserts under hardened RLS; prompt user to confirm their email first.
      if (!data.session) {
        setConfirmationEmail(cleanEmail)
        return
      }

      setInitStatus('Provisioning your restaurant workspace...')

      // Ensure the merchant restaurant row exists under the authenticated user's owner_id
      let { data: restaurant, error: ownerLookupErr } = await supabase
        .from('restaurants')
        .select('*')
        .eq('owner_id', data.user.id)
        .maybeSingle()

      if (ownerLookupErr) {
        setError('Account created, but workspace lookup failed. Please sign in to continue.')
        return
      }

      if (!restaurant) {
        const { data: restByEmail, error: emailLookupErr } = await supabase
          .from('restaurants')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle()

        if (!emailLookupErr && restByEmail && (!restByEmail.owner_id || restByEmail.owner_id === data.user.id)) {
          restaurant = restByEmail
        }
      }

      if (!restaurant?.id) {
        const { data: insertedRest, error: insertRestErr } = await supabase
          .from('restaurants')
          .insert({
            owner_id: data.user.id,
            business_name: cleanBusinessName || 'Servora Merchant',
            email: cleanEmail,
            status: 'Pending',
            created_at: new Date().toISOString()
          })
          .select('*')
          .maybeSingle()

        if (insertRestErr || !insertedRest?.id) {
          setError(
            insertRestErr?.message ||
              'Account created, but workspace provisioning failed. Please sign in to continue.'
          )
          return
        }
        restaurant = insertedRest
      } else if (!restaurant.owner_id) {
        const { error: bindErr } = await supabase
          .from('restaurants')
          .update({ owner_id: data.user.id })
          .eq('id', restaurant.id)

        if (bindErr) {
          setError('Account created, but workspace ownership binding failed. Please sign in to continue.')
          return
        }
      }

      const restId = restaurant.id
      try {
        sessionStorage.setItem('servora_restaurant_id', restId)
        sessionStorage.setItem(`servora_uuid_${cleanEmail}`, restId)
      } catch {
        // ignore storage failure
      }

      // Always move newly registered merchants to Plan Selection (/pricing),
      // where selecting a plan opens the UPI Payment & UTR Verification flow directly.
      navigate('/pricing')
    } catch (err) {
      setError(getSafeAuthErrorMessage(err))
    } finally {
      setIsInitializing(false)
    }
  }



  return (
    <div className="min-h-screen bg-slate-950 lg:bg-white flex flex-col lg:flex-row overflow-x-hidden font-sans">
      <Helmet>
        <title>Sign Up | Servora</title>
        <meta name="description" content="Create your Servora account and transform your restaurant operations with digital menus and KDS." />
      </Helmet>

      {/* ─── Mobile & Tablet Top Brand Banner (<lg) ──────────────── */}
      <div className="lg:hidden bg-slate-950 text-white px-5 sm:px-8 pt-6 pb-10 relative overflow-hidden shrink-0">
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-blue-600 rounded-full blur-3xl opacity-25 pointer-events-none" />
        <div className="relative z-10 max-w-lg mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link to="/">
              <Logo showText={true} iconSize={32} className="text-white" />
            </Link>
            <Badge className="bg-blue-500 text-white border-none px-3 py-1 font-black uppercase tracking-widest text-[10px]">
              Step {step} of 2
            </Badge>
          </div>
          <div className="space-y-1.5 pt-1">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
              Build your digital <span className="text-blue-400">Empire.</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium leading-relaxed">
              Launch contactless QR menus, live Kitchen Display System (KDS), and 0%-commission direct ordering.
            </p>
          </div>
        </div>
      </div>

      {/* ─── Left Column: Visuals (Desktop >=lg) ─────────────────── */}
      <div className="hidden lg:flex lg:w-5/12 xl:w-1/2 bg-slate-950 relative p-10 xl:p-16 2xl:p-20 flex-col justify-between overflow-hidden">
         <div className="absolute top-0 right-0 w-full h-full">
            <div className="absolute top-[-10%] right-[-10%] w-[80%] h-[80%] bg-blue-600 rounded-full blur-[150px] opacity-20" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[60%] h-[60%] bg-indigo-600 rounded-full blur-[150px] opacity-10" />
         </div>

         <div className="relative z-10">
            <Link to="/">
               <Logo showText={true} iconSize={40} className="text-white" />
            </Link>
         </div>

         <div className="relative z-10 space-y-10 xl:space-y-12 my-auto py-8">
            <div className="space-y-5">
               <Badge className="bg-blue-500 text-white border-none px-4 py-1.5 font-black uppercase tracking-widest text-[10px]">Merchant Protocol v2.4</Badge>
               <h1 className="text-4xl xl:text-5xl font-black text-white tracking-tightest leading-[1.1]">
                  Build your <br/> digital <span className="text-blue-500">Empire.</span>
               </h1>
               <p className="text-base xl:text-xl text-slate-400 font-medium max-w-md leading-relaxed tracking-tighter">
                  Join 2,400+ world-class dining establishments optimizing their floor with Servora's neural engine.
               </p>
            </div>

            <div className="space-y-4 xl:space-y-6">
               {[
                  { icon: CheckCircle, text: 'Real-time kitchen synchronization' },
                  { icon: CheckCircle, text: 'Neural menu optimization' },
                  { icon: CheckCircle, text: 'Architect-grade analytics' }
               ].map((item, i) => (
                  <div key={i} className="flex items-center gap-4 text-white/80">
                     <item.icon className="w-5 h-5 xl:w-6 xl:h-6 text-blue-500 shrink-0" />
                     <span className="font-bold tracking-tight text-base xl:text-lg">{item.text}</span>
                  </div>
               ))}
            </div>
         </div>

         <div className="relative z-10 pt-8 xl:pt-12 border-t border-white/10 flex items-center justify-between gap-4">
            <div className="flex -space-x-3">
               {[1,2,3,4].map(i => (
                  <div key={i} className="w-10 h-10 rounded-full border-2 border-slate-950 bg-slate-800" />
               ))}
               <div className="w-10 h-10 rounded-full border-2 border-slate-950 bg-blue-600 flex items-center justify-center text-[10px] font-black text-white">+2k</div>
            </div>
            <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Global Merchant Network</p>
         </div>
      </div>

      {/* ─── Right Column: Form ──────────────────────────────────── */}
      {/* ─── Initialization Overlay (Servora Light System Theme) ── */}
      <AnimatePresence>
         {isInitializing && (
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 z-100 bg-[#F4F7FB] flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden"
            >
               {/* Subtle Light System Aura & Dot Grid */}
               <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(59,75,255,0.10),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(99,91,255,0.08),transparent_50%)]" />
               <div className="pointer-events-none absolute inset-0 opacity-45" style={{ backgroundImage: 'radial-gradient(rgba(15,23,42,0.07) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

               <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className="relative w-full max-w-lg"
               >
                  <Card className="rounded-3xl border border-slate-200/90 bg-white text-[#090D1F] shadow-[0_24px_64px_-18px_rgba(9,13,31,0.12)] overflow-hidden">
                     <CardContent className="p-7 sm:p-9 space-y-7">
                        {/* Top Brand + Orbital Ring */}
                        <div className="flex flex-col items-center text-center space-y-4">
                           <div className="relative flex items-center justify-center">
                              <div className="absolute -inset-4 rounded-full bg-[#3B4BFF]/15 blur-xl animate-pulse" />
                              <div className="w-20 h-20 rounded-full border-2 border-indigo-100 border-t-[#3B4BFF] animate-spin" />
                              <div className="absolute w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3B4BFF] to-[#635BFF] shadow-lg shadow-indigo-500/30 flex items-center justify-center">
                                 <Logo showText={false} iconSize={30} />
                              </div>
                           </div>

                           <Badge className="bg-indigo-50 text-[#3B4BFF] border border-indigo-200/80 font-extrabold text-[10px] uppercase tracking-[0.18em] px-3.5 py-1 rounded-full inline-flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3" /> Launching Workspace
                           </Badge>

                           <div className="space-y-1.5">
                              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#090D1F]">
                                 {formData.businessName ? `Preparing ${formData.businessName}` : 'Setting Up Your Restaurant'}
                              </h3>
                              <p className="text-xs sm:text-sm font-medium text-slate-500 min-h-5">
                                 {initStatus || 'Provisioning your digital menu, KDS & GST engine...'}
                              </p>
                           </div>
                        </div>

                        {/* 3-Card Light Bento Pipeline */}
                        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                           <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-3 text-center space-y-1.5">
                              <CheckCircle className="w-4 h-4 text-emerald-600 mx-auto" />
                              <p className="text-[11px] font-bold text-[#090D1F] leading-tight">Auth</p>
                              <p className="text-[10px] font-bold text-emerald-700">Verified</p>
                           </div>
                           <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-3 text-center space-y-1.5 ring-1 ring-[#3B4BFF]/15">
                              <Loader2 className="w-4 h-4 text-[#3B4BFF] animate-spin mx-auto" />
                              <p className="text-[11px] font-bold text-[#090D1F] leading-tight">Cloud DB</p>
                              <p className="text-[10px] font-bold text-[#3B4BFF]">Provisioning</p>
                           </div>
                           <div className="rounded-2xl bg-[#F4F7FB] border border-slate-200/90 p-3 text-center space-y-1.5">
                              <ChefHat className="w-4 h-4 text-slate-400 mx-auto" />
                              <p className="text-[11px] font-bold text-slate-600 leading-tight">QR &amp; KDS</p>
                              <p className="text-[10px] font-medium text-slate-400">Queued</p>
                           </div>
                        </div>

                        {/* Shimmer Progress Bar + Security Footer */}
                        <div className="space-y-3">
                           <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <motion.div
                                 initial={{ x: '-55%' }}
                                 animate={{ x: '115%' }}
                                 transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}
                                 className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#3B4BFF] via-[#635BFF] to-emerald-500"
                              />
                           </div>
                           <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                              <span className="inline-flex items-center gap-1.5">
                                 <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                                 <span>256-bit Tenant Isolation</span>
                              </span>
                              <span className="text-[#090D1F] font-bold">Servora Cloud OS</span>
                           </div>
                        </div>
                     </CardContent>
                  </Card>
               </motion.div>
            </motion.div>
         )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col items-center justify-start sm:justify-center px-5 py-7 sm:px-10 sm:py-12 lg:p-12 xl:p-20 bg-white rounded-t-3xl lg:rounded-none -mt-4 lg:mt-0 relative z-10">
         <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md sm:max-w-lg lg:max-w-md space-y-7 sm:space-y-8"
         >
            <div className="space-y-1.5">
               <h2 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tightest">Initialize Merchant.</h2>
               <p className="text-sm sm:text-base text-slate-500 font-medium">
                  {confirmationEmail
                    ? 'Email Verification Required'
                    : `Step ${step} of 2: Create your restaurant environment`}
               </p>
            </div>

            {confirmationEmail ? (
               <div className="p-6 rounded-3xl bg-blue-50/70 border border-blue-100 space-y-5">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/20">
                     <Mail className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                     <h3 className="text-xl font-black text-slate-950 tracking-tight">Check your inbox to confirm your email</h3>
                     <p className="text-sm text-slate-600 font-medium leading-relaxed">
                        We sent a verification link to <span className="font-bold text-slate-950">{confirmationEmail}</span>. Click the confirmation link in that email first, then sign in to finish selecting your plan and launching your restaurant dashboard.
                     </p>
                  </div>
                  <Button
                     type="button"
                     onClick={() => navigate('/login')}
                     className="w-full h-14 rounded-2xl bg-slate-950 hover:bg-slate-900 text-white font-black uppercase tracking-widest text-xs shadow-xl flex items-center justify-center gap-2"
                  >
                     Continue to Sign In
                     <ArrowRight className="w-4 h-4" />
                  </Button>
               </div>
            ) : (
            <>
            {error && (
               <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100/50 text-rose-600 flex items-start gap-3">
                  <span className="w-5 h-5 mt-0.5.5 flex items-center justify-center rounded-full bg-rose-100 text-[10px] font-black shrink-0">!</span>
                  <p className="text-sm font-bold tracking-tight leading-relaxed">{error}</p>
               </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
               {step === 1 ? (
                  <div className="space-y-4 sm:space-y-5">
                     <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Business Name</label>
                        <div className="relative group">
                           <Building2 className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-hover:text-blue-500 transition-colors" />
                           <Input 
                              required
                              value={formData.businessName}
                              onChange={(e) => setFormData({...formData, businessName: e.target.value})}
                              className="h-13 sm:h-14 pl-12 sm:pl-14 rounded-2xl bg-slate-50 border-slate-100 hover:border-slate-200 transition-all font-bold placeholder:text-slate-300" 
                              placeholder="e.g. Nocturne Bistro & Grill" 
                           />
                        </div>
                     </div>

                     <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Email Address</label>
                        <div className="relative group">
                           <Mail className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-hover:text-blue-500 transition-colors" />
                           <Input 
                              required
                              type="email"
                              value={formData.email}
                              onChange={(e) => setFormData({...formData, email: e.target.value})}
                              className="h-13 sm:h-14 pl-12 sm:pl-14 rounded-2xl bg-slate-50 border-slate-100 hover:border-slate-200 transition-all font-bold placeholder:text-slate-300" 
                              placeholder="owner@restaurant.com" 
                           />
                        </div>
                     </div>

                     <Button 
                        type="button"
                        onClick={handleNextStep}
                        className="w-full h-13 sm:h-14 rounded-2xl bg-slate-950 text-white font-black uppercase tracking-widest text-sm shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3 group cursor-pointer"
                     >
                        Next Configuration
                        <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                     </Button>
                  </div>
               ) : (
                  <div className="space-y-4 sm:space-y-5">
                     <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Secure Password</label>
                        <div className="relative group">
                           <Lock className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-hover:text-blue-500 transition-colors" />
                           <Input 
                              required
                              type="password"
                              value={formData.password}
                              onChange={(e) => setFormData({...formData, password: e.target.value})}
                              className="h-13 sm:h-14 pl-12 sm:pl-14 rounded-2xl bg-slate-50 border-slate-100 hover:border-slate-200 transition-all font-bold placeholder:text-slate-300" 
                              placeholder="••••••••••••" 
                           />
                        </div>
                        {formData.password.length > 0 && (
                          <motion.div 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="pt-2 space-y-1.5 overflow-hidden"
                          >
                            <div className="flex justify-between items-center text-xs font-bold px-1">
                              <span className="text-slate-400 uppercase tracking-wider text-[10px]">Password strength</span>
                              <span className={strength < 50 ? 'text-orange-500' : strength < 100 ? 'text-blue-500' : 'text-emerald-500'}>
                                {strength < 50 ? 'Weak' : strength < 100 ? 'Good' : 'Strong'}
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                               <div 
                                 className={`h-full transition-all ${strength < 50 ? 'bg-orange-500' : strength < 100 ? 'bg-blue-500' : 'bg-emerald-500'}`}
                                 style={{ width: `${strength}%` }}
                               />
                            </div>
                          </motion.div>
                        )}
                     </div>

                     <div className="grid grid-cols-2 gap-3 sm:gap-4">
                        {RESTAURANT_TYPES.map(type => (
                           <button
                              key={type}
                              type="button"
                              onClick={() => setFormData({...formData, restaurantType: type})}
                              className={`p-4 sm:p-5 rounded-2xl border-2 transition-all text-left space-y-2 cursor-pointer ${
                                 formData.restaurantType === type 
                                 ? 'border-blue-600 bg-blue-50/50 shadow-inner' 
                                 : 'border-slate-100 bg-slate-50 hover:border-slate-200'
                              }`}
                           >
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${formData.restaurantType === type ? 'bg-blue-600 text-white' : 'bg-white text-slate-400'}`}>
                                 <ChefHat className="w-4 h-4" />
                              </div>
                              <p className={`text-xs font-black uppercase tracking-tight ${formData.restaurantType === type ? 'text-blue-900' : 'text-slate-500'}`}>{type}</p>
                           </button>
                        ))}
                     </div>

                     <div className="flex gap-3 sm:gap-4">
                        <Button 
                           type="button"
                           variant="outline"
                           onClick={() => setStep(1)}
                           className="flex-1 h-13 sm:h-14 rounded-2xl border-slate-200 font-black uppercase tracking-widest text-xs cursor-pointer"
                        >
                           Back
                        </Button>
                        <Button 
                           type="submit"
                           disabled={isInitializing}
                           className="flex-2 h-13 sm:h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-xs sm:text-sm shadow-xl shadow-blue-600/20 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                           {isInitializing ? 'Processing...' : 'Initialize System'}
                        </Button>
                     </div>
                  </div>
               )}
            </form>
            </>
            )}

            <div className="pt-6 sm:pt-8 border-t border-slate-100 text-center space-y-3">
               <p className="text-slate-500 font-bold text-sm tracking-tight">
                  Already managing with Servora? <Link to="/login" className="text-blue-600 hover:underline">Sign In</Link>
               </p>
               <p className="text-[10px] text-slate-400 font-bold leading-relaxed px-2 sm:px-6">
                  By initializing system, you agree to our <span className="underline">Terms of Service</span> and acknowledge <span className="underline">Neural Data Processing Protocols</span>.
               </p>
            </div>
         </motion.div>
      </div>
   </div>
  )
}
