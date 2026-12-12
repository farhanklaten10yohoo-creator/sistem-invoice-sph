'use client'

export type PaperZoom = 85 | 100 | 110
export type WorkspaceViewMode = 'split' | 'focus' | 'table'

export interface InvoiceItem {
  item_name: string
  quantity: number
  price: number
  total: number
}

export interface InvoiceData {
  invoice_number: string
  client_name: string
  client_address: string
  date: string
  use_dp: boolean
  previous_balance?: number
  previous_balance_note?: string
  notes: string
  signatory: string
  updated_at?: string
  updated_by?: string
  company: {
    name: string
    address: string
  }
  items: InvoiceItem[]
}

interface InvoicePreviewProps {
  data: InvoiceData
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

export default function InvoicePreview({
  data,
  zoom = 100,
  onZoomChange,
  viewMode = 'split',
  onViewModeChange,
  onEdit,
  navInfo,
}: InvoicePreviewProps) {
  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print()
    }
  }

  const subTotal = data.items.reduce((acc, item) => acc + item.total, 0)
  const previousBalance = Math.max(0, Number(data.previous_balance) || 0)
  const hasPreviousBalance = previousBalance > 0
  const totalTagihan = subTotal + previousBalance
  const dpAmount = data.use_dp ? subTotal * 0.5 : 0
  const remainingAmount = data.use_dp ? totalTagihan - dpAmount : 0

  const formattedUpdateDate = data.updated_at
    ? new Date(data.updated_at).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null

  const isShafaMarwa = data.company?.name?.toLowerCase().includes('shafa marwa')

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
                aria-label="Invoice sebelumnya"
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
                aria-label="Invoice berikutnya"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#0F172A] transition-colors hover:bg-white disabled:opacity-35"
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          )}

          <div className="min-w-0 px-2">
            <p className="truncate font-mono text-xs font-bold text-[#0F172A]">{data.invoice_number}</p>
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

      {/* Lembar Kertas Fisik A4 langsung di atas meja studio */}
      <div className="w-full overflow-x-auto flex justify-center pb-6">
        <article
          aria-label={`Dokumen Invoice ${data.invoice_number}`}
          style={{ zoom: zoom / 100 }}
          className="print-area w-full max-w-[760px] min-w-[580px] bg-white p-7 sm:p-11 text-[#0F172A] text-sm shadow-[0_18px_45px_-15px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/10"
        >
          {/* Kop Perusahaan */}
          <div className="flex justify-between items-start gap-4 border-b-2 border-[#0F172A] pb-4 mb-6">
            <div className="flex items-center gap-3.5">
              {isShafaMarwa && (
                <img
                  src="/logo-shafa.png"
                  alt="Logo Shafa Marwa Ghani"
                  width={48}
                  height={41}
                  className="h-auto w-12 object-contain shrink-0"
                />
              )}
              <div>
                <h2 className="text-lg font-extrabold uppercase tracking-wide text-[#0F172A]">
                  {data.company?.name}
                </h2>
                <p className="text-xs uppercase text-[#475569]">{data.company?.address}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-2xl font-black tracking-widest text-[#1E3A8A]">INVOICE</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <p className="text-xs text-[#475569]">Kepada Yth,</p>
              <p className="font-bold text-[#0F172A]">{data.client_name || '-'}</p>
              <p className="text-xs text-[#334155] whitespace-pre-line">{data.client_address || '-'}</p>
            </div>
            <div className="text-right space-y-1 text-xs">
              <p>
                <span className="font-semibold text-[#475569]">No. Invoice :</span>{' '}
                <span className="font-mono font-semibold text-[#0F172A]">{data.invoice_number}</span>
              </p>
              <p>
                <span className="font-semibold text-[#475569]">Tanggal :</span>{' '}
                <span className="font-mono text-[#0F172A]">{data.date}</span>
              </p>
            </div>
          </div>

          <div className="mb-4 text-xs space-y-1">
            <p className="italic">Assalamu&apos;alaikum Wr Wb</p>
            <p>Terima kasih atas kepercayaannya, mohon dibayarkan tagihan sebagai berikut :</p>
          </div>

          <table className="w-full border-collapse border border-slate-800 mb-4 text-xs">
            <thead>
              <tr className="bg-[#0F172A] text-white font-bold">
                <th className="border border-slate-800 py-2.5 px-2 w-10 text-center">NO.</th>
                <th className="border border-slate-800 py-2.5 px-3 text-left">NAMA BARANG</th>
                <th className="border border-slate-800 py-2.5 px-2 w-16 text-center">JML</th>
                <th className="border border-slate-800 py-2.5 px-3 text-right">HARGA</th>
                <th className="border border-slate-800 py-2.5 px-3 text-right">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, index) => (
                <tr key={index} className="h-8">
                  <td className="border border-slate-800 text-center font-mono">{index + 1}</td>
                  <td className="border border-slate-800 px-3">{item.item_name}</td>
                  <td className="border border-slate-800 text-center font-mono tabular-nums">
                    {item.quantity.toLocaleString('id-ID')}
                  </td>
                  <td className="border border-slate-800 px-3 text-right font-mono tabular-nums">
                    Rp {item.price.toLocaleString('id-ID')}
                  </td>
                  <td className="border border-slate-800 px-3 text-right font-mono tabular-nums">
                    Rp {item.total.toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mb-6">
            <div className={`${hasPreviousBalance ? 'w-80' : 'w-72'} border border-slate-800 text-xs`}>
              {hasPreviousBalance ? (
                <>
                  <div className="flex justify-between bg-white p-2 font-semibold">
                    <span>SUB TOTAL</span>
                    <span className="font-mono tabular-nums">Rp {subTotal.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between items-start gap-2 bg-[#FFF7ED] p-2 border-t border-slate-800 font-semibold text-[#9A3412]">
                    <div className="flex flex-col">
                      <span>KEKURANGAN BAYAR</span>
                      {data.previous_balance_note && (
                        <span className="font-mono text-[10px] font-medium text-[#475569]">
                          ({data.previous_balance_note})
                        </span>
                      )}
                    </div>
                    <span className="whitespace-nowrap font-mono tabular-nums">
                      Rp {previousBalance.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex justify-between bg-[#0F172A] text-white font-bold p-2 border-t border-slate-800">
                    <span>TOTAL TAGIHAN</span>
                    <span className="font-mono tabular-nums">Rp {totalTagihan.toLocaleString('id-ID')}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between bg-[#0F172A] text-white font-bold p-2">
                  <span>SUB TOTAL</span>
                  <span className="font-mono tabular-nums">Rp {subTotal.toLocaleString('id-ID')}</span>
                </div>
              )}
              {data.use_dp && (
                <>
                  <div className="flex justify-between bg-slate-100 p-2 border-t border-slate-800 font-semibold">
                    <span>DP 50%</span>
                    <span className="font-mono tabular-nums">Rp {dpAmount.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between bg-[#FEF2F2] p-2 border-t border-slate-800 font-bold text-[#B91C1C]">
                    <span>KEKURANGAN BAYAR</span>
                    <span className="font-mono tabular-nums">Rp {remainingAmount.toLocaleString('id-ID')}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="mb-6 text-xs space-y-1">
            <p>Demikian Invoice ini kami buat, atas kerjasamanya kami ucapkan terima kasih.</p>
            <p className="italic">Wassalamu&apos;alaikum Wr Wb</p>
          </div>

          <div className="grid grid-cols-2 gap-4 items-start">
            <div>
              <p className="text-xs font-semibold mb-1 text-[#0F172A]">Catatan/Keterangan Pembayaran</p>
              <div className="border border-slate-800 p-3 min-h-24 text-xs whitespace-pre-line bg-[#F8F8F6]">
                {data.notes || 'Silakan transfer melalui rekening perusahaan.'}
              </div>
            </div>
            <div className="text-center flex flex-col items-center">
              <p className="text-xs mb-1 font-medium">Hormat Kami,</p>

              <div className="h-16 flex items-center justify-center my-1">
                <img
                  src="/tanda-tangan.png"
                  alt="Tanda Tangan"
                  width={82}
                  height={64}
                  className="h-16 w-auto object-contain"
                />
              </div>

              <p className="font-bold text-xs border-t border-slate-800 pt-1 inline-block px-4">
                {data.signatory || 'Candra Eka Dharmawan'}
              </p>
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
