'use client'


import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'


export type PageTabKey = 'invoice' | 'sph'


interface PageTabsProps {
  active: PageTabKey
  companyId: string
}


type Rects = Partial<Record<PageTabKey, { l: number; r: number }>>
type Bump = { x1: number; x2: number }


const TABS: { key: PageTabKey; label: string }[] = [
  { key: 'invoice', label: 'Invoice' },
  { key: 'sph', label: 'Surat Penawaran Harga (SPH)' },
]


const BUMP = 8 // tinggi tonjolan di atas bar (px)
const BAR_H = 38 // tinggi bar (px)
const RADIUS = 14 // lengkung sudut bar (px)
const OVERHANG = 10 // tonjolan melebar melewati tepi tab (px)
const DURATION = 600 // durasi aliran antar tab (ms)


const GRADIENT = 'linear-gradient(90deg, #6E5BFF 0%, #38C6FF 100%)'


const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect


// Membuat bentuk bar + tonjolan dalam satu path SVG
function buildPath(w: number, x1: number, x2: number) {
  const top = BUMP
  const bottom = BUMP + BAR_H
  const r = RADIUS
  const a = Math.max(x1, r)
  const b = Math.min(x2, w - r)


  const base = [
    'L ' + (w - r) + ' ' + top,
    'Q ' + w + ' ' + top + ' ' + w + ' ' + (top + r),
    'L ' + w + ' ' + (bottom - r),
    'Q ' + w + ' ' + bottom + ' ' + (w - r) + ' ' + bottom,
    'L ' + r + ' ' + bottom,
    'Q 0 ' + bottom + ' 0 ' + (bottom - r),
    'L 0 ' + (top + r),
    'Q 0 ' + top + ' ' + r + ' ' + top,
    'Z',
  ]


  if (b - a < 6) return ['M ' + r + ' ' + top].concat(base).join(' ')


  const s = Math.min(14, (b - a) / 2 - 1)


  return [
    'M ' + r + ' ' + top,
    'L ' + a + ' ' + top,
    'C ' + (a + s * 0.55) + ' ' + top + ' ' + (a + s * 0.45) + ' 0 ' + (a + s) + ' 0',
    'L ' + (b - s) + ' 0',
    'C ' + (b - s * 0.45) + ' 0 ' + (b - s * 0.55) + ' ' + top + ' ' + b + ' ' + top,
  ]
    .concat(base)
    .join(' ')
}


