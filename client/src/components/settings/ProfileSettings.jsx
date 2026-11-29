import React from 'react'
import { 
  Camera, 
  Mail, 
  MapPin, 
  LogOut, 
  Store, 
  Phone, 
  Sparkles, 
  Globe, 
  Building2, 
  CheckCircle2, 
  ShieldCheck, 
  Image as ImageIcon,
  Flame,
  Clock
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'

export default function ProfileSettings({ 
  profileData, 
  setProfileData, 
  coverRef, 
  profileRef, 
  fssaiDocRef,
  handleImageUpload, 
  handleSignOut 
}) {
  return (
    <div className="space-y-8 animate-in fade-in-50 duration-500">
      {/* Hidden file inputs */}
      <input 
        type="file" 
        ref={coverRef} 
        className="hidden" 
        accept="image/*" 
        onChange={(e) => handleImageUpload(e, 'cover')} 
      />
      <input 
        type="file" 
        ref={profileRef} 
        className="hidden" 
        accept="image/*" 
        onChange={(e) => handleImageUpload(e, 'avatar')} 
      />
      <input
        type="file"
        ref={fssaiDocRef}
        className="hidden"
        accept="image/jpeg,image/png,image/webp,image/avif,application/pdf"
        onChange={(e) => handleImageUpload(e, 'fssaiDoc')}
      />

      {/* 🌟 1. RESTAURANT BRAND & COVER SHOWCASE CARD 🌟 */}
      <Card className="border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-300 rounded-3xl bg-white overflow-hidden">
        {/* Panoramic Cover Banner with Ambient Dark Overlay */}
        <div className="relative h-40 sm:h-44 md:h-48 w-full bg-[#090D1F] overflow-hidden group">
          {profileData.cover ? (
            <img 
              src={profileData.cover} 
              alt="Restaurant Cover" 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
            />
          ) : (
            <div className="w-full h-full bg-[radial-gradient(ellipse_at_top_right,rgba(99,91,255,0.28),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(245,196,94,0.16),transparent_50%)] bg-[#090D1F] flex items-center justify-center">
              <div className="text-center text-slate-400 space-y-1.5">
                <ImageIcon className="w-9 h-9 mx-auto opacity-45 text-[#F5C45E]" />
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-300">No Cover Banner Uploaded</p>
              </div>
            </div>
          )}

          {/* Gradient Lighting Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-black/25 pointer-events-none" />

          {/* Floating Change Cover Action */}
          <div className="absolute top-3.5 right-3.5 z-20">
            <Button 
              onClick={() => coverRef.current?.click()}
              className="h-9 px-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white backdrop-blur-md border border-white/20 text-xs font-bold shadow-lg hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-amber-400" /> 
              <span>Change Cover</span>
            </Button>
          </div>

          {/* Cover Quality Badge */}
          <div className="absolute top-3.5 left-3.5 z-20">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-widest text-emerald-400 shadow-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Cover Live on Menu</span>
            </div>
          </div>
        </div>

        {/* Brand Avatar & Core Overview Header */}
        <CardContent className="px-5 sm:px-7 pt-0 pb-6 relative z-10">
          <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-3.5 sm:gap-4 pt-3.5 sm:pt-4 mb-6">
            {/* Avatar with Camera Overlay */}
            <div className="relative group rounded-2xl border-4 border-white bg-white shadow-xl inline-block shrink-0 -mt-12 sm:-mt-14 w-fit self-start">
              <Avatar className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-slate-100">
                <AvatarImage src={profileData.avatar} className="object-cover" />
                <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-2xl font-black uppercase">
                  {profileData.name?.charAt(0) || 'S'}
                </AvatarFallback>
              </Avatar>

              {/* Upload Logo Camera Button */}
              <button 
                onClick={() => profileRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 bg-slate-900 hover:bg-black text-amber-400 rounded-xl shadow-lg border-2 border-white flex items-center justify-center hover:scale-110 active:scale-95 transition-all cursor-pointer"
                title="Change Brand Logo"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Restaurant Title & Meta Tags */}
            <div className="flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#090D1F] tracking-tight">
                    {profileData.name || 'Servora Restaurant'}
                  </h2>
                  <Badge className="bg-[#F5C45E]/15 text-[#9A6E0A] border border-[#F5C45E]/50 font-black text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-xs">
                    <ShieldCheck className="w-3 h-3 text-[#D49A1A]" /> Verified Merchant
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1 font-medium">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <Mail className="w-3.5 h-3.5 text-indigo-500" /> 
                    {profileData.email || 'No email configured'}
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" /> 
                    {profileData.address || 'Address not specified'}
                  </span>
                </div>
              </div>

              {/* Status Badge */}
              <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-xl text-[11px] font-bold shrink-0 shadow-2xs">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>POS &amp; Digital Menu Active</span>
              </div>
            </div>
          </div>

          <div className="h-px bg-slate-100 my-5" />

          {/* 📝 PROFILE INFORMATION FORM FIELDS 📝 */}
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                Restaurant Public Information
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                These business details are visible on your customer digital menus, invoices, and QR landing pages.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Business Name */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-indigo-500" />
                  Business Name
                </Label>
                <Input 
                  value={profileData.name} 
                  onChange={(e) => setProfileData({...profileData, name: e.target.value})}
                  placeholder="e.g. Tiger Bistro & Cafe"
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all" 
                />
              </div>

              {/* Phone Number */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-500" />
                  Direct Phone Number
                </Label>
                <Input 
                  value={profileData.phone} 
                  onChange={(e) => setProfileData({...profileData, phone: e.target.value})}
                  placeholder="+91 98881 03888"
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all" 
                />
              </div>

              {/* Contact Email */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-500" />
                  Contact Email
                </Label>
                <Input 
                  value={profileData.email} 
                  onChange={(e) => setProfileData({...profileData, email: e.target.value})}
                  placeholder="tigerbistro99@gmail.com"
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all" 
                />
              </div>

              {/* Tagline / Culinary Specialty */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Tagline & Specialty
                </Label>
                <Input 
                  value={profileData.description} 
                  onChange={(e) => setProfileData({...profileData, description: e.target.value})}
                  placeholder="Authentic Fine Dining & Cocktails"
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all" 
                />
              </div>

              {/* Physical Address */}
              <div className="space-y-2 md:col-span-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500" />
                  Physical Outlet Address
                </Label>
                <Input 
                  value={profileData.address} 
                  onChange={(e) => setProfileData({...profileData, address: e.target.value})}
                  placeholder="e.g. Shop 12, Main Market, Sector 4"
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all" 
                />
              </div>

              {/* Owner Full Name */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                  Owner Full Name
                </Label>
                <Input
                  value={profileData.owner_name || ''}
                  onChange={(e) => setProfileData({ ...profileData, owner_name: e.target.value })}
                  placeholder="e.g. Rajesh Sharma"
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all"
                />
              </div>

              {/* Restaurant Type */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                  Restaurant Category
                </Label>
                <select
                  value={profileData.restaurant_type || 'Fine Dining'}
                  onChange={(e) => setProfileData({ ...profileData, restaurant_type: e.target.value })}
                  className="w-full h-12 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 px-3 font-bold text-sm text-slate-900 shadow-xs transition-all outline-none"
                >
                  <option value="Fine Dining">Fine Dining</option>
                  <option value="Quick Service">Quick Service</option>
                  <option value="Bar & Lounge">Bar &amp; Lounge</option>
                  <option value="Cafe">Cafe</option>
                </select>
              </div>

              {/* City, State, PIN Code */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:col-span-2">
                <div className="space-y-2">
                  <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider">City</Label>
                  <Input
                    value={profileData.city || ''}
                    onChange={(e) => setProfileData({ ...profileData, city: e.target.value })}
                    placeholder="e.g. Bengaluru"
                    className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider">State</Label>
                  <Input
                    value={profileData.state || ''}
                    onChange={(e) => setProfileData({ ...profileData, state: e.target.value })}
                    placeholder="e.g. Karnataka"
                    className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider">PIN Code</Label>
                  <Input
                    value={profileData.pin_code || ''}
                    onChange={(e) => setProfileData({ ...profileData, pin_code: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                    placeholder="e.g. 560001"
                    maxLength={6}
                    className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all"
                  />
                </div>
              </div>

              {/* Optional FSSAI Registration & Certificate */}
              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    FSSAI Registration No.
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 normal-case">Optional</span>
                </Label>
                <Input
                  value={profileData.fssai_number || ''}
                  onChange={(e) => setProfileData({ ...profileData, fssai_number: e.target.value.toUpperCase() })}
                  placeholder="14-digit FSSAI License No. (optional)"
                  maxLength={20}
                  className="h-12 rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-indigo-500 font-bold text-slate-900 shadow-xs transition-all"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                    FSSAI Certificate
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 normal-case">Optional (JPG, PNG, PDF)</span>
                </Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fssaiDocRef?.current?.click()}
                    className="h-12 flex-1 rounded-xl border-slate-200 font-bold text-xs"
                  >
                    {profileData.fssai_doc_url ? 'Replace FSSAI Certificate' : 'Upload FSSAI Certificate'}
                  </Button>
                  {profileData.fssai_doc_url ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setProfileData({ ...profileData, fssai_doc_url: '', fssaiDocMeta: null })}
                      className="h-12 px-3 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold"
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
                {profileData.fssai_doc_url ? (
                  <p className="text-[11px] text-emerald-600 font-semibold">
                    {typeof profileData.fssai_doc_url === 'string' && profileData.fssai_doc_url.startsWith('supabase-storage://')
                      ? 'FSSAI certificate saved securely (click Remove or Replace to update)'
                      : 'FSSAI certificate attached (click Save to persist)'}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ⚠️ 2. ACCOUNT SECURITY & SESSION DANGER ZONE ⚠️ */}
      <Card className="border border-rose-200/80 bg-gradient-to-br from-white via-rose-50/20 to-white shadow-sm rounded-3xl overflow-hidden">
        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-black text-rose-900 tracking-tight flex items-center gap-2">
              <LogOut className="w-4 h-4 text-rose-600" />
              Account Session Management
            </h4>
            <p className="text-xs text-rose-700/80 font-medium">
              Terminate active login session from this device. You will need to sign in again with your credentials.
            </p>
          </div>

          <Button 
            onClick={handleSignOut}
            variant="outline"
            className="h-11 px-5 rounded-xl border-rose-300 text-rose-700 bg-white hover:bg-rose-600 hover:text-white hover:border-rose-600 font-bold text-xs uppercase tracking-wider transition-all shadow-xs shrink-0 cursor-pointer active:scale-95"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out of Console
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
