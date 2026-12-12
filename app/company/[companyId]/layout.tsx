'use client'

import { Suspense } from 'react'
import { useParams, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import CompanySwitcher from '@/components/CompanySwitcher'
import PageTabs, { type PageTabKey } from '@/components/PageTabs'

function StudioTopBar() {
  const params = useParams()
  const pathname = usePathname()
  const companyId = (params?.companyId as string) || ''
  const activeTab: PageTabKey = pathname?.endsWith('/sph') ? 'sph' : 'invoice'

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.assign('/login')
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A] text-white">
      <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Kiri: Pemilih Perusahaan */}
        <div className="flex min-w-0 flex-1 sm:flex-initial items-center">
          <CompanySwitcher companyId={companyId} activeTab={activeTab} />
        </div>

        {/* Tengah: Liquid Capsule Switcher Invoice <-> SPH */}
        <div className="order-3 w-full sm:order-2 sm:w-auto flex justify-center">
          <PageTabs active={activeTab} companyId={companyId} />
        </div>

        {/* Kanan: Keluar */}
        <div className="order-2 sm:order-3 flex items-center justify-end">
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar dari aplikasi"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#64748B] bg-[#1E293B] px-3.5 py-1.5 text-xs font-semibold text-[#FCA5A5] transition-colors hover:border-red-400 hover:bg-[#7F1D1D] hover:text-[#FECACA] active:scale-[0.98]"
          >
            <svg
              aria-hidden="true"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" />
              <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" />
            </svg>
            <span className="hidden md:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default function CompanyWorkspaceLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh bg-[#F4F4F1] flex flex-col">
      <Suspense fallback={<div className="no-print h-16 bg-[#0F172A]" />}>
        <StudioTopBar />
      </Suspense>
      {children}
    </div>
  )
}
