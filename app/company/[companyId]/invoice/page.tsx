'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, useParams } from 'next/navigation'
import InvoiceModal from '@/components/InvoiceModal'
import InvoicePreview, {
  type InvoiceItem,
  type PaperZoom,
  type WorkspaceViewMode,
} from '@/components/InvoicePreview'
import ConfirmDeleteModal from '@/components/ConfirmDeleteModal'

type InvoiceFilter = 'all' | 'dp' | 'prev'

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

function InvoiceContent() {
  const params = useParams()
  const companyId = params?.companyId as string

  const [company, setCompany] = useState<any>(null)
  const [invoiceList, setInvoiceList] = useState<any[]>([])
  const [itemsByInvoice, setItemsByInvoice] = useState<Record<string, InvoiceItem[]>>({})
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState<InvoiceFilter>('all')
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

  const fetchCompanyAndInvoices = useCallback(async () => {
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

    const { data: invData, error: invErr } = await supabase
      .from('invoices')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })

    if (invErr) {
      setError('Gagal memuat arsip invoice: ' + invErr.message)
      setLoading(false)
      return
    }

    const list = invData || []
    setInvoiceList(list)

    // Muat seluruh rincian barang sekaligus agar total Rupiah langsung muncul dan klik arsip instan 0ms
    const grouped: Record<string, InvoiceItem[]> = {}
    if (list.length > 0) {
      const ids = list.map((i) => i.id)
      const { data: allItems } = await supabase
        .from('invoice_items')
        .select('*')
        .in('invoice_id', ids)

      if (allItems) {
        allItems.forEach((it: any) => {
          if (!grouped[it.invoice_id]) grouped[it.invoice_id] = []
          grouped[it.invoice_id].push({
            item_name: it.item_name,
            quantity: Number(it.quantity) || 0,
            price: Number(it.price) || 0,
            total: Number(it.total) || 0,
          })
        })
      }
    }
    setItemsByInvoice(grouped)

    setSelectedInvoiceId((prev) => {
      if (list.length === 0) return null
      if (prev && list.some((i) => i.id === prev)) return prev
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
      if (companyId) fetchCompanyAndInvoices()
    }
    checkAuth()
  }, [companyId, router, fetchCompanyAndInvoices])

  const computeSummary = (inv: any) => {
    const items = itemsByInvoice[inv.id] || []
    const subTotal = items.reduce((acc, it) => acc + it.total, 0)
    const prevBal = Math.max(0, Number(inv.previous_balance) || 0)
    const totalTagihan = subTotal + prevBal
    const dpAmount = inv.use_dp ? subTotal * 0.5 : 0
    const remaining = inv.use_dp ? totalTagihan - dpAmount : totalTagihan
    return { items, subTotal, prevBal, totalTagihan, dpAmount, remaining }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setActionError(null)

    await supabase.from('invoice_items').delete().eq('invoice_id', deleteTarget.id)
    const { error: delError } = await supabase.from('invoices').delete().eq('id', deleteTarget.id)

    setDeleting(false)
    if (delError) {
      setActionError('Gagal menghapus invoice: ' + delError.message)
      setDeleteTarget(null)
      return
    }

    setDeleteTarget(null)
    fetchCompanyAndInvoices()
  }

  const handleOpenEdit = (inv: any) => {
    setEditData(inv)
    setIsModalOpen(true)
  }

  const handleOpenCreate = () => {
    setEditData(null)
    setIsModalOpen(true)
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const dpCount = invoiceList.filter((i) => Boolean(i.use_dp)).length
  const prevCount = invoiceList.filter((i) => Number(i.previous_balance) > 0).length

  const filteredInvoices = invoiceList.filter((inv) => {
    if (filterMode === 'dp' && !inv.use_dp) return false
    if (filterMode === 'prev' && !(Number(inv.previous_balance) > 0)) return false
    if (!normalizedQuery) return true
    return (
      (inv.invoice_number || '').toLowerCase().includes(normalizedQuery) ||
      (inv.client_name || '').toLowerCase().includes(normalizedQuery)
    )
  })

  const selectedInvoice = invoiceList.find((i) => i.id === selectedInvoiceId) || null
  const selectedIndex = selectedInvoice
    ? filteredInvoices.findIndex((i) => i.id === selectedInvoice.id)
    : -1

  const handlePrevDoc = () => {
    if (selectedIndex > 0) {
      setSelectedInvoiceId(filteredInvoices[selectedIndex - 1].id)
    }
  }

  const handleNextDoc = () => {
    if (selectedIndex >= 0 && selectedIndex < filteredInvoices.length - 1) {
      setSelectedInvoiceId(filteredInvoices[selectedIndex + 1].id)
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-[1520px] flex-1 p-3 sm:p-5"
    >
      <h1 className="sr-only">{company?.name ? `Invoice ${company.name}` : 'Invoice'}</h1>

      {viewMode === 'table' ? (
        /* MODE TABEL BUKU BESAR PENUH */
        <section
          aria-label="Tabel Buku Besar Invoice"
          className="no-print overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-bold text-[#0F172A]">Arsip Invoice</h2>
              <span className="rounded-full bg-[#F4F4F1] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#475569]">
                {filteredInvoices.length} dokumen
              </span>

              {/* Filter chip */}
              <div className="inline-flex items-center rounded-full border border-slate-200 bg-[#F4F4F1] p-0.5">
                {([
                  { key: 'all', label: `Semua (${invoiceList.length})` },
                  { key: 'dp', label: `DP 50% (${dpCount})` },
                  { key: 'prev', label: `Ada Sisa (${prevCount})` },
                ] as { key: InvoiceFilter; label: string }[]).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilterMode(f.key)}
                    aria-pressed={filterMode === f.key}
                    className={
                      'min-h-11 rounded-full px-3 text-xs font-semibold transition-colors ' +
                      (filterMode === f.key
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]')
                    }
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-56 sm:w-64">
                <label htmlFor="table-search-invoice" className="sr-only">
                  Cari invoice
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
                  id="table-search-invoice"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari invoice..."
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
                <span>Buat Invoice</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {filteredInvoices.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-semibold text-[#0F172A]">Tidak ada invoice untuk ditampilkan</p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8F8F6] font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                    <th className="py-3.5 pl-6 pr-3">No. Invoice</th>
                    <th className="py-3.5 px-3">Tanggal</th>
                    <th className="py-3.5 px-3">Customer</th>
                    <th className="py-3.5 px-3 text-center">Barang</th>
                    <th className="py-3.5 px-3">Skema</th>
                    <th className="py-3.5 px-3 text-right">Total Tagihan</th>
                    <th className="py-3.5 pl-3 pr-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {filteredInvoices.map((inv) => {
                    const { items, prevBal, totalTagihan } = computeSummary(inv)
                    const isSelected = inv.id === selectedInvoiceId
                    return (
                      <tr
                        key={inv.id}
                        className={
                          'transition-colors ' +
                          (isSelected ? 'bg-[#EFF6FF]/65' : 'hover:bg-[#F8F8F6]')
                        }
                      >
                        <td className="py-3 pl-6 pr-3 font-mono text-xs font-bold text-[#0F172A]">
                          {inv.invoice_number}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                          {formatShortDate(inv.date)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#0F172A]">
                          {inv.client_name || '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-xs text-[#475569]">
                          {items.length}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1.5">
                            {inv.use_dp ? (
                              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F172A]">
                                DP 50%
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-[#475569]">
                                Penuh
                              </span>
                            )}
                            {prevBal > 0 && (
                              <span className="rounded-full border border-amber-300 bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#9A3412]">
                                +Sisa
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs sm:text-sm font-bold tabular-nums text-[#0F172A] whitespace-nowrap">
                          Rp {totalTagihan.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2 pl-3 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedInvoiceId(inv.id)
                                setViewMode('split')
                              }}
                              className="min-h-11 rounded-full px-3 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF]"
                            >
                              Lihat
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(inv)}
                              aria-label={`Edit ${inv.invoice_number}`}
                              className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] hover:bg-slate-200/70"
                            >
                              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 20h9" />
                                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(inv)}
                              aria-label={`Hapus ${inv.invoice_number}`}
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
              aria-label="Arsip Invoice"
              className="no-print lg:col-span-4 flex flex-col overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-xs lg:h-[calc(100dvh-100px)] lg:sticky lg:top-20"
            >
              {/* Header panel arsip */}
              <div className="border-b border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-base font-bold tracking-tight text-[#0F172A]">Arsip Invoice</h2>
                    {!loading && (
                      <span className="rounded-full bg-[#F4F4F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#475569]">
                        {invoiceList.length}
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
                  <label htmlFor="search-invoice" className="sr-only">
                    Cari invoice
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
                    id="search-invoice"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor atau customer..."
                    className="min-h-11 w-full rounded-full border border-[#64748B] bg-[#F4F4F1] py-2 pl-9 pr-3.5 text-xs sm:text-sm font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#475569] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>

                {/* Capsule filter pills */}
                {invoiceList.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {([
                      { key: 'all', label: `Semua (${invoiceList.length})` },
                      { key: 'dp', label: `DP 50% (${dpCount})` },
                      { key: 'prev', label: `Ada Sisa (${prevCount})` },
                    ] as { key: InvoiceFilter; label: string }[]).map((f) => {
                      const active = filterMode === f.key
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setFilterMode(f.key)}
                          aria-pressed={active}
                          className={
                            'min-h-11 shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ' +
                            (active
                              ? 'bg-[#0F172A] text-white'
                              : 'border border-slate-200 bg-[#F8F8F6] text-[#475569] hover:text-[#0F172A]')
                          }
                        >
                          {f.label}
                        </button>
                      )
                    })}
                  </div>
                )}

                {actionError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-300 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
                  >
                    {actionError}
                  </div>
                )}
              </div>

              {/* Daftar kartu arsip dengan capsule scroll */}
              <div className="flex-1 overflow-y-auto max-h-[400px] lg:max-h-none p-2.5">
                {loading ? (
                  <div role="status" aria-live="polite" className="p-2 space-y-2.5">
                    <p className="text-xs font-medium text-[#475569]">Memuat arsip Invoice...</p>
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
                      onClick={fetchCompanyAndInvoices}
                      className="mt-3 min-h-11 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                    >
                      Muat Ulang
                    </button>
                  </div>
                ) : invoiceList.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">Belum ada Invoice</p>
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="mt-3 min-h-11 rounded-full bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172E6E]"
                    >
                      Buat Invoice
                    </button>
                  </div>
                ) : filteredInvoices.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">Tidak ditemukan</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('')
                        setFilterMode('all')
                      }}
                      className="mt-3 min-h-11 rounded-full border border-[#64748B] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-100"
                    >
                      Reset Filter
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {filteredInvoices.map((inv) => {
                      const isSelected = selectedInvoice?.id === inv.id
                      const { items, prevBal, totalTagihan } = computeSummary(inv)

                      return (
                        <li
                          key={inv.id}
                          className={
                            'group rounded-xl border transition-all ' +
                            (isSelected
                              ? 'border-[#1E3A8A] bg-[#EFF6FF]/75 ring-1 ring-[#1E3A8A]/20'
                              : 'border-slate-200/90 bg-white hover:border-slate-400 hover:bg-[#F8F8F6]')
                          }
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceId(inv.id)}
                            aria-current={isSelected ? 'true' : undefined}
                            className="w-full px-3.5 pt-3 pb-2 text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={
                                  'font-mono text-xs font-bold ' +
                                  (isSelected ? 'text-[#1E3A8A]' : 'text-[#0F172A]')
                                }
                              >
                                {inv.invoice_number}
                              </span>
                              <span className="font-mono text-[11px] text-[#475569] shrink-0">
                                {formatShortDate(inv.date)}
                              </span>
                            </div>

                            <p className="mt-1 truncate text-sm font-bold text-[#0F172A]">
                              {inv.client_name || 'Tanpa nama customer'}
                            </p>

                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] text-[#475569]">
                                {items.length} barang
                              </span>
                              {inv.use_dp && (
                                <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F172A]">
                                  DP 50%
                                </span>
                              )}
                              {prevBal > 0 && (
                                <span className="rounded-full border border-amber-300 bg-[#FFF7ED] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#9A3412]">
                                  +Sisa Rp {prevBal.toLocaleString('id-ID')}
                                </span>
                              )}
                            </div>
                          </button>

                          <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 px-3.5 py-1.5">
                            <span className="font-mono text-xs sm:text-[13px] font-bold tabular-nums text-[#0F172A]">
                              Rp {totalTagihan.toLocaleString('id-ID')}
                            </span>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(inv)}
                                aria-label={`Edit invoice ${inv.invoice_number}`}
                                title="Edit Invoice"
                                className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-white hover:text-[#1E3A8A]"
                              >
                                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M12 20h9" />
                                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(inv)}
                                aria-label={`Hapus invoice ${inv.invoice_number}`}
                                title="Hapus Invoice"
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
            aria-label="Pratinjau Invoice"
            className={viewMode === 'focus' ? 'lg:col-span-12 min-w-0' : 'lg:col-span-8 min-w-0'}
          >
            {selectedInvoice ? (
              <InvoicePreview
                data={{
                  ...selectedInvoice,
                  company: company,
                  items: itemsByInvoice[selectedInvoice.id] || [],
                }}
                zoom={zoom}
                onZoomChange={setZoom}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onEdit={() => handleOpenEdit(selectedInvoice)}
                navInfo={
                  selectedIndex >= 0
                    ? {
                        index: selectedIndex,
                        total: filteredInvoices.length,
                        onPrev: handlePrevDoc,
                        onNext: handleNextDoc,
                      }
                    : undefined
                }
              />
            ) : (
              <div className="paper-desk-surface no-print flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-300/80 p-8 text-center">
                <p className="text-sm font-semibold text-[#475569]">Belum ada Invoice dipilih</p>
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="mt-4 min-h-11 rounded-full bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
                >
                  Buat Invoice
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      <InvoiceModal
        companyId={companyId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchCompanyAndInvoices}
        editData={editData}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={`Hapus Invoice ${deleteTarget?.invoice_number || ''}?`}
        description={`Dokumen untuk ${deleteTarget?.client_name || 'customer ini'} beserta rincian barangnya akan dihapus permanen.`}
        confirmLabel="Hapus Invoice"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </main>
  )
}

export default function InvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-6 text-sm font-medium text-[#475569]">
          Memuat ruang kerja Invoice...
        </div>
      }
    >
      <InvoiceContent />
    </Suspense>
  )
}
