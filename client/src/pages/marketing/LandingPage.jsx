import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Navbar from '@/components/landing/Navbar'
import HeroSection from '@/components/landing/HeroSection'
import QrToKdsSandbox, { GstReceiptModal } from '@/components/landing/QrToKdsSandbox'
import FeaturesBento from '@/components/landing/FeaturesBento'
import RoiCalculator from '@/components/landing/RoiCalculator'
import PricingSection from '@/components/landing/PricingSection'
import Testimonials from '@/components/landing/Testimonials'
import FaqAccordion from '@/components/landing/FaqAccordion'
import Footer from '@/components/landing/Footer'
import { supabase } from '@/lib/supabase'

export default function LandingPage() {
  const [gstModalState, setGstModalState] = useState({ open: false, metrics: null })
  const [platformStats, setPlatformStats] = useState(null)
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return
    const id = location.hash.replace('#', '')
    const timer = setTimeout(() => {
      const target = document.getElementById(id)
      if (target) target.scrollIntoView({ behavior: 'smooth' })
    }, 80)
    return () => clearTimeout(timer)
  }, [location.hash])

  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_LANDING_STATS_RPC !== 'true') return
    let active = true
    const fetchPlatformStats = async () => {
      try {
        const { data, error } = await supabase.rpc('get_public_landing_stats')
        if (!error && data && active) {
          setPlatformStats(data)
        }
      } catch {
        // Non-fatal fallback if RPC is not yet deployed
      }
    }
    fetchPlatformStats()
    return () => { active = false }
  }, [])

  const openGstModal = (metrics = null) => {
    setGstModalState({ open: true, metrics })
  }

  return (
    <div className="min-h-screen bg-white text-navy-900 font-sans antialiased selection:bg-brand-100 selection:text-brand-700 overflow-x-hidden">
      <Helmet>
        <title>Servora — Zero-Commission Restaurant OS, QR Menus &amp; Live KDS</title>
        <meta
          name="title"
          content="Servora — Zero-Commission Restaurant OS, QR Menus & Live KDS"
        />
        <meta
          name="description"
          content="Servora is the all-in-one restaurant operating system featuring contactless QR code menus, real-time Kitchen Display System (KDS), automated GST billing, and 0% commission direct ordering."
        />
        <meta
          name="keywords"
          content="restaurant management system, qr code menu, dining qr code, restaurant food ordering, restaurant pos system, contactless dining, digital menu card, swiggy alternative, zomato alternative, kitchen display system, gst restaurant billing, servora"
        />
        <link rel="canonical" href="https://servora.quantumesh.in/" />
        <meta
          property="og:title"
          content="Servora — Zero-Commission Restaurant OS, QR Menus & Live KDS"
        />
        <meta
          property="og:description"
          content="Transform your restaurant with contactless QR code menus, real-time kitchen sync, and 0% commission direct food ordering."
        />
        <meta property="og:url" content="https://servora.quantumesh.in/" />
        <meta
          property="og:image"
          content="https://servora.quantumesh.in/images/hero-dining.jpg"
        />
      </Helmet>

      <Navbar />

      <main>
        <HeroSection stats={platformStats} />
        <QrToKdsSandbox onOpenGstModal={openGstModal} />
        <FeaturesBento onOpenGstModal={() => openGstModal(null)} />
        <RoiCalculator />
        <PricingSection />
        <Testimonials />
        <FaqAccordion />
      </main>

      <Footer />

      <GstReceiptModal
        open={gstModalState.open}
        onClose={() => setGstModalState({ open: false, metrics: null })}
        cartMetrics={gstModalState.metrics}
      />
    </div>
  )
}
