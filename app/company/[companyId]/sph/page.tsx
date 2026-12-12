'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, useParams } from 'next/navigation'
import SphModal from '@/components/SphModal'
import SphPreview, { type SphItem } from '@/components/SphPreview'
import type { PaperZoom, WorkspaceViewMode } from '@/components/InvoicePreview'
import ConfirmDeleteModal from '@/components/ConfirmDeleteModal'

function formatShortDate(dateStr: string) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function SphContent() {
  const params = useParams()
  const companyId = params?.companyId as string

  const [company, setCompany] = useState<any>(null)
  const [sphList, setSphList] = useState<any[]>([])
  const [itemsBySph, setItemsBySph] = useState<Record<string, SphItem[]>>({})
  const [selectedSphId, setSelectedSphId] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>('split')
  const [zoom, setZoom] = useState<PaperZoom>(100)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editData, setEditData] = useState<any | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const router = useRouter()

  const fetchCompanyAndSph = useCallback(async () => {
    if (!companyId) return
    setLoading(true)
    setError(null)

    const { data: compData, error: compErr } = await supabase
      .from('companies')
      .select('*')
      .eq('id', companyId)
      .single()

    if (compErr) {
      setError('Gagal memuat perusahaan: ' + compErr.message)
      setLoading(false)
      return
    }
    if (compData) setCompany(compData)

    const { data: sphData, error: sphErr } = await supabase
      .from('sph')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })

    if (sphErr) {
      setError('Gagal memuat arsip SPH: ' + sphErr.message)
      setLoading(false)
      return
    }

    const list = sphData || []
    setSphList(list)

    // Muat seluruh rincian barang SPH sekaligus agar total langsung tampil dan perpindahan instan 0ms
    const grouped: Record<string, SphItem[]> = {}
    if (list.length > 0) {
      const ids = list.map((s) => s.id)
      const { data: allItems } = await supabase
        .from('sph_items')
        .select('*')
        .in('sph_id', ids)

      if (allItems) {
        allItems.forEach((it: any) => {
          if (!grouped[it.sph_id]) grouped[it.sph_id] = []
          grouped[it.sph_id].push({
            item_name: it.item_name,
            quantity: Number(it.quantity) || 0,
            price: Number(it.price) || 0,
            total: Number(it.total) || 0,
          })
        })
      }
    }
    setItemsBySph(grouped)

    setSelectedSphId((prev) => {
      if (list.length === 0) return null
      if (prev && list.some((s) => s.id === prev)) return prev
      return list[0].id
    })

    setLoading(false)
  }, [companyId])

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/login')
        return
      }
      if (companyId) fetchCompanyAndSph()
    }
    checkAuth()
  }, [companyId, router, fetchCompanyAndSph])

  const computeSummary = (sph: any) => {
    const items = itemsBySph[sph.id] || []
    const grandTotal = items.reduce((acc, it) => acc + it.total, 0)
    return { items, grandTotal }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setActionError(null)

    await supabase.from('sph_items').delete().eq('sph_id', deleteTarget.id)
    const { error: delError } = await supabase.from('sph').delete().eq('id', deleteTarget.id)

    setDeleting(false)
    if (delError) {
      setActionError('Gagal menghapus SPH: ' + delError.message)
      setDeleteTarget(null)
      return
    }

    setDeleteTarget(null)
    fetchCompanyAndSph()
  }

  const handleOpenEdit = (sph: any) => {
    setEditData(sph)
    setIsModalOpen(true)
  }

  const handleOpenCreate = () => {
    setEditData(null)
    setIsModalOpen(true)
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredSph = normalizedQuery
    ? sphList.filter(
        (sph) =>
          (sph.sph_number || '').toLowerCase().includes(normalizedQuery) ||
          (sph.client_name || '').toLowerCase().includes(normalizedQuery) ||
          (sph.perihal || '').toLowerCase().includes(normalizedQuery)
      )
    : sphList

  const selectedSph = sphList.find((s) => s.id === selectedSphId) || null
  const selectedIndex = selectedSph
    ? filteredSph.findIndex((s) => s.id === selectedSph.id)
    : -1

  const handlePrevDoc = () => {
    if (selectedIndex > 0) {
      setSelectedSphId(filteredSph[selectedIndex - 1].id)
    }
  }

  const handleNextDoc = () => {
    if (selectedIndex >= 0 && selectedIndex < filteredSph.length - 1) {
      setSelectedSphId(filteredSph[selectedIndex + 1].id)
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-[1520px] flex-1 p-3 sm:p-5"
    >
      <h1 className="sr-only">{company?.name ? `SPH ${company.name}` : 'SPH'}</h1>

      {viewMode === 'table' ? (
        /* MODE TABEL BUKU BESAR PENUH */
        <section
          aria-label="Tabel Buku Besar SPH"
          className="no-print overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 sm:px-6">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-bold text-[#0F172A]">Arsip SPH</h2>
              <span className="rounded-full bg-[#F4F4F1] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#475569]">
                {filteredSph.length} dokumen
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-56 sm:w-64">
                <label htmlFor="table-search-sph" className="sr-only">
                  Cari SPH
                </label>
                <svg
                  aria-hidden="true"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
                <input
                  id="table-search-sph"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari SPH..."
                  className="min-h-11 w-full rounded-full border border-[#64748B] bg-[#F4F4F1] py-1.5 pl-9 pr-3.5 text-xs font-medium text-[#0F172A] placeholder:text-[#475569] focus:border-[#1E3A8A] focus:bg-white focus:ring-2 focus:ring-[#1E3A8A]/15"
                />
              </div>

              <div
                role="group"
                aria-label="Mode tampilan"
                className="inline-flex items-center rounded-full border border-slate-200 bg-[#F4F4F1] p-0.5"
              >
                {(['split', 'focus', 'table'] as WorkspaceViewMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setViewMode(m)}
                    aria-pressed={viewMode === m}
                    className={
                      'min-h-11 rounded-full px-3 text-xs font-semibold transition-colors ' +
                      (viewMode === m
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]')
                    }
                  >
                    {m === 'split' ? 'Split' : m === 'focus' ? 'Fokus' : 'Tabel'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172E6E]"
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
                <span>Buat SPH</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {filteredSph.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-[#0F172A]">Tidak ada SPH untuk ditampilkan</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8F8F6] font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                    <th className="py-3.5 pl-6 pr-3">No. SPH</th>
                    <th className="py-3.5 px-3">Tanggal</th>
                    <th className="py-3.5 px-3">Customer</th>
                    <th className="py-3.5 px-3">Perihal</th>
                    <th className="py-3.5 px-3 text-center">Barang</th>
                    <th className="py-3.5 px-3 text-right">Total Penawaran</th>
                    <th className="py-3.5 pl-3 pr-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {filteredSph.map((sph) => {
                    const { items, grandTotal } = computeSummary(sph)
                    const isSelected = sph.id === selectedSphId
                    return (
                      <tr
                        key={sph.id}
                        className={
                          'transition-colors ' +
                          (isSelected ? 'bg-[#EFF6FF]/65' : 'hover:bg-[#F8F8F6]')
                        }
                      >
                        <td className="py-3 pl-6 pr-3 font-mono text-xs font-bold text-[#0F172A] whitespace-nowrap">
                          {sph.sph_number}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                          {formatShortDate(sph.date)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#0F172A]">
                          {sph.client_name || '-'}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#475569] max-w-xs truncate">
                          {sph.perihal || '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-xs text-[#475569]">
                          {items.length}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs sm:text-sm font-bold tabular-nums text-[#0F172A] whitespace-nowrap">
                          Rp {grandTotal.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2 pl-3 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSphId(sph.id)
                                setViewMode('split')
                              }}
                              className="min-h-11 rounded-full px-3 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF]"
                            >
                              Lihat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(sph)}
                              aria-label={`Edit ${sph.sph_number}`}
                              className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] hover:bg-slate-200/70"
                            >
                              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 20h9" />
                                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(sph)}
                              aria-label={`Hapus ${sph.sph_number}`}
                              className="flex h-11 w-11 items-center justify-center rounded-full text-[#B91C1C] hover:bg-[#FEF2F2]"
                            >
                              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M3 6h18" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      ) : (
        /* MODE SPLIT & MODE FOKUS KERTAS */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {viewMode === 'split' && (
            <section
              aria-label="Arsip SPH"
              className="no-print lg:col-span-4 flex flex-col overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-xs lg:h-[calc(100dvh-100px)] lg:sticky lg:top-20"
            >
              {/* Header panel arsip */}
              <div className="border-b border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-base font-bold tracking-tight text-[#0F172A]">Arsip SPH</h2>
                    {!loading && (
                      <span className="rounded-full bg-[#F4F4F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#475569]">
                        {sphList.length}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      title="Buka tampilan tabel penuh"
                      aria-label="Buka tampilan tabel penuh"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-[#F4F4F1] text-[#0F172A] transition-colors hover:bg-slate-200/80"
                    >
                      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect width="18" height="18" x="3" y="3" rx="2" />
                        <path d="M3 9h18M3 15h18M9 3v18" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A] active:scale-[0.99]"
                    >
                      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                        <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                      </svg>
                      <span>Buat Baru</span>
                    </button>
                  </div>
                </div>

                {/* Capsule search */}
                <div className="relative">
                  <label htmlFor="search-sph" className="sr-only">
                    Cari SPH
                  </label>
                  <svg
                    aria-hidden="true"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                  </svg>
                  <input
                    id="search-sph"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor, customer, perihal..."
                    className="min-h-11 w-full rounded-full border border-[#64748B] bg-[#F4F4F1] py-2 pl-9 pr-3.5 text-xs sm:text-sm font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#475569] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-300 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
                  >
                    {actionError}
                  </div>
                )}
              </div>

              {/* Daftar kartu arsip SPH */}
              <div className="flex-1 overflow-y-auto max-h-[400px] lg:max-h-none p-2.5">
                {loading ? (
                  <div role="status" aria-live="polite" className="p-2 space-y-2.5">
                    <p className="text-xs font-medium text-[#475569]">Memuat arsip SPH...</p>
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} aria-hidden="true" className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                        <div className="h-3.5 w-1/2 rounded-full bg-slate-200" />
                        <div className="h-4 w-3/4 rounded-full bg-slate-100" />
                        <div className="h-3.5 w-1/3 rounded-full bg-slate-200" />
                      </div>
                    ))}
                  </div>
                ) : error ? (
                  <div role="alert" className="m-2 rounded-xl border border-red-300 bg-[#FEF2F2] p-4 text-[#B91C1C]">
                    <p className="text-sm font-bold">Arsip gagal dimuat</p>
                    <p className="mt-1 text-xs">{error}</p>
                    <button
                      type="button"
                      onClick={fetchCompanyAndSph}
                      className="mt-3 min-h-11 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                    >
                      Muat Ulang
                    </button>
                  </div>
                ) : sphList.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">Belum ada SPH</p>
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="mt-3 min-h-11 rounded-full bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172E6E]"
                    >
                      Buat SPH
                    </button>
                  </div>
                ) : filteredSph.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">Tidak ditemukan</p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="mt-3 min-h-11 rounded-full border border-[#64748B] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-100"
                    >
                      Reset
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {filteredSph.map((sph) => {
                      const isSelected = selectedSph?.id === sph.id
                      const { items, grandTotal } = computeSummary(sph)

                      return (
                        <li
                          key={sph.id}
                          className={
                            'group rounded-xl border transition-all ' +
                            (isSelected
                              ? 'border-[#1E3A8A] bg-[#EFF6FF]/75 ring-1 ring-[#1E3A8A]/20'
                              : 'border-slate-200/90 bg-white hover:border-slate-400 hover:bg-[#F8F8F6]')
                          }
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedSphId(sph.id)}
                            aria-current={isSelected ? 'true' : undefined}
                            className="w-full px-3.5 pt-3 pb-2 text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={
                                  'font-mono text-xs font-bold truncate ' +
                                  (isSelected ? 'text-[#1E3A8A]' : 'text-[#0F172A]')
                                }
                              >
                                {sph.sph_number}
                              </span>
                              <span className="font-mono text-[11px] text-[#475569] shrink-0">
                                {formatShortDate(sph.date)}
                              </span>
                            </div>

                            <p className="mt-1 truncate text-sm font-bold text-[#0F172A]">
                              {sph.client_name || 'Tanpa nama customer'}
                            </p>

                            {sph.perihal && (
                              <p className="mt-0.5 truncate text-xs text-[#475569]">{sph.perihal}</p>
                            )}

                            <p className="mt-1.5 font-mono text-[11px] text-[#475569]">
                              {items.length} barang
                            </p>
                          </button>

                          <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 px-3.5 py-1.5">
                            <span className="font-mono text-xs sm:text-[13px] font-bold tabular-nums text-[#0F172A]">
                              Rp {grandTotal.toLocaleString('id-ID')}
                            </span>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(sph)}
                                aria-label={`Edit SPH ${sph.sph_number}`}
                                title="Edit SPH"
                                className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-white hover:text-[#1E3A8A]"
                              >
                                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M12 20h9" />
                                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(sph)}
                                aria-label={`Hapus SPH ${sph.sph_number}`}
                                title="Hapus SPH"
                                className="flex h-11 w-11 items-center justify-center rounded-full text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                              >
                                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M3 6h18" />
                                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </section>
          )}

          {/* Panggung meja dokumen A4 */}
          <section
            aria-label="Pratinjau SPH"
            className={viewMode === 'focus' ? 'lg:col-span-12 min-w-0' : 'lg:col-span-8 min-w-0'}
          >
            {selectedSph ? (
              <SphPreview
                data={{
                  ...selectedSph,
                  company: company,
                  items: itemsBySph[selectedSph.id] || [],
                }}
                zoom={zoom}
                onZoomChange={setZoom}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onEdit={() => handleOpenEdit(selectedSph)}
                navInfo={
                  selectedIndex >= 0
                    ? {
                        index: selectedIndex,
                        total: filteredSph.length,
                        onPrev: handlePrevDoc,
                        onNext: handleNextDoc,
                      }
                    : undefined
                }
              />
            ) : (
              <div className="paper-desk-surface no-print flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-300/80 p-8 text-center">
                <p className="text-sm font-semibold text-[#475569]">Belum ada SPH dipilih</p>
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="mt-4 min-h-11 rounded-full bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
                >
                  Buat SPH
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      <SphModal
        companyId={companyId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchCompanyAndSph}
        editData={editData}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={`Hapus SPH ${deleteTarget?.sph_number || ''}?`}
        description={`Dokumen untuk ${deleteTarget?.client_name || 'customer ini'} beserta rincian barangnya akan dihapus permanen.`}
        confirmLabel="Hapus SPH"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </main>
  )
}

export default function SphPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-6 text-sm font-medium text-[#475569]">
          Memuat ruang kerja SPH...
        </div>
      }
    >
      <SphContent />
    </Suspense>
  )
}