const easeOutBack = (t: number) => {
  const c1 = 1.1
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2


export default function PageTabs({ active, companyId }: PageTabsProps) {
  const router = useRouter()
  const wrapRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const tabRefs = useRef<Partial<Record<PageTabKey, HTMLButtonElement | null>>>({})
  const rafRef = useRef<number | null>(null)
  const animatingRef = useRef(false)
  const rectsRef = useRef<Rects>({})
  const bumpRef = useRef<Bump | null>(null)
  const widthRef = useRef(0)
  const shownRef = useRef<PageTabKey>(active)
  const lockUntilRef = useRef(0)
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)


  const [width, setWidth] = useState(0)
  const [bump, setBump] = useState<Bump | null>(null)
  const [shown, setShown] = useState<PageTabKey>(active)


  // Ukur posisi tab, lalu taruh tonjolan di tab aktif (sebelum browser menggambar)
  const measure = () => {
    const wrap = wrapRef.current
    if (!wrap) return
    const w = wrap.offsetWidth
    widthRef.current = w
    setWidth(w)


    const next: Rects = {}
    TABS.forEach((t) => {
      const el = tabRefs.current[t.key]
      if (el) next[t.key] = { l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth }
    })
    rectsRef.current = next


    if (!animatingRef.current) {
      const t = next[shownRef.current]
      if (t) {
        const b = { x1: t.l - OVERHANG, x2: t.r + OVERHANG }
        bumpRef.current = b
        setBump(b)
      }
    }
  }


  // Setiap kali komponen tampil / halaman aktif berubah: reset semua status supaya
  // tidak ada kunci yang tersisa dari klik sebelumnya
  useIsoLayoutEffect(() => {
    animatingRef.current = false
    lockUntilRef.current = 0
    shownRef.current = active
    setShown(active)
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
      animatingRef.current = false
    }
  }, [active])


  // Siapkan halaman tujuan lebih awal supaya perpindahan terasa instan
  useEffect(() => {
    TABS.forEach((t) => {
      if (t.key !== active) router.prefetch('/company/' + companyId + '/' + t.key)
    })
  }, [active, companyId, router])


  const go = (key: PageTabKey) => {
    const now = Date.now()
    if (key === active) return // sudah di halaman ini
    if (animatingRef.current || now < lockUntilRef.current) return


    // Kunci sementara supaya klik beruntun tidak bertumpuk (otomatis lepas sendiri)
    lockUntilRef.current = now + DURATION + 1500


    const path = '/company/' + companyId + '/' + key
    const navigate = () => {
      router.push(path)
      // Cadangan: kalau perpindahan macet (sering terjadi di mode dev), muat ulang langsung ke tujuan
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
      navTimerRef.current = setTimeout(() => {
        window.location.assign(path)
      }, 6000)
    }


    const target = rectsRef.current[key]
    const el = pathRef.current
    const w = widthRef.current


    shownRef.current = key
    setShown(key) // label naik/turun lewat CSS transition


    if (!target || !el || !w) {
      navigate()
      return
    }


    const from = rectsRef.current[active]
    const a = bumpRef.current || (from ? { x1: from.l - OVERHANG, x2: from.r + OVERHANG } : null)
    const to = { x1: target.l - OVERHANG, x2: target.r + OVERHANG }


    // Kalau tonjolan sudah di tujuan, tidak perlu animasi
    if (!a || (Math.abs(a.x1 - to.x1) < 1 && Math.abs(a.x2 - to.x2) < 1)) {
      navigate()
      return
    }


    const dir = to.x2 >= a.x2 ? 1 : -1
    animatingRef.current = true
    const start = performance.now()


    // Animasi dijalankan di halaman lama (yang sudah diam), langsung ke DOM tanpa re-render React
    const step = (t0: number) => {
      const t = Math.max(0, Math.min(1, (t0 - start) / DURATION))
      const lead = easeOutBack(t) // sisi depan: cepat + sedikit memantul
      const lag = easeInOutCubic(t) // sisi belakang: tertinggal, jadi tonjolan terulur
      const tR = dir === 1 ? lead : lag
      const tL = dir === 1 ? lag : lead
      const x1 = a.x1 + (to.x1 - a.x1) * tL
      const x2 = a.x2 + (to.x2 - a.x2) * tR
      el.setAttribute('d', buildPath(w, x1, x2))


      if (t < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        bumpRef.current = to
        setBump(to)
        animatingRef.current = false
        navigate()
      }
    }
    rafRef.current = requestAnimationFrame(step)
  }


  const measured = width > 0 && bump !== null
  const totalH = BUMP + BAR_H


  return (
    <div ref={wrapRef} className="relative" style={{ height: totalH }}>
      {measured && (
        <>
          {/* Glow statis (tidak ikut dianimasikan, jadi ringan) */}
          <div
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{
              left: 4,
              right: 4,
              top: BUMP,
              height: BAR_H,
              borderRadius: RADIUS,
              background: GRADIENT,
              filter: 'blur(12px)',
              opacity: 0.4,
              transform: 'translateY(6px)',
            }}
          />
          <svg
            width={width}
            height={totalH}
            viewBox={'0 0 ' + width + ' ' + totalH}
            className="absolute left-0 top-0 pointer-events-none"
            style={{ overflow: 'visible' }}
          >
            <defs>
              <linearGradient id="pageTabsGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                <stop offset="0%" stopColor="#6E5BFF" />
                <stop offset="100%" stopColor="#38C6FF" />
              </linearGradient>
            </defs>
            <path ref={pathRef} d={buildPath(width, bump!.x1, bump!.x2)} fill="url(#pageTabsGrad)" />
          </svg>
        </>
      )}


      <div
        className="relative z-10 flex items-center gap-1 px-3"
        style={{
          marginTop: BUMP,
          height: BAR_H,
          // cadangan sebelum diukur (mencegah teks putih "hilang" saat render pertama)
          ...(measured ? {} : { background: GRADIENT, borderRadius: RADIUS }),
        }}
      >
        {TABS.map((t) => {
          const isActive = t.key === shown
          return (
            <button
              key={t.key}
              ref={(el) => {
                tabRefs.current[t.key] = el
              }}
              type="button"
              onClick={() => go(t.key)}
              aria-current={isActive ? 'page' : undefined}
              className="px-4 h-full text-xs font-semibold text-white whitespace-nowrap"
              style={{
                opacity: isActive ? 1 : 0.8,
                transform: isActive ? 'translateY(-3px)' : 'translateY(0)',
                transition: 'transform 300ms ease, opacity 300ms ease',
              }}
            >
              {t.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}