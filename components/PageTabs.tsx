'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'

export type PageTabKey = 'invoice' | 'sph'

interface PageTabsProps {
  active: PageTabKey
  companyId: string
}

const TABS: { key: PageTabKey; label: string; shortLabel: string }[] = [
  { key: 'invoice', label: 'Invoice', shortLabel: 'Invoice' },
  { key: 'sph', label: 'Surat Penawaran Harga', shortLabel: 'SPH' },
]

const DURATION_MS = 460

function easeOutBack(t: number) {
  const c1 = 1.15
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function easeInOutQuart(t: number) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export default function PageTabs({ active, companyId }: PageTabsProps) {
  const trackRef = useRef<HTMLElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const linkRefs = useRef<Partial<Record<PageTabKey, HTMLAnchorElement | null>>>({})
  const currentRectRef = useRef<{ left: number; right: number } | null>(null)
  const prevActiveRef = useRef<PageTabKey>(active)
  const rafRef = useRef<number | null>(null)

  const [ready, setReady] = useState(false)

  const readTabRect = (key: PageTabKey) => {
    const el = linkRefs.current[key]
    if (!el) return null
    return {
      left: el.offsetLeft,
      right: el.offsetLeft + el.offsetWidth,
    }
  }

  const applyPill = (left: number, right: number, scaleY = 1) => {
    const pill = pillRef.current
    if (!pill) return
    const width = Math.max(0, right - left)
    pill.style.transform = `translate3d(${left.toFixed(2)}px, 0, 0) scaleY(${scaleY.toFixed(3)})`
    pill.style.width = `${width.toFixed(2)}px`
  }

  // Pengukuran awal dan saat ukuran layar berubah
  useIsoLayoutEffect(() => {
    const syncStatic = () => {
      if (rafRef.current) return
      const rect = readTabRect(active)
      if (rect) {
        currentRectRef.current = rect
        applyPill(rect.left, rect.right, 1)
        setReady(true)
      }
    }

    syncStatic()

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncStatic) : null
    if (ro && trackRef.current) ro.observe(trackRef.current)
    window.addEventListener('resize', syncStatic)

    return () => {
      if (ro) ro.disconnect()
      window.removeEventListener('resize', syncStatic)
    }
  }, [active])

  // Animasi liquid stretch dengan konservasi volume saat tab aktif berganti
  useEffect(() => {
    if (prevActiveRef.current === active) return
    prevActiveRef.current = active

    const target = readTabRect(active)
    if (!target) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const from = currentRectRef.current
    if (!from || reducedMotion || (Math.abs(from.left - target.left) < 1 && Math.abs(from.right - target.right) < 1)) {
      currentRectRef.current = target
      applyPill(target.left, target.right, 1)
      return
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current)

    const movingRight = target.left >= from.left
    const start = performance.now()

    const frame = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION_MS))
      const lead = easeOutBack(t)
      const trail = easeInOutQuart(t)

      const tLeft = movingRight ? trail : lead
      const tRight = movingRight ? lead : trail

      const left = from.left + (target.left - from.left) * tLeft
      const right = from.right + (target.right - from.right) * tRight

      // Saat kapsul memanjang di tengah lintasan, tingginya menyusut halus seperti tetesan cairan
      const stretchFactor = Math.sin(Math.PI * t)
      const scaleY = 1 - 0.085 * stretchFactor

      currentRectRef.current = { left, right }
      applyPill(left, right, scaleY)

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame)
      } else {
        rafRef.current = null
        currentRectRef.current = target
        applyPill(target.left, target.right, 1)
      }
    }

    rafRef.current = requestAnimationFrame(frame)
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [active])

  return (
    <nav
      ref={trackRef}
      aria-label="Jenis dokumen"
      className="relative inline-flex w-full sm:w-auto items-center rounded-full border border-[#64748B]/75 bg-[#1E293B] p-1"
    >
      {/* Kapsul putih liquid yang meluncur di bawah teks aktif */}
      <span
        ref={pillRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-white shadow-sm will-change-transform"
        style={{
          opacity: ready ? 1 : 0,
          transformOrigin: 'center center',
        }}
      />

      {TABS.map((tab) => {
        const isActive = tab.key === active
        return (
          <Link
            key={tab.key}
            ref={(el) => {
              linkRefs.current[tab.key] = el
            }}
            href={`/company/${companyId}/${tab.key}`}
            aria-current={isActive ? 'page' : undefined}
            className={
              'relative z-10 flex min-h-11 flex-1 sm:flex-initial items-center justify-center rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-colors duration-200 ' +
              (isActive
                ? ready
                  ? 'text-[#0F172A]'
                  : 'bg-white text-[#0F172A]'
                : 'text-[#E2E8F0] hover:text-white')
            }
          >
            <span className="sm:hidden">{tab.shortLabel}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
