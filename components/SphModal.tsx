'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import SuccessBadgeModal from '@/components/SuccessBadgeModal'

interface SphModalProps {
  companyId: string
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  editData?: any | null
}

const INPUT_CLASS =
  'min-h-11 rounded-lg border border-[#64748B] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#475569] transition-colors focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15'

export default function SphModal({ companyId, isOpen, onClose, onSuccess, editData }: SphModalProps) {
  const [sphNumber, setSphNumber] = useState('')
  const [perihal, setPerihal] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [clientName, setClientName] = useState('')
  const [clientAddress, setClientAddress] = useState('')
  const [signatory, setSignatory] = useState('Candra Eka Dharmawan')

  const [items, setItems] = useState([{ item_name: '', quantity: '' as string | number, price: '' as string | number }])
  const [savedCustomers, setSavedCustomers] = useState<{ name: string; address: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [showSuccessBadge, setShowSuccessBadge] = useState(false)

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const finishSuccess = useCallback(() => {
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current)
      successTimerRef.current = null
    }
    setShowSuccessBadge(false)
    onSuccess()
    onClose()
  }, [onSuccess, onClose])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading && !showSuccessBadge) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, loading, showSuccessBadge, onClose])

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      setSubmitError(null)
      fetchExistingCustomers()
      if (editData) {
        setSphNumber(editData.sph_number)
        setDate(editData.date)
        setPerihal(editData.perihal)
        setClientName(editData.client_name)
        setClientAddress(editData.client_address)
        setSignatory(editData.signatory || 'Candra Eka Dharmawan')
        fetchSphItems(editData.id)
      } else {
        setClientName('')
        setClientAddress('')
        setPerihal('')
        setItems([{ item_name: '', quantity: '', price: '' }])
        setDate(new Date().toISOString().split('T')[0])
        generateAutoNumber()
      }
    }
  }, [isOpen, editData, companyId])

  const fetchSphItems = async (sphId: string) => {
    const { data } = await supabase.from('sph_items').select('*').eq('sph_id', sphId)
    if (data && data.length > 0) {
      setItems(data.map((i) => ({ item_name: i.item_name, quantity: i.quantity, price: i.price })))
    }
  }

  const generateAutoNumber = async () => {
    const { count } = await supabase
      .from('sph')
      .select('*', { count: 'exact', head: true })
      .eq('company_id', companyId)

    const nextNumber = (count || 0) + 1
    const paddedNum = String(nextNumber).padStart(3, '0')

    const now = new Date()
    const monthNamesRoman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
    const currentMonthRoman = monthNamesRoman[now.getMonth()]
    const currentYear = now.getFullYear()

    setSphNumber(paddedNum + '/' + currentMonthRoman + '/SMG-IN/' + currentYear)
  }

  const fetchExistingCustomers = async () => {
    const { data } = await supabase
      .from('sph')
      .select('client_name, client_address')
      .eq('company_id', companyId)

    if (data) {
      const uniqueMap = new Map<string, string>()
      data.forEach((item) => {
        if (item.client_name && !uniqueMap.has(item.client_name)) {
          uniqueMap.set(item.client_name, item.client_address)
        }
      })
      setSavedCustomers(Array.from(uniqueMap, ([name, address]) => ({ name, address })))
    }
  }

  const handleCustomerSelect = (name: string) => {
    setClientName(name)
    const found = savedCustomers.find((c) => c.name === name)
    if (found) {
      setClientAddress(found.address)
    }
  }

  const handleAddItem = () => {
    setItems([...items, { item_name: '', quantity: '', price: '' }])
  }

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    setItems(newItems)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setSubmitError(null)

    const {
      data: { user },
    } = await supabase.auth.getUser()
    const username = user?.email ? user.email.split('@')[0] : 'Admin'
    const nowIso = new Date().toISOString()

    if (editData) {
      const { error: updateError } = await supabase
        .from('sph')
        .update({
          perihal,
          date,
          client_name: clientName,
          client_address: clientAddress,
          signatory,
          updated_at: nowIso,
          updated_by: username,
        })
        .eq('id', editData.id)

      if (updateError) {
        setSubmitError('Gagal memperbarui SPH: ' + updateError.message)
        setLoading(false)
        return
      }

      await supabase.from('sph_items').delete().eq('sph_id', editData.id)

      const sphItems = items.map((item) => {
        const qty = Number(item.quantity) || 0
        const prc = Number(item.price) || 0
        return {
          sph_id: editData.id,
          item_name: item.item_name,
          quantity: qty,
          price: prc,
          total: qty * prc,
        }
      })
      await supabase.from('sph_items').insert(sphItems)
    } else {
      const { data: sphData, error: sphError } = await supabase
        .from('sph')
        .insert([
          {
            company_id: companyId,
            sph_number: sphNumber,
            perihal,
            date,
            client_name: clientName,
            client_address: clientAddress,
            signatory,
          },
        ])
        .select()
        .single()

      if (sphError || !sphData) {
        setSubmitError('Gagal menyimpan SPH: ' + (sphError?.message || 'Kesalahan tidak diketahui'))
        setLoading(false)
        return
      }

      const sphItems = items.map((item) => {
        const qty = Number(item.quantity) || 0
        const prc = Number(item.price) || 0
        return {
          sph_id: sphData.id,
          item_name: item.item_name,
          quantity: qty,
          price: prc,
          total: qty * prc,
        }
      })

      await supabase.from('sph_items').insert(sphItems)
    }

    setLoading(false)
    setShowSuccessBadge(true)
    successTimerRef.current = setTimeout(() => {
      finishSuccess()
    }, 1500)
  }

  if (!isOpen) return null

  const liveGrandTotal = items.reduce(
    (acc, item) => acc + (Number(item.quantity) || 0) * (Number(item.price) || 0),
    0
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/50 p-3 sm:p-5 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading && !showSuccessBadge) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sph-modal-title"
        className="w-full max-w-3xl rounded-2xl border border-slate-300 bg-white shadow-2xl my-auto max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header dialog gelap selaras command bar */}
        <div className="flex items-center justify-between gap-4 bg-[#0F172A] px-5 py-4 sm:px-6 text-white">
          <div>
            <h2 id="sph-modal-title" className="text-base sm:text-lg font-bold text-white">
              {editData ? 'Edit Surat Penawaran Harga (SPH)' : 'Buat SPH Baru'}
            </h2>
            <p className="font-mono text-xs text-[#CBD5E1]">{sphNumber || '...'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Tutup form SPH"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#64748B] bg-[#1E293B] text-[#E2E8F0] transition-colors hover:border-white hover:text-white disabled:opacity-50"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Isi form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-6">
          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-red-300 bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#B91C1C]"
            >
              {submitError}
            </div>
          )}

          {/* Identitas Surat & Customer */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sph-number" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  No. SPH
                </label>
                <input
                  id="sph-number"
                  type="text"
                  disabled
                  value={sphNumber}
                  className="min-h-11 w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-semibold text-[#475569]"
                />
              </div>
              <div>
                <label htmlFor="sph-date" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Tanggal
                </label>
                <input
                  id="sph-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={'w-full ' + INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="sph-perihal" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                Perihal
              </label>
              <input
                id="sph-perihal"
                type="text"
                required
                value={perihal}
                onChange={(e) => setPerihal(e.target.value)}
                placeholder="Perihal penawaran"
                className={'w-full ' + INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sph-client-name" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Nama Customer
                </label>
                <input
                  id="sph-client-name"
                  type="text"
                  list="sph-customer-list"
                  required
                  value={clientName}
                  onChange={(e) => handleCustomerSelect(e.target.value)}
                  placeholder="Nama customer"
                  className={'w-full ' + INPUT_CLASS}
                />
                <datalist id="sph-customer-list">
                  {savedCustomers.map((c, i) => (
                    <option key={i} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="sph-client-address" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Alamat Customer
                </label>
                <textarea
                  id="sph-client-address"
                  required
                  rows={2}
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Alamat customer"
                  className={'w-full resize-none ' + INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Rincian Barang */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#0F172A]">Rincian Barang</p>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#1B365D] bg-white px-3 py-1.5 text-xs font-semibold text-[#1B365D] transition-colors hover:bg-[#EEF2F7]"
              >
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 5v14M5 12h14" strokeLinecap="square" />
                </svg>
                <span>Tambah Baris</span>
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, index) => {
                const rowTotal = (Number(item.quantity) || 0) * (Number(item.price) || 0)
                return (
                  <div
                    key={index}
                    className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-5">
                      <label htmlFor={`sph-item-name-${index}`} className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Nama Barang
                      </label>
                      <input
                        id={`sph-item-name-${index}`}
                        type="text"
                        required
                        placeholder="Nama barang"
                        value={item.item_name}
                        onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                        className={'w-full ' + INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:col-span-5">
                      <div>
                        <label htmlFor={`sph-item-qty-${index}`} className="mb-1 block text-[11px] font-semibold text-[#475569]">
                          Jumlah
                        </label>
                        <input
                          id={`sph-item-qty-${index}`}
                          type="number"
                          min={0}
                          required
                          placeholder="0"
                          value={item.quantity}
                          onFocus={(e) => e.target.value === '0' && handleItemChange(index, 'quantity', '')}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          className={'w-full text-center font-mono tabular-nums ' + INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label htmlFor={`sph-item-price-${index}`} className="mb-1 block text-[11px] font-semibold text-[#475569]">
                          Harga (Rp)
                        </label>
                        <input
                          id={`sph-item-price-${index}`}
                          type="number"
                          min={0}
                          required
                          placeholder="0"
                          value={item.price}
                          onFocus={(e) => e.target.value === '0' && handleItemChange(index, 'price', '')}
                          onChange={(e) => handleItemChange(index, 'price', e.target.value)}
                          className={'w-full text-right font-mono tabular-nums ' + INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                      <div className="sm:text-right">
                        <p className="text-[11px] font-medium text-[#475569]">Total</p>
                        <p className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                          Rp {rowTotal.toLocaleString('id-ID')}
                        </p>
                      </div>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          aria-label={`Hapus baris barang ${index + 1}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                        >
                          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M3 6h18" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {liveGrandTotal > 0 && (
              <div className="flex items-center justify-between rounded-md border border-slate-300 bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-[#1B365D]">
                <span>Sub Total</span>
                <span className="font-mono tabular-nums">Rp {liveGrandTotal.toLocaleString('id-ID')},-</span>
              </div>
            )}
          </div>

          {/* Footer aksi */}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="min-h-11 rounded-full border border-[#64748B] bg-white px-5 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-100 active:bg-slate-200 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="min-h-11 rounded-full bg-[#1E3A8A] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? 'Menyimpan...' : editData ? 'Simpan Perubahan' : 'Simpan SPH'}
            </button>
          </div>
        </form>
      </div>

      <SuccessBadgeModal
        isOpen={showSuccessBadge}
        message={editData ? 'Perubahan SPH disimpan' : 'SPH baru berhasil disimpan'}
        onClose={finishSuccess}
      />
    </div>
  )
}
