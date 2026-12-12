'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { PageTabKey } from '@/components/PageTabs'

interface Company {
  id: string
  name: string
  address?: string
}

interface CompanySwitcherProps {
  companyId: string
  activeTab: PageTabKey
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('')
}

export default function CompanySwitcher({
  companyId,
  activeTab,
}: CompanySwitcherProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    let active = true
    const loadCompanies = async () => {
      setLoading(true)
      setError(null)
      const { data, error: err } = await supabase
        .from('companies')
        .select('id, name, address')
        .order('name', { ascending: true })

      if (!active) return
      if (err) {
        setError('Gagal memuat perusahaan')
      } else {
        setCompanies(data || [])
      }
      setLoading(false)
    }

    loadCompanies()
    return () => {
      active = false
    }
  }, [companyId])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const activeCompany = companies.find((c) => c.id === companyId)
  const activeName = activeCompany?.name || (loading ? 'Memuat...' : 'Pilih Perusahaan')
  const isActiveShafa = activeName.toLowerCase().includes('shafa')

  const handleSelect = (targetId: string) => {
    setOpen(false)
    if (targetId === companyId) return
    router.push(`/company/${targetId}/${activeTab}`)
  }

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Pilih perusahaan, aktif: ${activeName}`}
        className="group inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-full border border-[#64748B] bg-[#1E293B] py-1.5 pl-2 pr-3.5 text-left text-white transition-colors hover:border-[#94A3B8] hover:bg-slate-800 active:scale-[0.99]"
      >
        {isActiveShafa ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white p-1">
            <img
              src="/logo-shafa.png"
              alt=""
              width={20}
              height={17}
              className="h-auto w-5 object-contain"
            />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[11px] font-bold text-[#0F172A]"
          >
            {getInitials(activeName)}
          </span>
        )}

        <span className="truncate text-xs sm:text-sm font-bold tracking-tight text-white">
          {activeName}
        </span>

        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          className={`shrink-0 text-[#CBD5E1] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Daftar perusahaan"
          className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl"
        >
          {loading ? (
            <p className="px-4 py-3.5 text-xs text-[#475569]">Memuat daftar perusahaan...</p>
          ) : error ? (
            <p role="alert" className="px-4 py-3.5 text-xs font-medium text-[#B91C1C]">
              {error}
            </p>
          ) : companies.length === 0 ? (
            <p className="px-4 py-3.5 text-xs text-[#475569]">Tidak ada perusahaan</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto p-1.5">
              {companies.map((comp) => {
                const isSelected = comp.id === companyId
                const isShafa = comp.name.toLowerCase().includes('shafa')
                return (
                  <li key={comp.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(comp.id)}
                      className={
                        'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ' +
                        (isSelected
                          ? 'bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'bg-white text-[#0F172A] hover:bg-slate-100')
                      }
                    >
                      {isShafa ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white p-1">
                          <img
                            src="/logo-shafa.png"
                            alt=""
                            width={24}
                            height={21}
                            className="h-auto w-6 object-contain"
                          />
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-[#0F172A]"
                        >
                          {getInitials(comp.name)}
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{comp.name}</p>
                        {comp.address && (
                          <p className="truncate text-[11px] text-[#475569]">{comp.address}</p>
                        )}
                      </div>

                      {isSelected && (
                        <svg
                          aria-hidden="true"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          className="shrink-0 text-[#1E3A8A]"
                        >
                          <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
