import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  CheckCircle2,
  Circle,
  ArrowRight,
  Store,
  MapPin,
  Phone,
  Image as ImageIcon,
  UtensilsCrossed,
  QrCode,
  Rocket,
  X,
  Sparkles,
  ExternalLink,
  Crown,
  Copy,
  Check,
  Printer,
  Volume2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { generateRestaurantSignature, getPublicMenuOrigin } from '@/utils/tableSecurity';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OnboardingChecklist({ profile, restaurantId, onSetupClick, onNavigate }) {
  const effectiveId = restaurantId || profile?.id;
  const isDemo = !profile || profile.id === 'demo-merchant' || profile.id === 'demo' || profile.id === 'guest';

  const [counts, setCounts] = useState({ menuCount: 0, qrCount: 0, loaded: false });
  const [launchPhase, setLaunchPhase] = useState('idle'); // 'idle' | 'launching' | 'celebrating'
  const [copiedLink, setCopiedLink] = useState(false);
  const [burstSeed, setBurstSeed] = useState(0);
  const confettiCanvasRef = useRef(null);
  const showLaunchModal = launchPhase === 'celebrating';
  const [dismissed, setDismissed] = useState(() => {
    try {
      return Boolean(effectiveId && localStorage.getItem(`servora_launch_dismissed_${effectiveId}`));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let active = true;
    if (isDemo || !UUID_REGEX.test(String(effectiveId || ''))) return;

    const loadProgress = async () => {
      try {
        const [menuRes, qrRes] = await Promise.all([
          supabase
            .from('menu_items')
            .select('id', { count: 'exact', head: true })
            .eq('restaurant_id', effectiveId),
          supabase
            .from('qr_codes')
            .select('id', { count: 'exact', head: true })
            .eq('restaurant_id', effectiveId),
        ]);
        if (active) {
          setCounts({
            menuCount: menuRes?.count || 0,
            qrCount: qrRes?.count || 0,
            loaded: true,
          });
        }
      } catch {
        if (active) setCounts((prev) => ({ ...prev, loaded: true }));
      }
    };

    loadProgress();
    window.addEventListener('menuUpdated', loadProgress);
    window.addEventListener('qrCodesUpdated', loadProgress);
    return () => {
      active = false;
      window.removeEventListener('menuUpdated', loadProgress);
      window.removeEventListener('qrCodesUpdated', loadProgress);
    };
  }, [effectiveId, isDemo]);

  const hasPhone = Boolean(profile?.phone && profile.phone !== '+91 98765 43210');
  const hasAddress = Boolean(profile?.address && profile.address !== 'Main Square Mall, Floor 2');
  const hasLogo = Boolean(profile?.logo_url || profile?.avatar);
  const hasMenu = counts.menuCount > 0;
  const hasQrs = counts.qrCount > 0;

  const goTo = (tab) => {
    if (onNavigate) onNavigate(tab);
    else if (onSetupClick) onSetupClick();
  };

  const steps = [
    { key: 'account', label: 'Create Account', isComplete: true, icon: Store, tab: 'settings' },
    { key: 'plan', label: 'Activate Plan', isComplete: true, icon: CheckCircle2, tab: 'settings' },
    { key: 'phone', label: 'Add Phone Number', isComplete: hasPhone, icon: Phone, tab: 'settings' },
    { key: 'address', label: 'Set Location Address', isComplete: hasAddress, icon: MapPin, tab: 'settings' },
    { key: 'logo', label: 'Upload Restaurant Logo', isComplete: hasLogo, icon: ImageIcon, tab: 'settings' },
    { key: 'menu', label: 'Add Menu Items', isComplete: hasMenu, icon: UtensilsCrossed, tab: 'menu' },
    { key: 'qr', label: 'Generate Table QRs', isComplete: hasQrs, icon: QrCode, tab: 'qr-codes' },
  ];

  const completedSteps = steps.filter((s) => s.isComplete).length;
  const totalSteps = steps.length;
  const progress = Math.round((completedSteps / totalSteps) * 100);
  const isReadyToLaunch = progress === 100;

  const nextStep = steps.find((s) => !s.isComplete);
  const primaryActionLabel =
    nextStep?.key === 'menu'
      ? 'Add Menu Items'
      : nextStep?.key === 'qr'
      ? 'Generate Table QRs'
      : 'Complete Profile';

  const ringCircumference = 113.1;
  const ringOffset = Number((ringCircumference * (1 - progress / 100)).toFixed(2));

  const handleDismiss = () => {
    setDismissed(true);
    try {
      if (effectiveId) localStorage.setItem(`servora_launch_dismissed_${effectiveId}`, '1');
    } catch {
      // ignore storage error
    }
  };

  const getSignedMenuUrl = () => {
    if (!effectiveId) return '';
    const sig = generateRestaurantSignature(effectiveId);
    return `/menu?restaurant=${effectiveId}&sig=${sig}`;
  };

  const getFullSignedMenuUrl = () => {
    const path = getSignedMenuUrl();
    if (!path) return '';
    const origin = getPublicMenuOrigin();
    return `${origin}${path}`;
  };

  const playCelebrationChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.09 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.09);
        osc.stop(ctx.currentTime + i * 0.09 + 0.46);
      });
    } catch {
      // ignore audio context restrictions
    }
  }, []);

  useEffect(() => {
    if (!showLaunchModal) return;
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = null;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#F59E0B', '#FDE047', '#34D399', '#60A5FA', '#A78BFA', '#F472B6', '#FFFFFF'];
    const particles = [];
    const spawnBurst = (cx, cy, count = 55) => {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.5 + Math.random() * 8.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.5,
          size: 4 + Math.random() * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.2,
          shape: Math.random() > 0.4 ? 'rect' : 'circle',
        });
      }
    };

    // Initial twin firework + confetti bursts, plus periodic ambient bursts
    const triggerShow = () => {
      spawnBurst(canvas.width * 0.18, canvas.height * 0.34, 55);
      spawnBurst(canvas.width * 0.82, canvas.height * 0.34, 55);
      spawnBurst(canvas.width * 0.5, canvas.height * 0.18, 60);
    };
    triggerShow();
    const intervalId = window.setInterval(triggerShow, 2600);

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14; // gravity
        p.vx *= 0.99;
        p.rotation += p.vr;
        p.alpha -= 0.007;
        if (p.alpha <= 0 || p.y > canvas.height + 20) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      animId = window.requestAnimationFrame(tick);
    };
    animId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      window.clearInterval(intervalId);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [showLaunchModal, burstSeed]);

  const isPersistedDismissed =
    dismissed ||
    Boolean(
      effectiveId &&
        (() => {
          try {
            return localStorage.getItem(`servora_launch_dismissed_${effectiveId}`);
          } catch {
            return false;
          }
        })()
    );

  if (
    isDemo ||
    (isPersistedDismissed && launchPhase === 'idle') ||
    (!counts.loaded && launchPhase === 'idle')
  ) {
    return null;
  }

  const handleLaunchClick = () => {
    try {
      if (effectiveId) localStorage.setItem(`servora_launch_dismissed_${effectiveId}`, '1');
    } catch {
      // ignore storage error
    }
    setLaunchPhase('launching');
    window.setTimeout(() => {
      setLaunchPhase('celebrating');
      setBurstSeed((s) => s + 1);
      playCelebrationChime();
    }, 1150);
  };

  const handleCloseLaunchModal = () => {
    setLaunchPhase('idle');
    setDismissed(true);
    try {
      if (effectiveId) localStorage.setItem(`servora_launch_dismissed_${effectiveId}`, '1');
    } catch {
      // ignore storage error
    }
  };

  const handleReplayCelebrate = () => {
    setBurstSeed((s) => s + 1);
    playCelebrationChime();
  };

  const handleCopyMenuLink = async () => {
    const fullUrl = getFullSignedMenuUrl();
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleOpenLiveMenu = () => {
    const fullUrl = getFullSignedMenuUrl();
    if (fullUrl) {
      window.open(fullUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`border rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(9,13,31,0.05)] relative overflow-hidden ${
        isReadyToLaunch
          ? 'bg-gradient-to-r from-emerald-50/90 via-white to-indigo-50/70 border-emerald-200/90'
          : 'bg-gradient-to-r from-white via-white to-[#EFF4FF]/60 border-slate-200/90'
      }`}
    >
      {isReadyToLaunch && (
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-3 right-3 w-7 h-7 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          title="Dismiss launch guide"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6">
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`border text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0 ${
                isReadyToLaunch
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-[#EFF4FF] text-[#3B4BFF] border-[#C7D7FE]/80'
              }`}
            >
              {isReadyToLaunch ? 'Ready to Launch' : 'Setup Guide'}
            </span>
            <h2 className="text-base font-extrabold text-[#090D1F] tracking-tight">
              {isReadyToLaunch
                ? 'Your restaurant is ready — launch your live QR menu!'
                : 'Complete full setup & launch your restaurant'}
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl">
            {isReadyToLaunch
              ? 'Your brand profile, digital menu, and table QR codes are configured. Open your live menu or print table standees to start accepting guest orders.'
              : 'Finish your brand profile, add your dishes, and generate table QR standees so guests can scan, order, and receive GST bills seamlessly.'}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {steps.map((step) => (
              <button
                key={step.key}
                type="button"
                onClick={() => goTo(step.tab)}
                className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                  step.isComplete
                    ? 'bg-emerald-50/80 border-emerald-200/80 text-emerald-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-[#C7D7FE] hover:text-[#3B4BFF]'
                }`}
              >
                {step.isComplete ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                )}
                <span className={step.isComplete ? 'line-through opacity-75' : ''}>{step.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="w-full md:w-auto flex items-center justify-between md:justify-end gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <div className={`text-xl font-extrabold leading-none ${isReadyToLaunch ? 'text-emerald-600' : 'text-[#3B4BFF]'}`}>
                {progress}%
              </div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Completed</div>
            </div>
            <svg className="w-11 h-11 -rotate-90 shrink-0" viewBox="0 0 44 44">
              <circle cx="22" cy="22" r="18" fill="none" stroke="#E2E8F0" strokeWidth="4" />
              <circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke={isReadyToLaunch ? '#10B981' : '#3B4BFF'}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
          </div>

          {isReadyToLaunch ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo('qr-codes')}
                className="min-h-[42px] px-3.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap"
              >
                Print QRs
              </button>
              <button
                type="button"
                onClick={handleLaunchClick}
                className="min-h-[42px] px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white text-xs font-bold rounded-xl transition-all shadow-sm active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Launch Restaurant</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => goTo(nextStep?.tab || 'settings')}
              className="min-h-[42px] px-4 bg-gradient-to-r from-[#3B4BFF] to-[#4F46E5] hover:brightness-105 text-white text-xs font-bold rounded-xl transition-all shadow-sm active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>{primaryActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Rocket Blast-Off Transition Overlay */}
      <AnimatePresence>
        {launchPhase === 'launching' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[125] bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center p-4 overflow-hidden"
          >
            {/* Speed lines */}
            <motion.div
              animate={{ y: [0, 80] }}
              transition={{ repeat: Infinity, duration: 0.35, ease: 'linear' }}
              className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_center,_rgba(251,191,36,0.25)_0%,_transparent_60%)]"
            />
            <motion.div
              initial={{ y: 120, scale: 0.8, opacity: 0 }}
              animate={{ y: [100, 0, -260], scale: [0.9, 1.15, 1.25], opacity: [0, 1, 0] }}
              transition={{ duration: 1.1, times: [0, 0.45, 1], ease: 'easeInOut' }}
              className="relative flex flex-col items-center"
            >
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 flex items-center justify-center shadow-[0_0_50px_rgba(245,158,11,0.7)] border-2 border-amber-200/70">
                <Rocket className="w-12 h-12 text-white -rotate-45" />
              </div>
              <motion.div
                animate={{ scaleY: [0.8, 1.4, 0.9], opacity: [0.7, 1, 0.7] }}
                transition={{ repeat: Infinity, duration: 0.18 }}
                className="w-6 h-16 -mt-2 rounded-b-full bg-gradient-to-b from-amber-300 via-orange-500 to-transparent blur-[2px]"
              />
            </motion.div>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 text-sm font-black uppercase tracking-[0.25em] text-amber-300"
            >
              Launching {profile?.business_name || 'Your Restaurant'}...
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Celebratory Grand Opening Restaurant Launch Modal */}
      <AnimatePresence>
        {showLaunchModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4"
            onClick={handleCloseLaunchModal}
          >
            {/* Full-screen Confetti & Fireworks Canvas */}
            <canvas
              ref={confettiCanvasRef}
              className="fixed inset-0 pointer-events-none z-[121]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.86, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative z-[122] w-full max-w-[460px] rounded-[2rem] bg-white border border-slate-200/80 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.65)] overflow-hidden text-center"
            >
              {/* Luxury Dark & Gold Ribbon + Balloon Banner */}
              <div className="relative h-48 bg-[#090D1F] px-5 pt-4 overflow-hidden">
                <img
                  src="/images/grand-opening-banner.jpg"
                  alt="Grand Opening Celebration"
                  className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/30 pointer-events-none" />

                {/* Top Controls */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-amber-300/40 text-[10px] font-black uppercase tracking-wider text-amber-300 shadow-sm">
                    <Sparkles className="w-3 h-3" />
                    Grand Opening &bull; 100% Live
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleReplayCelebrate}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-[10px] font-bold text-white cursor-pointer transition-colors"
                      title="Replay celebration"
                    >
                      <Volume2 className="w-3 h-3 text-amber-300" />
                      <span>Celebrate</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseLaunchModal}
                      className="w-7 h-7 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                      title="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Overlapping Gold Crown Emblem */}
              <div className="relative z-20 -mt-10 flex justify-center">
                <motion.div
                  initial={{ scale: 0.6, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 16 }}
                  className="w-20 h-20 rounded-full bg-white p-1.5 shadow-[0_10px_30px_rgba(245,158,11,0.35)] border border-amber-100"
                >
                  <div className="w-full h-full rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 flex items-center justify-center shadow-inner">
                    <Crown className="w-8 h-8 text-white drop-shadow-xs" />
                  </div>
                </motion.div>
              </div>

              {/* Greeting, Stats, Copy Link & CTAs */}
              <div className="px-6 pt-3 pb-6 space-y-5">
                <div className="space-y-1.5">
                  <h3 className="font-serif italic text-[32px] font-bold text-[#0F172A] tracking-tight leading-tight">
                    Congratulations!
                  </h3>
                  <p className="text-[15px] font-semibold text-slate-800">
                    {profile?.business_name || 'Your restaurant'} is Officially Live!
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                    Your digital dining floor, QR menu, and live KDS are active. Wishing you packed tables, effortless service, and 100% profit retention.
                  </p>
                </div>

                {/* 3-Column Metrics */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                    <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 block">Menu Live</span>
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 block">
                      {counts.menuCount} {counts.menuCount === 1 ? 'Dish' : 'Dishes'}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                    <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600 block">Standees</span>
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 block">
                      {counts.qrCount} {counts.qrCount === 1 ? 'QR' : 'QRs'}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                    <span className="text-[9px] font-black uppercase tracking-wider text-amber-600 block">Commission</span>
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 block">0% Cut</span>
                  </div>
                </div>

                {/* Copyable Signed Live Menu URL */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-left">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
                    <span className="text-[11px] font-mono text-slate-600 truncate">
                      {getFullSignedMenuUrl()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMenuLink}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-700 shrink-0 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>

                {/* Bottom Actions */}
                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseLaunchModal();
                      goTo('qr-codes');
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    <span>Print Table QRs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenLiveMenu();
                      handleCloseLaunchModal();
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#3B4BFF] to-[#4F46E5] hover:brightness-105 text-white text-xs font-bold shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <span>Open Live Menu</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
