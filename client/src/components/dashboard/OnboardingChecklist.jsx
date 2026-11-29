import React, { useState, useEffect } from 'react';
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
  PartyPopper,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { generateRestaurantSignature } from '@/utils/tableSecurity';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OnboardingChecklist({ profile, restaurantId, onSetupClick, onNavigate }) {
  const effectiveId = restaurantId || profile?.id;
  const isDemo = !profile || profile.id === 'demo-merchant' || profile.id === 'demo' || profile.id === 'guest';

  const [counts, setCounts] = useState({ menuCount: 0, qrCount: 0, loaded: false });
  const [showLaunchModal, setShowLaunchModal] = useState(false);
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

  if (isDemo) return null;

  const hasPhone = Boolean(profile.phone && profile.phone !== '+91 98765 43210');
  const hasAddress = Boolean(profile.address && profile.address !== 'Main Square Mall, Floor 2');
  const hasLogo = Boolean(profile.logo_url || profile.avatar);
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

  if (isReadyToLaunch && dismissed) return null;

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

  const handleLaunchClick = () => {
    setShowLaunchModal(true);
  };

  const handleOpenLiveMenu = () => {
    const signedUrl = getSignedMenuUrl();
    if (signedUrl) {
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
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

      {/* Celebratory Restaurant Launch Modal */}
      <AnimatePresence>
        {showLaunchModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowLaunchModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-center"
            >
              {/* Animated celebration header */}
              <div className="relative bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-700 px-6 pt-8 pb-7 text-white overflow-hidden">
                {/* Floating animated sparkles */}
                <motion.div
                  animate={{ y: [0, -8, 0], rotate: [0, 12, 0] }}
                  transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
                  className="absolute top-4 left-6 text-amber-300/80"
                >
                  <Sparkles className="w-5 h-5" />
                </motion.div>
                <motion.div
                  animate={{ y: [0, 8, 0], rotate: [0, -14, 0] }}
                  transition={{ repeat: Infinity, duration: 3.1, ease: 'easeInOut' }}
                  className="absolute bottom-5 right-7 text-emerald-200/80"
                >
                  <PartyPopper className="w-6 h-6" />
                </motion.div>

                <button
                  type="button"
                  onClick={() => setShowLaunchModal(false)}
                  className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Animated rocket launch badge */}
                <motion.div
                  initial={{ y: 18, scale: 0.7 }}
                  animate={{ y: [0, -6, 0], scale: 1 }}
                  transition={{
                    y: { repeat: Infinity, duration: 2.2, ease: 'easeInOut' },
                    scale: { type: 'spring', stiffness: 300, damping: 16 },
                  }}
                  className="w-16 h-16 mx-auto rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg mb-4"
                >
                  <Rocket className="w-8 h-8 text-amber-300" />
                </motion.div>

                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-black uppercase tracking-widest mb-2">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  100% Setup Complete
                </span>
                <h3 className="text-2xl font-black tracking-tight">
                  Congratulations!
                </h3>
                <p className="text-sm font-semibold text-emerald-50 mt-1">
                  {profile?.business_name || 'Your restaurant'} is officially launched &amp; live!
                </p>
              </div>

              {/* Body & Launch Actions */}
              <div className="p-6 space-y-5">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Your brand profile, digital menu ({counts.menuCount} {counts.menuCount === 1 ? 'dish' : 'dishes'}), and table QR standees ({counts.qrCount} {counts.qrCount === 1 ? 'QR' : 'QRs'}) are active and ready for guests.
                </p>

                <div className="grid grid-cols-2 gap-3 text-left">
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3">
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block">Menu Catalog</span>
                    <span className="text-lg font-black text-slate-900">{counts.menuCount} Items Live</span>
                  </div>
                  <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 p-3">
                    <span className="text-[10px] font-bold uppercase text-indigo-700 block">Table Standees</span>
                    <span className="text-lg font-black text-slate-900">{counts.qrCount} QRs Ready</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLaunchModal(false);
                      goTo('qr-codes');
                    }}
                    className="flex-1 min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Print Table QRs
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenLiveMenu}
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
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
