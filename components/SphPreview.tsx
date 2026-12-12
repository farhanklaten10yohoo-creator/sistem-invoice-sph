'use client'

import type { PaperZoom, WorkspaceViewMode } from '@/components/InvoicePreview'

export interface SphItem {
  item_name: string
  quantity: number
  price: number
  total: number
}

export interface SphData {
  sph_number: string
  perihal: string
  client_name: string
  client_address: string
  date: string
  signatory: string
  updated_at?: string
  updated_by?: string
  company: {
    name: string
    address: string
  }
  items: SphItem[]
}

interface SphPreviewProps {
  data: SphData
  zoom?: PaperZoom
  onZoomChange?: (z: PaperZoom) => void
  viewMode?: WorkspaceViewMode
  onViewModeChange?: (mode: WorkspaceViewMode) => void
  onEdit?: () => void
  navInfo?: {
    index: number
    total: number
    onPrev: () => void
    onNext: () => void
  }
}

const ZOOM_STEPS: PaperZoom[] = [85, 100, 110]

export default function SphPreview({
  data,
  zoom = 100,
  onZoomChange,
  viewMode = 'split',
  onViewModeChange,
  onEdit,
  navInfo,
}: SphPreviewProps) {
  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print()
    }
  }

  const grandTotal = data.items.reduce((acc, item) => acc + item.total, 0)

  const formattedDate = new Date(data.date).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const formattedUpdateDate = data.updated_at
    ? new Date(data.updated_at).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null

  const isShafaCompany = data.company?.name?.toLowerCase().includes('shafa')

  return (
    <div className="paper-desk-surface rounded-2xl border border-slate-300/80 p-3 sm:p-6 flex flex-col items-center min-h-[calc(100dvh-116px)]">
      {/* Floating Capsule Studio Dock */}
      <div className="no-print mb-5 flex w-full max-w-[820px] flex-wrap items-center justify-between gap-2 rounded-2xl sm:rounded-full border border-slate-300 bg-white px-3 py-2 shadow-sm">
        {/* Kiri: Navigasi dokumen */}
        <div className="flex items-center gap-1.5 min-w-0">
          {navInfo && navInfo.total > 1 && (
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-[#F4F4F1] p-0.5">
              <button
                type="button"
                onClick={navInfo.onPrev}
                disabled={navInfo.index <= 0}
                aria-label="SPH sebelumnya"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-white disabled:opacity-35"
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <span className="px-1.5 font-mono text-[11px] font-semibold tabular-nums text-[#475569]">
                {navInfo.index + 1}/{navInfo.total}
              </span>
              <button
                type="button"
                onClick={navInfo.onNext}
                disabled={navInfo.index >= navInfo.total - 1}
                aria-label="SPH berikutnya"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-white disabled:opacity-35"
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          )}

          <div className="min-w-0 px-2">
            <p className="truncate font-mono text-xs font-bold text-[#0F172A]">{data.sph_number}</p>
            <p className="truncate text-[11px] text-[#475569]">{data.client_name || '-'}</p>
          </div>
        </div>

        {/* Tengah: View Mode & Zoom */}
        <div className="flex flex-wrap items-center gap-2">
          {onViewModeChange && (
            <div
              role="group"
              aria-label="Mode tampilan ruang kerja"
              className="hidden md:inline-flex items-center rounded-full border border-slate-200 bg-[#F4F4F1] p-0.5"
            >
              {(['split', 'focus', 'table'] as WorkspaceViewMode[]).map((m) => {
                const active = viewMode === m
                const label = m === 'split' ? 'Split' : m === 'focus' ? 'Fokus' : 'Tabel'
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onViewModeChange(m)}
                    aria-pressed={active}
                    className={
                      'min-h-11 rounded-full px-3 text-xs font-semibold transition-colors ' +
                      (active
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]')
                    }
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          )}

          {onZoomChange && (
            <div
              role="group"
              aria-label="Skala kertas"
              className="hidden xl:inline-flex items-center rounded-full border border-slate-200 bg-[#F4F4F1] p-0.5"
            >
              {ZOOM_STEPS.map((z) => {
                const active = zoom === z
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => onZoomChange(z)}
                    aria-pressed={active}
                    className={
                      'min-h-11 rounded-full px-2.5 font-mono text-[11px] font-semibold transition-colors ' +
                      (active
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]')
                    }
                  >
                    {z}%
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Kanan: Edit & Cetak */}
        <div className="flex items-center gap-1.5">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#64748B] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100"
            >
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1E3A8A] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#172E6E] active:scale-[0.99]"
          >
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect width="12" height="8" x="6" y="14" />
            </svg>
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Lembar Surat Resmi A4 langsung di atas meja studio */}
      <div className="w-full overflow-x-auto flex justify-center pb-6">
        <article
          aria-label={`Dokumen SPH ${data.sph_number}`}
          style={{ zoom: zoom / 100 }}
          className="print-area w-full max-w-[760px] min-w-[580px] bg-white p-7 sm:p-11 text-[#0F172A] text-sm font-serif shadow-[0_18px_45px_-15px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/10"
        >
          <div className="flex items-center gap-4 mb-5">
            {isShafaCompany && (
              <img
                src="/logo-shafa.png"
                alt="Logo Shafa Marwa Ghani"
                width={56}
                height={48}
                className="h-auto w-14 object-contain shrink-0"
              />
            )}
            <div>
              <h2 className="text-base font-bold tracking-wide text-[#0F172A]">{data.company?.name}</h2>
              <p className="text-xs text-[#334155]">{data.company?.address}</p>
            </div>
          </div>

          <hr className="border-t-2 border-[#0F172A] mb-6" />

          <div className="text-center mb-6">
            <h3 className="text-base font-bold underline tracking-wider text-[#0F172A]">SURAT PENAWARAN HARGA</h3>
          </div>

          <div className="mb-6 text-xs space-y-1">
            <p>
              <span className="font-semibold">No</span> : {data.sph_number}
            </p>
            <p>
              <span className="font-semibold">Perihal</span> : {data.perihal}
            </p>
          </div>

          <div className="mb-6 text-xs space-y-0.5">
            <p className="font-semibold">Kepada Yth,</p>
            <p>{data.client_name || '-'}</p>
            <p className="whitespace-pre-line">{data.client_address || 'Di Tempat'}</p>
          </div>

          <div className="mb-4 text-xs space-y-1">
            <p className="italic">Assalamu&apos;alaikum Wr Wb</p>
            <p>Berikut kami sampaikan penawaran harga untuk produk sebagai berikut :</p>
          </div>

          <table className="w-full border-collapse border border-slate-800 mb-6 text-xs">
            <thead>
              <tr className="bg-slate-100 text-center font-bold">
                <th className="border border-slate-800 py-2 px-2 w-12">No</th>
                <th className="border border-slate-800 py-2 px-4 text-left">Macam/Jenis Barang</th>
                <th className="border border-slate-800 py-2 px-2 w-20">Jumlah</th>
                <th className="border border-slate-800 py-2 px-4 text-right">Harga</th>
                <th className="border border-slate-800 py-2 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, index) => (
                <tr key={index} className="h-8">
                  <td className="border border-slate-800 text-center tabular-nums">{index + 1}</td>
                  <td className="border border-slate-800 px-3">{item.item_name}</td>
                  <td className="border border-slate-800 text-center tabular-nums">
                    {item.quantity.toLocaleString('id-ID')}
                  </td>
                  <td className="border border-slate-800 px-3 text-right tabular-nums">
                    Rp {item.price.toLocaleString('id-ID')},-
                  </td>
                  <td className="border border-slate-800 px-3 text-right tabular-nums">
                    Rp {item.total.toLocaleString('id-ID')},-
                  </td>
                </tr>
              ))}
              <tr className="font-bold bg-slate-50">
                <td colSpan={4} className="border border-slate-800 text-right px-4 py-2">
                  Sub Total
                </td>
                <td className="border border-slate-800 px-3 text-right py-2 tabular-nums">
                  Rp {grandTotal.toLocaleString('id-ID')},-
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mb-12 text-xs space-y-4">
            <p>Demikian Penawaran harga ini kami buat, atas kerjasamanya kami haturkan terima kasih.</p>
            <p className="italic">Wassalamu&apos;alaikum Wr Wb</p>
          </div>

          <div className="flex justify-end text-xs">
            <div className="text-left w-52 flex flex-col items-start">
              <p className="mb-1">Klaten, {formattedDate}</p>
              <p className="mb-1 font-medium">Hormat Kami,</p>

              <div className="h-16 flex items-center justify-center my-1">
                <img
                  src="/tanda-tangan.png"
                  alt="Tanda Tangan"
                  width={82}
                  height={64}
                  className="h-16 w-auto object-contain"
                />
              </div>

              <p className="font-bold underline">{data.signatory || 'Candra Eka Dharmawan'}</p>
            </div>
          </div>

          {formattedUpdateDate && (
            <div className="no-print mt-8 pt-3 border-t border-slate-200 font-mono text-[11px] text-[#475569]">
              Diubah oleh {data.updated_by} &middot; {formattedUpdateDate}
            </div>
          )}
        </article>
      </div>
    </div>
  )
}
