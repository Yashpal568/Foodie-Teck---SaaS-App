import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { QrCode, LayoutGrid, LayoutDashboard, Menu, X, LogOut } from 'lucide-react'
import { supabase, getCachedSession } from '@/lib/supabase'

const navLinks = [
  { label: 'Live Demo', href: '/console/demo-merchant', isRoute: true },
  { label: 'Features', href: '#features' },
  { label: 'ROI Calculator', href: '#calculator' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
]

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [hasActiveRestaurant, setHasActiveRestaurant] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    let active = true
    const checkAuth = async () => {
      try {
        const { data: { session } } = await getCachedSession()
        if (!active) return
        setIsAuthenticated(!!session)
        if (session?.user?.id) {
          const { data: rest } = await supabase
            .from('restaurants')
            .select('status, subscription_status')
            .eq('owner_id', session.user.id)
            .maybeSingle()
          if (active && rest) {
            const status = String(rest.status || '').toLowerCase()
            const subStatus = String(rest.subscription_status || '').toLowerCase()
            setHasActiveRestaurant(
              status === 'active' || status === 'approved' || subStatus === 'active'
            )
          }
        } else {
          setHasActiveRestaurant(false)
        }
      } catch {
        // Ignore auth check errors on public landing
      }
    }
    checkAuth()
    return () => { active = false }
  }, [location.pathname])

  const handleSignOut = async () => {
    setMobileOpen(false)
    await supabase.auth.signOut()
    setIsAuthenticated(false)
    setHasActiveRestaurant(false)
    navigate('/login')
  }

  const handleNavClick = (e, link) => {
    e.preventDefault()
    setMobileOpen(false)
    if (link.isRoute) {
      navigate(link.href)
      return
    }
    const id = link.href.replace('#', '')
    const target = document.getElementById(id)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' })
      return
    }
    if (link.href === '#pricing') {
      if (location.pathname === '/pricing') {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        navigate('/pricing')
      }
      return
    }
    navigate(`/${link.href}`)
  }

  return (
    <header className="fixed top-0 inset-x-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-xl bg-brand-50 border border-brand-200/80 flex items-center justify-center">
            <QrCode className="w-4 h-4 text-brand-700 stroke-[2.2]" />
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight">
            <span className="text-navy-900">Serv</span>
            <span className="brand-gradient-text">ora</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={(e) => handleNavClick(e, link)}
              className={
                link.isRoute
                  ? 'text-brand-600 font-semibold hover:text-brand-700 transition-colors flex items-center gap-1.5'
                  : link.href === '#pricing' && location.pathname === '/pricing'
                  ? 'text-brand-600 font-semibold transition-colors'
                  : 'hover:text-brand-600 transition-colors'
              }
            >
              {link.isRoute && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 kds-pulse" />
              )}
              <span>{link.label}</span>
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isAuthenticated && hasActiveRestaurant ? (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="px-5 py-2.5 rounded-full text-sm font-semibold bg-navy-900 text-white hover:bg-navy-800 transition-all shadow-navy flex items-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-brand-200" />
              <span>Go to Dashboard</span>
            </button>
          ) : isAuthenticated ? (
            <div className="flex items-center gap-2.5">
              {location.pathname !== '/pricing' && (
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="px-4 py-2 rounded-full text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 transition-colors cursor-pointer"
                >
                  Complete Setup
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 rounded-full border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-navy-900 transition-colors"
              >
                Merchant Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="px-5 py-2.5 rounded-full text-sm font-semibold bg-navy-900 text-white hover:bg-navy-800 transition-all shadow-navy flex items-center gap-2"
              >
                <LayoutGrid className="w-4 h-4 text-brand-200" />
                <span>Start Free Trial</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle Menu"
          className="md:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 space-y-3 shadow-elevated">
          <div className="flex flex-col space-y-1.5 text-sm font-medium">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleNavClick(e, link)}
                className="px-3 py-2 rounded-xl text-slate-700 hover:bg-brand-50 hover:text-brand-600 flex items-center gap-2"
              >
                {link.isRoute && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 kds-pulse" />
                )}
                <span>{link.label}</span>
              </a>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
            {isAuthenticated && hasActiveRestaurant ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  navigate('/dashboard')
                }}
                className="w-full py-2.5 rounded-full bg-navy-900 text-white text-sm font-semibold shadow-navy flex items-center justify-center gap-2"
              >
                <LayoutDashboard className="w-4 h-4 text-brand-200" />
                <span>Go to Dashboard</span>
              </button>
            ) : isAuthenticated ? (
              <>
                {location.pathname !== '/pricing' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false)
                      navigate('/pricing')
                    }}
                    className="w-full py-2.5 rounded-full bg-brand-600 text-white text-sm font-semibold"
                  >
                    Complete Setup
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2.5 rounded-full border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    navigate('/login')
                  }}
                  className="w-full py-2.5 rounded-full border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Merchant Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    navigate('/register')
                  }}
                  className="w-full py-2.5 rounded-full bg-navy-900 text-white text-sm font-semibold shadow-navy"
                >
                  Start 14-Day Free Trial
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
