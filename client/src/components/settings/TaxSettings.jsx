import React from 'react'
import {
  Receipt,
  Percent,
  Save,
  Loader2,
  Calculator,
  Sparkles,
  ShieldCheck,
  FileText,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export default function TaxSettings({ gstData, setGstData, isSaving, handleSave }) {
  const sampleSubtotal = 750
  const rateNum = gstData.enabled ? Number(gstData.rate) || 0 : 0
  const calculatedTax = (sampleSubtotal * rateNum) / 100
  const halfTax = calculatedTax / 2
  const halfRate = rateNum / 2
  const grandTotal = sampleSubtotal + calculatedTax

  return (
    <Card className="border border-slate-200/80 shadow-[0_6px_24px_-12px_rgba(9,13,31,0.08)] rounded-3xl bg-white p-4 sm:p-6 space-y-5 animate-in fade-in-50 duration-300">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 border border-emerald-200/70 rounded-xl flex items-center justify-center shrink-0">
            <Receipt className="w-4.5 h-4.5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#090D1F] tracking-tight">
              GST &amp; Automated Tax Engine
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              Configure itemized CGST/SGST applied to customer digital carts &amp; receipts.
            </p>
          </div>
        </div>

        <Badge
          className={
            gstData.enabled
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] px-3 py-1 rounded-full w-fit'
              : 'bg-slate-100 text-slate-600 border border-slate-200 font-bold text-[11px] px-3 py-1 rounded-full w-fit'
          }
        >
          {gstData.enabled ? `Tax Active (${rateNum}%)` : 'Tax Inactive'}
        </Badge>
      </div>

      {/* Two-Column Compact Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left: Compact Tax Controls */}
        <div className="lg:col-span-7 space-y-4">
          {/* Enable Toggle Card */}
          <div
            className={cn(
              'p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors',
              gstData.enabled
                ? 'bg-emerald-50/40 border-emerald-200/70'
                : 'bg-slate-50/70 border-slate-200/80'
            )}
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'w-9 h-9 rounded-xl border flex items-center justify-center transition-colors shrink-0',
                  gstData.enabled
                    ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-200 text-slate-500 border-slate-300'
                )}
              >
                <Percent className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-[#090D1F] text-sm leading-tight">
                  {gstData.enabled ? 'Automatic Tax Calculation Enabled' : 'Tax Calculation Disabled'}
                </h4>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  {gstData.enabled
                    ? 'Customer orders automatically compute CGST + SGST at checkout.'
                    : 'Orders reflect food subtotal only without tax.'}
                </p>
              </div>
            </div>

            <Switch
              checked={gstData.enabled}
              onCheckedChange={(val) => setGstData((p) => ({ ...p, enabled: val }))}
              className="data-[state=checked]:bg-emerald-600 shrink-0"
            />
          </div>

          {/* Rate + Label + Quick Presets */}
          <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-3.5 transition-all', !gstData.enabled && 'opacity-45 pointer-events-none')}>
            <div className="space-y-1.5">
              <Label className="text-[10.5px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                Tax Percentage Rate (%)
              </Label>
              <div className="relative">
                <Input
                  type="number"
                  min="0"
                  max="28"
                  step="0.5"
                  placeholder="5"
                  value={gstData.rate}
                  onChange={(e) => setGstData((p) => ({ ...p, rate: e.target.value }))}
                  className="h-10 rounded-xl border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 font-extrabold text-sm text-[#090D1F] pr-9"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">%</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10.5px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#3B4BFF]" />
                Invoice Tax Label
              </Label>
              <Input
                type="text"
                placeholder="e.g. GST (CGST + SGST)"
                value={gstData.label}
                onChange={(e) => setGstData((p) => ({ ...p, label: e.target.value }))}
                className="h-10 rounded-xl border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 font-bold text-xs text-[#090D1F] px-3"
              />
            </div>

            {/* Quick GST Presets */}
            <div className="sm:col-span-2 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mr-1">
                Quick Presets:
              </span>
              {['0', '5', '12', '18', '28'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setGstData((p) => ({ ...p, rate: r }))}
                  className={cn(
                    'min-h-[32px] px-3 rounded-lg text-[11px] font-bold border transition-all cursor-pointer active:scale-95',
                    String(gstData.rate) === r
                      ? 'border-[#3B4BFF] bg-[#3B4BFF]/8 text-[#3B4BFF] shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  {r}% {r === '5' ? '(Standard F&B)' : r === '18' ? '(Luxury)' : ''}
                </button>
              ))}
            </div>
          </div>

          {/* GSTIN */}
          <div className="space-y-1.5 p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label className="text-[10.5px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                GSTIN Registration Number (Optional)
              </Label>
              <Badge variant="outline" className="text-[10px] font-semibold text-slate-500 border-slate-200 bg-white px-2 py-0.5">
                {String(gstData.gstin || '').trim() ? 'Shown on Customer Receipts' : 'Hidden on Receipts'}
              </Badge>
            </div>
            <Input
              type="text"
              maxLength={20}
              placeholder="e.g. 07ABCDE1234F1Z5 — leave blank if unregistered"
              value={gstData.gstin || ''}
              onChange={(e) => setGstData((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              className="h-10 rounded-xl border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 font-mono font-bold text-xs text-[#090D1F] uppercase tracking-wider px-3"
            />
          </div>

          {/* Emerald Save & Apply Button */}
          <div>
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-2"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{isSaving ? 'Saving...' : 'Save & Apply Tax Configuration'}</span>
            </Button>
          </div>
        </div>

        {/* Right: Sleek Midnight-Navy Customer Cart Tax Preview */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-[radial-gradient(ellipse_at_top_right,rgba(59,75,255,0.22),transparent_60%)] bg-[#090D1F] text-white p-5 shadow-xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#F5C45E] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Customer Cart Tax Preview
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono text-slate-200">
                {String(gstData.gstin || '').trim() ? `GSTIN: ${String(gstData.gstin).trim().toUpperCase()}` : 'Sample #1042'}
              </span>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Sample Order Subtotal</span>
                <span className="font-mono font-bold text-white">₹{sampleSubtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>CGST ({halfRate.toFixed(1).replace(/\.0$/, '')}%)</span>
                <span className="font-mono font-semibold text-emerald-300">+ ₹{halfTax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>SGST ({halfRate.toFixed(1).replace(/\.0$/, '')}%)</span>
                <span className="font-mono font-semibold text-emerald-300">+ ₹{halfTax.toFixed(2)}</span>
              </div>
              <div className="h-px bg-white/10 my-1.5" />
              <div className="flex justify-between items-center text-sm font-extrabold">
                <span>Customer Total</span>
                <span className="font-mono text-base text-emerald-400">₹{grandTotal.toFixed(2)}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              {gstData.enabled
                ? `${gstData.label || 'GST'} (${rateNum}%) splits evenly into CGST + SGST on every digital menu cart and 80mm thermal receipt.`
                : 'Tax engine is currently off — guests see pure food subtotal without GST lines.'}
            </p>
          </div>
        </div>
      </div>
    </Card>
  )
}
