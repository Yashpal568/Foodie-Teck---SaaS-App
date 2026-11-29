import { useState } from 'react'
import { QrCode, Sparkles, Flame, Printer, X } from 'lucide-react'
import { toast } from 'sonner'

const MENU_ITEMS = [
  {
    id: 'butter-chicken',
    name: 'Smoked Butter Chicken & Truffle Naan',
    category: 'mains',
    price: 580,
    gstRate: 0.05,
    tag: 'Bestseller',
    img: '/images/dish-truffle-pizza.jpg',
  },
  {
    id: 'burrata-pizza',
    name: 'Wood-Fired Burrata & Chili Honey Pizza',
    category: 'woodfired',
    price: 640,
    gstRate: 0.05,
    tag: 'Chef Pick',
    img: '/images/dish-burrata-pasta.jpg',
  },
  {
    id: 'masala-martini',
    name: 'Spiced Saffron & Espresso Martini',
    category: 'drinks',
    price: 340,
    gstRate: 0.18,
    tag: '18% Bev GST',
    img: '/images/dish-cold-brew.jpg',
  },
]

const UPSELL_ITEM = {
  id: 'truffle-fries',
  name: 'Truffle Parmesan Fries',
  category: 'mains',
  price: 180,
  gstRate: 0.05,
}

const CATEGORIES = [
  { id: 'all', label: 'All Dishes' },
  { id: 'mains', label: 'Signature Mains' },
  { id: 'woodfired', label: 'Wood-Fired' },
  { id: 'drinks', label: 'Craft Drinks' },
]

const INITIAL_KDS_ORDERS = [
  {
    id: 'KOT-1042',
    table: 'T03',
    items: ['2× Wood-Fired Burrata Pizza', '1× Truffle Fries'],
    status: 'Cooking',
    time: '3m ago',
    total: 1533,
  },
  {
    id: 'KOT-1043',
    table: 'T05',
    items: ['1× Smoked Butter Chicken', '2× Espresso Martini'],
    status: 'Ready',
    time: '1m ago',
    total: 1381,
  },
]

const INITIAL_FLOOR_TABLES = [
  { id: 'T01', status: 'Served' },
  { id: 'T02', status: 'Open' },
  { id: 'T03', status: 'Cooking' },
  { id: 'T04', status: 'Open' },
  { id: 'T05', status: 'Served' },
  { id: 'T07', status: 'Open' },
]

const STATUS_FLOW = ['Pending', 'Cooking', 'Ready', 'Served']

const STATUS_STYLES = {
  Pending: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
  Cooking: 'bg-brand-500/25 text-brand-200 border-brand-500/45',
  Ready: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  Served: 'bg-white/10 text-slate-300 border-white/15',
}

const formatINR = (num) => '₹' + Math.round(num).toLocaleString('en-IN')

export function getCartMetrics(cart) {
  const allCatalog = [...MENU_ITEMS, UPSELL_ITEM]
  let count = 0
  let subtotal = 0
  let foodGst = 0
  let bevGst = 0
  const lines = []

  Object.keys(cart).forEach((id) => {
    const qty = cart[id]
    if (qty > 0) {
      const item = allCatalog.find((x) => x.id === id)
      if (item) {
        const lineSub = item.price * qty
        count += qty
        subtotal += lineSub
        if (item.gstRate === 0.18) bevGst += lineSub * 0.18
        else foodGst += lineSub * 0.05
        lines.push({ name: item.name, qty, lineSub, gstRate: item.gstRate })
      }
    }
  })

  const totalGst = Math.round(foodGst + bevGst)
  return {
    count,
    subtotal,
    foodGst: Math.round(foodGst),
    bevGst: Math.round(bevGst),
    totalGst,
    grandTotal: subtotal + totalGst,
    lines,
  }
}

