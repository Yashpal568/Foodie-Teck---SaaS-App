import React from 'react'
import { Receipt, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const PRESETS = [
  { rate: '0', label: '0%' },
  { rate: '5', label: '5% (Standard F&B)' },
  { rate: '12', label: '12%' },
  { rate: '18', label: '18% (Luxury / Bar)' },
  { rate: '28', label: '28%' },
]

export default function TaxSettings({ gstData, setGstData, isSaving, handleSave }) {
  const sampleSubtotal = 1000
  const rateNum = gstData.enabled ? Number(gstData.rate) || 0 : 0
  const calculatedTax = (sampleSubtotal * rateNum) / 100
  const halfRate = (rateNum / 2).toFixed(1).replace(/\.0$/, '')
  const grandTotal = sampleSubtotal + calculatedTax

  const handleSelectPreset = (rate) => {
    const num = Number(rate) || 0
    setGstData((prev) => ({
      ...prev,
      enabled: num > 0,
      rate,
      label: prev.label || 'GST',
    }))
  }

  return (
    <Card className="border border-slate-200/80 shadow-sm rounded-3xl bg-white p-5 sm:p-7 lg:p-8 space-y-6 animate-in fade-in-50 duration-300">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-xl flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#090D1F] tracking-tight">
              GST &amp; Automated Tax Engine
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Configure taxes automatically applied to customer digital bills &amp; 80mm receipts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          <span
            className={cn(
              'inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold border',
              gstData.enabled && rateNum > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            )}
          >
            {gstData.enabled && rateNum > 0 ? `Tax Active (${rateNum}%)` : 'Tax Inactive'}
          </span>
          <Switch
            checked={Boolean(gstData.enabled)}
            onCheckedChange={(val) =>
              setGstData((prev) => ({
                ...prev,
                enabled: val,
                rate: val && (!prev.rate || Number(prev.rate) === 0) ? '5' : prev.rate,
              }))
            }
            className="data-[state=checked]:bg-emerald-600"
            aria-label="Toggle GST tax engine"
          />
        </div>
      </div>

      {/* Two-Column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
        {/* Left: Presets + GSTIN + Save Button */}
        <div className="space-y-5">
          <div className="space-y-2.5">
            <Label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block">
              Quick GST Rate Presets
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESETS.map((preset) => {
                const isActive =
                  (!gstData.enabled && preset.rate === '0') ||
                  (gstData.enabled && String(Number(gstData.rate) || 0) === preset.rate)
                return (
                  <button
                    key={preset.rate}
                    type="button"
                    onClick={() => handleSelectPreset(preset.rate)}
                    className={cn(
                      'min-h-[40px] px-4 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-95',
                      isActive
                        ? 'border-[#3B4BFF] bg-indigo-50/60 text-[#3B4BFF] shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    )}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block">
              GSTIN Registration Number
            </Label>
            <Input
              type="text"
              maxLength={20}
              placeholder="e.g. 27AABCE2419F1Z8"
              value={gstData.gstin || ''}
              onChange={(e) => setGstData((prev) => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
              className="h-11 rounded-xl border-slate-200 bg-white focus:border-emerald-500 font-bold text-sm text-[#090D1F] uppercase tracking-wide px-3.5"
            />
          </div>

          <div className="pt-1">
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-2"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSaving ? 'Saving...' : 'Save & Apply Tax Configuration'}</span>
            </Button>
          </div>
        </div>

        {/* Right: Live Customer Cart Preview */}
        <div className="rounded-2xl bg-[#090D1F] text-white p-6 space-y-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-widest text-[#F5C45E]">
            Live Customer Cart Preview
          </p>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-200">
              <span>Sample Order Subtotal</span>
              <span className="font-mono font-semibold text-white">
                ₹{sampleSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-300">
              <span>
                {gstData.enabled && rateNum > 0
                  ? `${gstData.label || 'GST'} (${rateNum}% • CGST ${halfRate}% + SGST ${halfRate}%)`
                  : 'GST (0% • Tax Inactive)'}
              </span>
              <span className="font-mono font-semibold text-white">
                ₹{calculatedTax.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="border-t border-white/10 pt-3 mt-2 flex items-center justify-between">
              <span className="font-extrabold text-base text-white">Customer Pays</span>
              <span className="font-mono font-extrabold text-lg text-emerald-400">
                ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
