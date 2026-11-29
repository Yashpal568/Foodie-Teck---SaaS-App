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
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in-50 duration-300">
      {/* Left: Automated Tax Engine Configuration */}
      <Card className="lg:col-span-7 border border-slate-200/90 shadow-[0_4px_20px_-10px_rgba(9,13,31,0.07)] rounded-3xl bg-white overflow-hidden">
        <CardHeader className="px-5 sm:px-7 py-5 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-emerald-50 text-emerald-600 border border-emerald-200/80 rounded-2xl flex items-center justify-center shadow-xs shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg font-extrabold text-[#090D1F] tracking-tight">
                GST &amp; Automated Tax Engine
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 font-medium mt-0.5">
                Configure itemized CGST/SGST applied to customer digital carts &amp; receipts.
              </CardDescription>
            </div>
          </div>

          <Badge
            className={
              gstData.enabled
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-extrabold text-[11px] px-3 py-1 w-fit'
                : 'bg-slate-100 text-slate-600 border-slate-200 font-bold text-[11px] px-3 py-1 w-fit'
            }
          >
            {gstData.enabled ? 'Tax Engine Active' : 'Tax Inactive'}
          </Badge>
        </CardHeader>

        <CardContent className="p-5 sm:p-7 space-y-6">
          {/* Main Enable Toggle */}
          <div className="p-4 sm:p-5 bg-slate-50/80 rounded-2xl border border-slate-200/90 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={cn(
                  'w-11 h-11 rounded-2xl border flex items-center justify-center shadow-xs transition-colors shrink-0',
                  gstData.enabled
                    ? 'bg-emerald-500 text-white border-emerald-600'
                    : 'bg-slate-200 text-slate-500 border-slate-300'
                )}
              >
                <Percent className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-[#090D1F] text-sm sm:text-base">
                  {gstData.enabled ? 'Automatic Tax Calculation Enabled' : 'Tax Calculation Disabled'}
                </h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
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

          {/* Rate + Label */}
          <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-5 transition-all', !gstData.enabled && 'opacity-45 pointer-events-none')}>
            <div className="space-y-2.5">
              <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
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
                  className="h-12 rounded-xl border-slate-200 bg-slate-50/50 focus:bg-white focus:border-emerald-500 font-black text-lg text-[#090D1F] pr-10"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-black text-slate-400 text-base">%</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#3B4BFF]" />
                Invoice Tax Label
              </Label>
              <Input
                type="text"
                placeholder="e.g. GST (CGST + SGST)"
                value={gstData.label}
                onChange={(e) => setGstData((p) => ({ ...p, label: e.target.value }))}
                className="h-12 rounded-xl border-slate-200 bg-slate-50/50 focus:bg-white focus:border-emerald-500 font-bold text-sm text-[#090D1F] px-3.5"
              />
            </div>

            {/* Quick GST Presets */}
            <div className="sm:col-span-2 flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mr-1">
                Quick Presets:
              </span>
              {['0', '5', '12', '18', '28'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setGstData((p) => ({ ...p, rate: r }))}
                  className={cn(
                    'min-h-[36px] px-3.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer active:scale-95',
                    String(gstData.rate) === r
                      ? 'bg-[#090D1F] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  {r}% {r === '5' ? '(Standard F&B)' : r === '18' ? '(Luxury)' : ''}
                </button>
              ))}
            </div>
          </div>

          {/* GSTIN */}
          <div className="space-y-2 p-4 sm:p-5 rounded-2xl border border-slate-200/90 bg-slate-50/60">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                GSTIN Registration Number (Optional)
              </Label>
              <Badge variant="outline" className="text-[10px] font-bold text-slate-500 border-slate-200 bg-white">
                {String(gstData.gstin || '').trim() ? 'Shown on Customer Receipts' : 'Hidden on Receipts'}
              </Badge>
            </div>
            <Input
              type="text"
              maxLength={20}
              placeholder="e.g. 07ABCDE1234F1Z5 — leave blank if unregistered"
              value={gstData.gstin || ''}
              onChange={(e) => setGstData((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              className="h-11 rounded-xl border-slate-200 bg-white focus:border-emerald-500 font-mono font-bold text-sm text-[#090D1F] uppercase tracking-wider px-3.5"
            />
          </div>

          <div>
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="min-h-[42px] px-6 rounded-xl bg-gradient-to-r from-[#3B4BFF] to-[#635BFF] hover:brightness-105 text-white font-extrabold text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-amber-300" />}
              <span>Save &amp; Apply Tax Configuration</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Right: Live Midnight-Navy Customer Cart Tax Preview */}
      <div className="lg:col-span-5">
        <div className="rounded-3xl bg-gradient-to-br from-[#0E1535] to-[#090D1F] text-white p-6 shadow-[0_24px_50px_-20px_rgba(9,13,31,0.55)] border border-white/10 space-y-5 sticky top-36">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Customer Cart Tax Preview
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono text-slate-200">
              {String(gstData.gstin || '').trim() ? `GSTIN: ${String(gstData.gstin).trim().toUpperCase()}` : 'Sample #1042'}
            </span>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2.5 text-xs">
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
            <div className="h-px bg-white/10 my-2" />
            <div className="flex justify-between items-center text-base font-black">
              <span>Customer Total</span>
              <span className="font-mono text-[#F5C45E]">₹{grandTotal.toFixed(2)}</span>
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
  )
}