export function GstReceiptModal({ open, onClose, cartMetrics }) {
  if (!open) return null

  const sampleLines =
    cartMetrics && cartMetrics.count > 0
      ? cartMetrics.lines
      : [
          { name: 'Smoked Butter Chicken & Naan', qty: 1, lineSub: 580, gstRate: 0.05 },
          { name: 'Wood-Fired Burrata Pizza', qty: 1, lineSub: 640, gstRate: 0.05 },
          { name: 'Spiced Saffron Martini', qty: 1, lineSub: 340, gstRate: 0.18 },
        ]

  const sub = sampleLines.reduce((acc, l) => acc + l.lineSub, 0)
  const fGst = Math.round(
    sampleLines.filter((l) => l.gstRate === 0.05).reduce((a, l) => a + l.lineSub * 0.05, 0)
  )
  const bGst = Math.round(
    sampleLines.filter((l) => l.gstRate === 0.18).reduce((a, l) => a + l.lineSub * 0.18, 0)
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="max-w-sm w-full relative" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close receipt preview"
          className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-navy-900 border border-white/20 text-white flex items-center justify-center hover:bg-navy-800 z-10 shadow-lg"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="thermal-paper rounded-2xl p-6 shadow-2xl text-xs leading-relaxed border border-slate-200">
          <div className="text-center border-b border-dashed border-slate-400 pb-3 mb-3">
            <p className="text-sm font-bold tracking-wider">SERVORA BISTRO &amp; BAR</p>
            <p>GSTIN: 09AABCS1429B1Z5</p>
            <p>Table 07 • 80mm Thermal Tax Invoice</p>
          </div>
          <div className="space-y-1.5 border-b border-dashed border-slate-400 pb-3 mb-3">
            {sampleLines.map((l) => (
              <div key={l.name} className="flex justify-between gap-2">
                <span>{l.qty}x {l.name}</span>
                <span>{formatINR(l.lineSub)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-b border-dashed border-slate-400 pb-3 mb-3">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatINR(sub)}</span>
            </div>
            <div className="flex justify-between">
              <span>Food GST (5%)</span>
              <span>{formatINR(fGst)}</span>
            </div>
            <div className="flex justify-between">
              <span>Beverage GST (18%)</span>
              <span>{formatINR(bGst)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm pt-1.5">
              <span>GRAND TOTAL</span>
              <span>{formatINR(sub + fGst + bGst)}</span>
            </div>
          </div>
          <div className="text-center text-[11px] text-slate-600">
            <p>Paid via Direct UPI • 0% Aggregator Fee</p>
            <p className="mt-1 font-bold">Powered by Servora Restaurant OS</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function QrToKdsSandbox({ onOpenGstModal }) {
  const [activeCategory, setActiveCategory] = useState('all')
  const [cart, setCart] = useState({ 'butter-chicken': 1 })
  const [liveRevenue, setLiveRevenue] = useState(48650)
  const [nextOrderNum, setNextOrderNum] = useState(1044)
  const [kdsOrders, setKdsOrders] = useState(INITIAL_KDS_ORDERS)
  const [floorTables, setFloorTables] = useState(INITIAL_FLOOR_TABLES)
  const [localGstOpen, setLocalGstOpen] = useState(false)

  const metrics = getCartMetrics(cart)
  const filteredMenu =
    activeCategory === 'all' ? MENU_ITEMS : MENU_ITEMS.filter((i) => i.category === activeCategory)
  const activeCount = kdsOrders.filter((o) => o.status !== 'Served').length

  const updateQty = (id, delta) => {
    setCart((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta),
    }))
  }

  const handleAddUpsell = () => {
    updateQty(UPSELL_ITEM.id, 1)
    toast.success('Added Truffle Parmesan Fries (₹180) to Table 07')
  }

  const handleFireOrder = () => {
    if (metrics.count === 0) return
    const kotId = `KOT-${nextOrderNum}`
    setNextOrderNum((n) => n + 1)
    setKdsOrders((prev) => [
      {
        id: kotId,
        table: 'T07',
        items: metrics.lines.map((l) => `${l.qty}× ${l.name}`),
        status: 'Pending',
        time: 'Just now',
        total: metrics.grandTotal,
      },
      ...prev,
    ])
    setLiveRevenue((rev) => rev + metrics.grandTotal)
    setFloorTables((prev) =>
      prev.map((t) => (t.id === 'T07' ? { ...t, status: 'Cooking' } : t))
    )
    setCart({})
    toast.success(`Chime! ${kotId} (Table 07 • ${formatINR(metrics.grandTotal)}) synced to KDS`)
  }

  const handleAdvanceStatus = (orderId) => {
    let updatedOrder = null
    setKdsOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o
        const nextIdx = (STATUS_FLOW.indexOf(o.status) + 1) % STATUS_FLOW.length
        const nextStatus = STATUS_FLOW[nextIdx]
        updatedOrder = { ...o, status: nextStatus }
        return updatedOrder
      })
    )
    if (updatedOrder) {
      setFloorTables((prev) =>
        prev.map((t) =>
          t.id === updatedOrder.table
            ? { ...t, status: updatedOrder.status === 'Served' ? 'Served' : 'Cooking' }
            : t
        )
      )
      toast.info(`${updatedOrder.id} updated to ${updatedOrder.status}`)
    }
  }

  const openReceipt = () => {
    if (onOpenGstModal) {
      onOpenGstModal(metrics)
    } else {
      setLocalGstOpen(true)
    }
  }

  return (
    <section id="live-demo" className="py-20 lg:py-28 bg-slate-50/80 border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 mb-3">
              Interactive Product Sandbox
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-navy-900">
              Scan on the table. <span className="italic brand-gradient-text">Fire in the kitchen.</span>
            </h2>
            <p className="mt-3 text-slate-600 text-base sm:text-lg">
              Test the real Servora loop right here: add dishes on the Diner QR Menu (left) and watch the order sync to the Live Kitchen Display &amp; Floor Command Center (right) in milliseconds.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-brand-200 text-xs sm:text-sm font-semibold text-brand-700 shadow-sm self-start lg:self-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-500 kds-pulse" />
            <span>Live Interactive Simulation • Click to Test</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Bright Crisp Diner Mobile QR Menu */}
          <div className="lg:col-span-5 surface-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200/80 flex items-center justify-center">
                  <QrCode className="w-4 h-4 text-brand-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-navy-900">Table 07 • Diner QR Menu</p>
                  <p className="text-xs text-slate-500">Zero app download • Instant browser load</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                Open
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-3">
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                      isActive
                        ? 'bg-navy-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>

            {/* Menu Items List */}
            <div className="space-y-3">
              {filteredMenu.map((item) => {
                const qty = cart[item.id] || 0
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:border-brand-200 transition-colors"
                  >
                    <img
                      src={item.img}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 mb-1">
                        {item.tag}
                      </span>
                      <p className="text-sm font-semibold text-navy-900 truncate">{item.name}</p>
                      <p className="text-xs font-medium text-slate-500 mt-0.5">{formatINR(item.price)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, -1)}
                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-navy-900 text-sm font-bold"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-xs font-bold text-navy-900">{qty}</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="px-2.5 h-7 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Smart Upsell Banner */}
            <div className="mt-4 p-3.5 rounded-2xl bg-brand-50 border border-brand-200/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-brand-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Smart Upsell (+24% Avg. Bill)
                </p>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  Pair with Truffle Parmesan Fries • ₹180
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddUpsell}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 transition-colors shrink-0"
              >
                + Add
              </button>
            </div>

            {/* Cart Summary & Fire Order */}
            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                <span>
                  {metrics.count} item{metrics.count === 1 ? '' : 's'} selected
                </span>
                <span>GST (5% / 18%): {formatINR(metrics.totalGst)}</span>
              </div>
              <div className="flex items-center justify-between mb-3.5">
                <span className="text-sm font-semibold text-slate-700">Total Payable (UPI / Direct)</span>
                <span className="font-display text-lg font-extrabold text-navy-900">
                  {formatINR(metrics.grandTotal)}
                </span>
              </div>
              <button
                type="button"
                disabled={metrics.count === 0}
                onClick={handleFireOrder}
                className="w-full py-3.5 rounded-full font-semibold text-sm bg-navy-900 text-white hover:bg-navy-800 transition-all shadow-navy flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Flame className="w-4 h-4 text-brand-200" />
                <span>Fire Order to Kitchen (KDS)</span>
              </button>
            </div>
          </div>

          {/* Right: Sleek Midnight Navy KDS & Floor Command Center */}
          <div className="lg:col-span-7 navy-panel rounded-3xl p-5 sm:p-6 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    Kitchen Display System (KDS) &amp; Floor Command
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Live Sync
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any ticket status pill to advance: Pending → Cooking → Ready → Served
                </p>
              </div>
              <button
                type="button"
                onClick={openReceipt}
                className="px-3.5 py-2 rounded-full text-xs font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition-colors flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-brand-200" />
                <span>80mm GST Bill</span>
              </button>
            </div>

            {/* Top Telemetry Strip */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
                <p className="text-[11px] text-slate-400">Live Shift Revenue</p>
                <p className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
                  {formatINR(liveRevenue)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
                <p className="text-[11px] text-slate-400">Active KDS Tickets</p>
                <p className="font-display text-lg sm:text-xl font-bold text-brand-200 mt-0.5">
                  {activeCount}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
                <p className="text-[11px] text-slate-400">Avg. Prep Sync</p>
                <p className="font-display text-lg sm:text-xl font-bold text-emerald-400 mt-0.5">
                  0.4s
                </p>
              </div>
            </div>

            {/* Live Floor Table Strip */}
            <div className="mb-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Live Floor Status</span>
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    Served
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-brand-500" />
                    Cooking
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-slate-500" />
                    Open
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {floorTables.map((t) => {
                  const dot =
                    t.status === 'Served'
                      ? 'bg-emerald-400'
                      : t.status === 'Cooking' || t.status === 'Pending'
                      ? 'bg-brand-500'
                      : 'bg-slate-500'
                  const border =
                    t.id === 'T07'
                      ? 'border-brand-500/60 bg-brand-600/20'
                      : 'border-white/10 bg-white/[0.05]'
                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl border ${border} px-2.5 py-2 flex items-center justify-between`}
                    >
                      <span className="text-xs font-bold text-white">{t.id}</span>
                      <span className={`w-2 h-2 rounded-full ${dot}`} />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Active KDS Ticket Queue */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Live Kitchen Ticket Queue
              </p>
              <div className="space-y-3">
                {kdsOrders.slice(0, 4).map((o) => (
                  <div
                    key={o.id}
                    className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-brand-200">{o.id}</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-white font-semibold">
                          {o.table}
                        </span>
                        <span className="text-[11px] text-slate-400">{o.time}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-200 mt-1.5">
                        {o.items.join(' • ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-semibold text-slate-300">
                        {formatINR(o.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(o.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${STATUS_STYLES[o.status]} hover:brightness-110 transition-all`}
                      >
                        {o.status} ↻
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {!onOpenGstModal && (
        <GstReceiptModal
          open={localGstOpen}
          onClose={() => setLocalGstOpen(false)}
          cartMetrics={metrics}
        />
      )}
    </section>
  )
}
