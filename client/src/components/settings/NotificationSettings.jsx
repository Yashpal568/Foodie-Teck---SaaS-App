import React from 'react'
import {
  Bell,
  ShoppingCart,
  Percent,
  Store,
  Users,
  Volume2,
  CheckCircle2,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { playHotelServiceBell } from '@/utils/hotelBellAudio'

export default function NotificationSettings({ notifications, setNotifications }) {
  const notifConfigs = [
    {
      key: 'orders',
      title: 'Table Orders Feed',
      desc: 'Receive instant desktop banners and automatic kitchen tickets when guests order.',
      icon: ShoppingCart,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      badge: 'Visual Popup',
    },
    {
      key: 'revenue',
      title: 'Daily Sales Summaries',
      desc: 'Get end-of-day sales rollups, top dish rankings, and milestone push reports.',
      icon: Percent,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-200',
      badge: 'Daily Rollup',
    },
    {
      key: 'inventory',
      title: 'Low Stock Alerts',
      desc: 'Get notified immediately when menu items are toggled unavailable by kitchen staff.',
      icon: Store,
      color: 'bg-amber-50 text-amber-600 border-amber-200',
      badge: 'Immediate Push',
    },
    {
      key: 'customers',
      title: 'Waiter Call Bell',
      desc: 'Ring the service bell alert when diners at tables tap "Call Waiter" on their phones.',
      icon: Users,
      color: 'bg-purple-50 text-purple-600 border-purple-200',
      badge: 'Service Bell + Banner',
    },
  ]

  return (
    <Card className="border border-slate-200/90 shadow-[0_4px_20px_-10px_rgba(9,13,31,0.07)] rounded-3xl bg-white overflow-hidden animate-in fade-in-50 duration-300">
      <CardHeader className="px-5 sm:px-8 py-5 sm:py-6 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-[#EFF4FF] text-[#3B4BFF] border border-[#C7D7FE] rounded-2xl flex items-center justify-center shadow-xs shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="text-base sm:text-lg font-extrabold text-[#090D1F] tracking-tight">
              Real-Time Visual &amp; Audio Alert Engine
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 font-medium mt-0.5">
              Customize live dining-room notifications, KDS chimes, and low-stock alerts.
            </CardDescription>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => playHotelServiceBell({ strikes: 2 })}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-amber-600" />
            <span>Test Service Bell</span>
          </button>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Live Engine Active</span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notifConfigs.map(({ key, title, desc, icon: Icon, color, badge }) => (
            <div
              key={key}
              className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:shadow-md ${
                notifications[key]
                  ? 'bg-white border-slate-200/90 hover:border-indigo-200 shadow-xs'
                  : 'bg-slate-50/50 border-slate-100 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#090D1F] text-sm">{title}</h4>
                    <span className="inline-block mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                      {badge}
                    </span>
                  </div>
                </div>

                <Switch
                  checked={notifications[key]}
                  onCheckedChange={(val) => setNotifications({ ...notifications, [key]: val })}
                  className="data-[state=checked]:bg-[#3B4BFF] shrink-0"
                />
              </div>

              <div className="flex items-end justify-between gap-3">
                <p className="text-xs text-slate-500 font-medium leading-relaxed">{desc}</p>
                {key === 'customers' && (
                  <button
                    type="button"
                    onClick={() => playHotelServiceBell({ strikes: 2 })}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Ring Bell
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
