import { useState, useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, Link } from 'react-router-dom'
import { 
  Mail, 
  Lock, 
  ArrowRight, 
  CheckCircle, 
  ShieldCheck, 
  Zap,
  LayoutDashboard
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import Logo from '@/components/ui/Logo'
import { supabase } from '@/lib/supabase'
import { clearLegacyMerchantStorage } from '@/lib/merchantAuth'

export default function LoginPage() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })

  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [authStep, setAuthStep] = useState('Verifying merchant credentials...')
  const [error, setError] = useState(null)

  // 🔒 Auto-forward only if user has a valid Supabase Auth session AND verified owned restaurant
  useEffect(() => {
    let active = true
    clearLegacyMerchantStorage()

    async function checkExistingAuth() {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (!active || userError || !user) return

        const { data: ownedRest } = await supabase
          .from('restaurants')
          .select('id')
          .eq('owner_id', user.id)
          .maybeSingle()

        if (active && ownedRest?.id) {
          navigate(`/console/${ownedRest.id}`, { replace: true })
        }
      } catch {
        // stay on login page when verification fails
      }
    }
    checkExistingAuth()
    return () => {
      active = false
    }
  }, [navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.email || !formData.password) {
      setError('Please provide both email and password.')
      return
    }

    setIsAuthenticating(true)
    setAuthStep('Verifying credentials with authentication server...')
    setError(null)
    clearLegacyMerchantStorage()
    const cleanEmail = formData.email.trim().toLowerCase()

    try {
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: formData.password,
      })

      if (signInError || !authData?.user) {
        setError(signInError?.message || 'Invalid email or password.')
        setIsAuthenticating(false)
        return
      }

      setAuthStep('Locating your authorized restaurant workspace...')

      // 1. Primary lookup by verified auth owner_id
      let { data: restaurant, error: restError } = await supabase
        .from('restaurants')
        .select('id, business_name, email, owner_id')
        .eq('owner_id', authData.user.id)
        .maybeSingle()

      // 2. Legacy transition lookup ONLY after password succeeded: bind unowned matching email row to this verified user
      if (!restaurant && !restError) {
        const { data: byEmail } = await supabase
          .from('restaurants')
          .select('id, business_name, email, owner_id')
          .eq('email', cleanEmail)
          .maybeSingle()

        if (byEmail && (!byEmail.owner_id || byEmail.owner_id === authData.user.id)) {
          if (!byEmail.owner_id) {
            await supabase
              .from('restaurants')
              .update({ owner_id: authData.user.id })
              .eq('id', byEmail.id)
          }
          restaurant = byEmail
        }
      }

      // 3. First sign-in after email confirmation: provision restaurant workspace using verified owner_id
      if (!restaurant && !restError) {
        const meta = authData.user.user_metadata || {}
        const fallbackName = (meta.business_name || '').trim() || cleanEmail.split('@')[0]
        const { data: createdRest, error: createErr } = await supabase
          .from('restaurants')
          .insert({
            owner_id: authData.user.id,
            business_name: fallbackName,
            email: cleanEmail,
            status: 'Pending',
            created_at: new Date().toISOString(),
          })
          .select('id, business_name, email, owner_id')
          .maybeSingle()

        if (!createErr && createdRest?.id) {
          restaurant = createdRest
        }
      }

      if (!restaurant?.id) {
        await supabase.auth.signOut().catch(() => {})
        setError('No restaurant workspace is linked to this account. Please sign up first.')
        setIsAuthenticating(false)
        return
      }

      try {
        sessionStorage.setItem('servora_restaurant_id', restaurant.id)
      } catch {
        // non-fatal storage notice
      }

      // If this merchant has no subscription or submitted payment yet, send to Plan Selection -> Payment
      const { data: existingSub } = await supabase
        .from('subscriptions')
        .select('id, status, utr_number')
        .eq('restaurant_id', restaurant.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      setIsAuthenticating(false)
      if (!existingSub || (!existingSub.utr_number && !['APPROVED', 'ACTIVE'].includes(String(existingSub.status || '').toUpperCase()))) {
        navigate('/pricing', { replace: true })
        return
      }

      navigate(`/console/${restaurant.id}`, { replace: true })
    } catch (err) {
      console.error('Auth error:', err)
      setError(err.message || 'Authentication failed. Please try again.')
      setIsAuthenticating(false)
    }
  }


  return (
    <div className="min-h-screen bg-slate-950 lg:bg-white flex flex-col lg:flex-row overflow-x-hidden font-sans">
      <Helmet>
        <title>Login | Servora</title>
        <meta name="description" content="Sign in to your Servora dashboard to manage your restaurant, QR menus, and kitchen displays." />
      </Helmet>

      {/* ─── Mobile & Tablet Top Brand Banner (<lg) ──────────────── */}
      <div className="lg:hidden bg-slate-950 text-white px-5 sm:px-8 pt-6 pb-10 relative overflow-hidden shrink-0">
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-blue-600 rounded-full blur-3xl opacity-25 pointer-events-none" />
        <div className="relative z-10 max-w-lg mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link to="/">
              <Logo showText={true} iconSize={32} className="text-white" />
            </Link>
            <Badge className="bg-blue-500/20 text-blue-400 border border-blue-500/30 px-3 py-1 font-black uppercase tracking-widest text-[10px]">
              Merchant Auth
            </Badge>
          </div>
          <div className="space-y-1.5 pt-1">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
              Welcome back, <span className="text-blue-400">Partner.</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium leading-relaxed">
              Access your command center to oversee operations, analyze performance, and manage your dining floor.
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
               <Badge className="bg-blue-500/20 text-blue-400 border border-blue-500/30 px-4 py-1.5 font-black uppercase tracking-widest text-[10px]">Merchant Auth</Badge>
               <h1 className="text-4xl xl:text-5xl font-black text-white tracking-tightest leading-[1.1]">
                  Welcome <br/> back, <span className="text-blue-500">Partner.</span>
               </h1>
               <p className="text-base xl:text-xl text-slate-400 font-medium max-w-md leading-relaxed tracking-tighter">
                  Access your command center to oversee operations, analyze performance, and manage your culinary empire.
               </p>
            </div>

            <div className="space-y-4 xl:space-y-6">
               {[
                  { icon: ShieldCheck, text: 'Enterprise-grade encryption' },
                  { icon: Zap, text: 'Real-time performance telemetry' },
                  { icon: LayoutDashboard, text: 'Centralized merchant hub' }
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
      {/* ─── Auth Overlay ────────────────────────────────── */}
      <AnimatePresence>
         {isAuthenticating && (
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 z-100 bg-white flex flex-col items-center justify-center p-8 text-center"
            >
               <div className="relative mb-8">
                  <div className="absolute inset-0 bg-emerald-500 rounded-full blur-2xl opacity-20 animate-pulse" />
                  <div className="relative w-20 h-20 bg-emerald-50 border-4 border-emerald-100 rounded-3xl flex items-center justify-center">
                     <ShieldCheck className="w-10 h-10 text-emerald-600" />
                  </div>
               </div>

               <div className="space-y-4 max-w-sm">
                  <h3 className="text-2xl font-black text-slate-950 tracking-tight">Authenticating Session</h3>
                  <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-[10px]">
                     {authStep}
                  </p>
               </div>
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
               <h2 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tightest">Sign In.</h2>
               <p className="text-sm sm:text-base text-slate-500 font-medium">Access your Servora merchant dashboard</p>
            </div>

            {error && (
               <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100/50 text-rose-600 flex items-start gap-3">
                  <span className="w-5 h-5 mt-0.5 flex items-center justify-center rounded-full bg-rose-100 text-[10px] font-black shrink-0">!</span>
                  <p className="text-sm font-bold tracking-tight leading-relaxed">{error}</p>
               </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
               <div className="space-y-4 sm:space-y-5">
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

                  <div className="space-y-2">
                     <div className="flex items-center justify-between px-1">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Secure Password</label>
                        <Link to="/forgot-password" className="text-xs font-bold text-blue-600 hover:underline">Forgot password?</Link>
                     </div>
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
                  </div>

                  <Button 
                     type="submit"
                     disabled={isAuthenticating}
                     className="w-full h-13 sm:h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-sm shadow-xl shadow-blue-600/20 active:scale-95 transition-all flex items-center justify-center gap-3 group mt-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                     {isAuthenticating ? 'Authenticating...' : 'Access Dashboard'}
                     {!isAuthenticating && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                  </Button>

                  {/* Isolated Public Interactive Demo */}
                  <div className="pt-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 text-center mb-3">Quick Demo Access</p>
                    <button
                      type="button"
                      onClick={() => navigate('/console/demo-merchant')}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-slate-700 hover:text-blue-700 text-xs font-bold transition-all text-center flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                    >
                      <span>🏪</span> Explore Demo Merchant
                    </button>
                  </div>
               </div>
            </form>

            <div className="pt-6 border-t border-slate-100 text-center space-y-4">
               <p className="text-slate-500 font-bold text-sm tracking-tight">
                  New to Servora? <Link to="/register" className="text-blue-600 hover:underline">Initialize a Merchant Account</Link>
               </p>
            </div>
         </motion.div>
      </div>
   </div>
  )
}
