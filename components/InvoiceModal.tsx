'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import SuccessBadgeModal from '@/components/SuccessBadgeModal'

interface InvoiceModalProps {
  companyId: string
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  editData?: any | null
}

interface PastInvoiceOption {
  id: string
  invoice_number: string
  date: string
  client_name: string
  use_dp: boolean
  sub_total: number
  previous_balance: number
  total_tagihan: number
  remaining_amount: number
  suggested_amount: number
}

const INPUT_CLASS =
  'min-h-11 rounded-lg border border-[#64748B] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#475569] transition-colors focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15'

export default function InvoiceModal({ companyId, isOpen, onClose, onSuccess, editData }: InvoiceModalProps) {
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [clientName, setClientName] = useState('')
  const [clientAddress, setClientAddress] = useState('')
  const [useDp, setUseDp] = useState(false)
  const [previousBalance, setPreviousBalance] = useState<string | number>('')
  const [previousBalanceNote, setPreviousBalanceNote] = useState('')
  const [selectedPastInvoiceId, setSelectedPastInvoiceId] = useState('')
  const [notes, setNotes] = useState('')
  const [signatory, setSignatory] = useState('Candra Eka Dharmawan')

  const [items, setItems] = useState([{ item_name: '', quantity: '' as string | number, price: '' as string | number }])
  const [savedCustomers, setSavedCustomers] = useState<{ name: string; address: string }[]>([])
  const [pastInvoices, setPastInvoices] = useState<PastInvoiceOption[]>([])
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
      setSelectedPastInvoiceId('')
      fetchExistingCustomersAndInvoices()
      if (editData) {
        setInvoiceNumber(editData.invoice_number)
        setDate(editData.date)
        setClientName(editData.client_name)
        setClientAddress(editData.client_address)
        setUseDp(Boolean(editData.use_dp))
        setPreviousBalance(Number(editData.previous_balance) > 0 ? editData.previous_balance : '')
        setPreviousBalanceNote(editData.previous_balance_note || '')
        setNotes(editData.notes || '')
        setSignatory(editData.signatory || 'Candra Eka Dharmawan')
        fetchInvoiceItems(editData.id)
      } else {
        setClientName('')
        setClientAddress('')
        setNotes('')
        setUseDp(false)
        setPreviousBalance('')
        setPreviousBalanceNote('')
        setItems([{ item_name: '', quantity: '', price: '' }])
        setDate(new Date().toISOString().split('T')[0])
        generateAutoNumber()
      }
    }
  }, [isOpen, editData, companyId])

  const fetchInvoiceItems = async (invoiceId: string) => {
    const { data } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoiceId)
    if (data && data.length > 0) {
      setItems(data.map((i) => ({ item_name: i.item_name, quantity: i.quantity, price: i.price })))
    }
  }

  const generateAutoNumber = async () => {
    const { count } = await supabase
      .from('invoices')
      .select('*', { count: 'exact', head: true })
      .eq('company_id', companyId)

    const nextNumber = (count || 0) + 1
    const paddedNum = String(nextNumber).padStart(4, '0')
    const currentYear = new Date().getFullYear()
    setInvoiceNumber('INV-' + currentYear + '-' + paddedNum)
  }

  const fetchExistingCustomersAndInvoices = async () => {
    let invList: any[] | null = null
    const { data, error } = await supabase
      .from('invoices')
      .select('id, invoice_number, date, client_name, client_address, use_dp, previous_balance')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })

    if (error) {
      // Fallback bila kolom previous_balance belum dibuat di database
      const fallback = await supabase
        .from('invoices')
        .select('id, invoice_number, date, client_name, client_address, use_dp')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false })
      invList = fallback.data
    } else {
      invList = data
    }

    if (invList) {
      const uniqueMap = new Map<string, string>()
      invList.forEach((item) => {
        if (item.client_name && !uniqueMap.has(item.client_name)) {
          uniqueMap.set(item.client_name, item.client_address)
        }
      })
      setSavedCustomers(Array.from(uniqueMap, ([name, address]) => ({ name, address })))

      const invIds = invList.map((inv) => inv.id)
      const totalsByInvoice = new Map<string, number>()

      if (invIds.length > 0) {
        const { data: allItems } = await supabase
          .from('invoice_items')
          .select('invoice_id, total')
          .in('invoice_id', invIds)

        if (allItems) {
          allItems.forEach((it) => {
            const prev = totalsByInvoice.get(it.invoice_id) || 0
            totalsByInvoice.set(it.invoice_id, prev + (Number(it.total) || 0))
          })
        }
      }

      const options: PastInvoiceOption[] = invList.map((inv) => {
        const subTotal = totalsByInvoice.get(inv.id) || 0
        const prevBal = Number(inv.previous_balance) || 0
        const totalTagihan = subTotal + prevBal
        const dpAmt = inv.use_dp ? subTotal * 0.5 : 0
        const remaining = inv.use_dp ? totalTagihan - dpAmt : totalTagihan
        return {
          id: inv.id,
          invoice_number: inv.invoice_number,
          date: inv.date,
          client_name: inv.client_name || '',
          use_dp: Boolean(inv.use_dp),
          sub_total: subTotal,
          previous_balance: prevBal,
          total_tagihan: totalTagihan,
          remaining_amount: remaining,
          suggested_amount: remaining,
        }
      })

      setPastInvoices(options)
    }
  }

  const handleCustomerSelect = (name: string) => {
    setClientName(name)
    setSelectedPastInvoiceId('')
    const found = savedCustomers.find((c) => c.name === name)
    if (found) {
      setClientAddress(found.address)
    }
  }

  const matchingPastInvoices = pastInvoices.filter(
    (inv) =>
      clientName.trim() !== '' &&
      inv.client_name.trim().toLowerCase() === clientName.trim().toLowerCase() &&
      inv.id !== editData?.id
  )

  const handleSelectPastInvoice = (invId: string) => {
    setSelectedPastInvoiceId(invId)
    if (!invId) return
    const found = matchingPastInvoices.find((inv) => inv.id === invId)
    if (found) {
      setPreviousBalance(String(found.suggested_amount))
      setPreviousBalanceNote(found.invoice_number)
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
    const prevBalanceValue = Math.max(0, Number(previousBalance) || 0)
    const prevBalanceNoteValue = prevBalanceValue > 0 ? previousBalanceNote.trim() : ''

    if (editData) {
      const { error: updateError } = await supabase
        .from('invoices')
        .update({
          date,
          client_name: clientName,
          client_address: clientAddress,
          use_dp: useDp,
          previous_balance: prevBalanceValue,
          previous_balance_note: prevBalanceNoteValue,
          notes,
          signatory,
          updated_at: nowIso,
          updated_by: username,
        })
        .eq('id', editData.id)

      if (updateError) {
        const schemaHint = updateError.message.toLowerCase().includes('previous_balance')
          ? ' Pastikan kolom previous_balance dan previous_balance_note sudah ditambahkan ke tabel invoices di Supabase.'
          : ''
        setSubmitError('Gagal memperbarui invoice: ' + updateError.message + schemaHint)
        setLoading(false)
        return
      }

      await supabase.from('invoice_items').delete().eq('invoice_id', editData.id)

      const invoiceItems = items.map((item) => {
        const qty = Number(item.quantity) || 0
        const prc = Number(item.price) || 0
        return {
          invoice_id: editData.id,
          item_name: item.item_name,
          quantity: qty,
          price: prc,
          total: qty * prc,
        }
      })
      await supabase.from('invoice_items').insert(invoiceItems)
    } else {
      const { data: invData, error: invError } = await supabase
        .from('invoices')
        .insert([
          {
            company_id: companyId,
            invoice_number: invoiceNumber,
            date,
            client_name: clientName,
            client_address: clientAddress,
            use_dp: useDp,
            previous_balance: prevBalanceValue,
            previous_balance_note: prevBalanceNoteValue,
            notes,
            signatory,
          },
        ])
        .select()
        .single()

      if (invError || !invData) {
        const schemaHint = invError?.message?.toLowerCase().includes('previous_balance')
          ? ' Pastikan kolom previous_balance dan previous_balance_note sudah ditambahkan ke tabel invoices di Supabase.'
          : ''
        setSubmitError('Gagal menyimpan invoice: ' + (invError?.message || 'Kesalahan tidak diketahui') + schemaHint)
        setLoading(false)
        return
      }

      const invoiceItems = items.map((item) => {
        const qty = Number(item.quantity) || 0
        const prc = Number(item.price) || 0
        return {
          invoice_id: invData.id,
          item_name: item.item_name,
          quantity: qty,
          price: prc,
          total: qty * prc,
        }
      })

      await supabase.from('invoice_items').insert(invoiceItems)
    }

    setLoading(false)
    setShowSuccessBadge(true)
    successTimerRef.current = setTimeout(() => {
      finishSuccess()
    }, 1500)
  }

  if (!isOpen) return null

  const liveSubTotal = items.reduce(
    (acc, item) => acc + (Number(item.quantity) || 0) * (Number(item.price) || 0),
    0
  )
  const livePrevBalance = Math.max(0, Number(previousBalance) || 0)
  const liveTotalTagihan = liveSubTotal + livePrevBalance
  const liveDpAmount = useDp ? liveSubTotal * 0.5 : 0
  const liveRemainingAmount = useDp ? liveTotalTagihan - liveDpAmount : 0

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
        aria-labelledby="invoice-modal-title"
        className="w-full max-w-3xl rounded-2xl border border-slate-300 bg-white shadow-2xl my-auto max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header dialog gelap selaras command bar */}
        <div className="flex items-center justify-between gap-4 bg-[#0F172A] px-5 py-4 sm:px-6 text-white">
          <div>
            <h2 id="invoice-modal-title" className="text-base sm:text-lg font-bold text-white">
              {editData ? 'Edit Invoice' : 'Buat Invoice Baru'}
            </h2>
            <p className="font-mono text-xs text-[#CBD5E1]">{invoiceNumber || '...'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Tutup form invoice"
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

          {/* Identitas Dokumen & Customer */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inv-number" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  No. Invoice
                </label>
                <input
                  id="inv-number"
                  type="text"
                  disabled
                  value={invoiceNumber}
                  className="min-h-11 w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm font-semibold text-[#475569]"
                />
              </div>
              <div>
                <label htmlFor="inv-date" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Tanggal
                </label>
                <input
                  id="inv-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={'w-full ' + INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inv-client-name" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Nama Customer
                </label>
                <input
                  id="inv-client-name"
                  type="text"
                  list="customer-list"
                  required
                  value={clientName}
                  onChange={(e) => handleCustomerSelect(e.target.value)}
                  placeholder="Nama customer"
                  className={'w-full ' + INPUT_CLASS}
                />
                <datalist id="customer-list">
                  {savedCustomers.map((c, i) => (
                    <option key={i} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="inv-client-address" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Alamat Customer
                </label>
                <textarea
                  id="inv-client-address"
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
                      <label htmlFor={`inv-item-name-${index}`} className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Nama Barang
                      </label>
                      <input
                        id={`inv-item-name-${index}`}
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
                        <label htmlFor={`inv-item-qty-${index}`} className="mb-1 block text-[11px] font-semibold text-[#475569]">
                          Jumlah
                        </label>
                        <input
                          id={`inv-item-qty-${index}`}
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
                        <label htmlFor={`inv-item-price-${index}`} className="mb-1 block text-[11px] font-semibold text-[#475569]">
                          Harga (Rp)
                        </label>
                        <input
                          id={`inv-item-price-${index}`}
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
          </div>

          {/* Kekurangan Bayar & DP 50% */}
          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div className="rounded-md border border-slate-300 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#0F172A]">Kekurangan Bayar</p>
                {(livePrevBalance > 0 || previousBalanceNote) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviousBalance('')
                      setPreviousBalanceNote('')
                      setSelectedPastInvoiceId('')
                    }}
                    className="min-h-11 rounded-md px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              {matchingPastInvoices.length > 0 && (
                <div>
                  <label htmlFor="inv-past-select" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    Dari Invoice Lama
                  </label>
                  <select
                    id="inv-past-select"
                    value={selectedPastInvoiceId}
                    onChange={(e) => handleSelectPastInvoice(e.target.value)}
                    className={'w-full ' + INPUT_CLASS}
                  >
                    <option value="">Pilih invoice lama...</option>
                    {matchingPastInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoice_number} ({inv.date}) | {inv.use_dp ? 'Sisa DP' : 'Total'}: Rp{' '}
                        {inv.suggested_amount.toLocaleString('id-ID')}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="inv-prev-balance" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    Nominal (Rp)
                  </label>
                  <input
                    id="inv-prev-balance"
                    type="number"
                    min={0}
                    value={previousBalance}
                    onFocus={(e) => e.target.value === '0' && setPreviousBalance('')}
                    onChange={(e) => {
                      setPreviousBalance(e.target.value)
                      setSelectedPastInvoiceId('')
                    }}
                    placeholder="0"
                    className={'w-full text-right font-mono tabular-nums ' + INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-prev-note" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    No. Invoice Lama
                  </label>
                  <input
                    id="inv-prev-note"
                    type="text"
                    value={previousBalanceNote}
                    onChange={(e) => setPreviousBalanceNote(e.target.value)}
                    placeholder="INV-2026-0001"
                    className={'w-full font-mono ' + INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            <label
              htmlFor="use_dp"
              className="flex min-h-11 items-center gap-3 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F172A]"
            >
              <input
                type="checkbox"
                id="use_dp"
                checked={useDp}
                onChange={(e) => setUseDp(e.target.checked)}
                className="h-4 w-4 rounded border-[#64748B] accent-[#1B365D]"
              />
              <span>DP 50%</span>
            </label>

            {/* Ringkasan kalkulasi real-time */}
            {(liveSubTotal > 0 || livePrevBalance > 0) && (
              <div className="rounded-md border border-slate-300 bg-[#F8FAFC] p-4 space-y-1.5 text-sm">
                <div className="flex justify-between gap-4 text-[#475569]">
                  <span>Sub Total</span>
                  <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                    Rp {liveSubTotal.toLocaleString('id-ID')}
                  </span>
                </div>
                {livePrevBalance > 0 && (
                  <>
                    <div className="flex justify-between gap-4 text-[#9A3412]">
                      <span>
                        Kekurangan Bayar{previousBalanceNote.trim() ? ` (${previousBalanceNote.trim()})` : ''}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        Rp {livePrevBalance.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 border-t border-slate-300 pt-2 font-bold text-[#1B365D]">
                      <span>Total Tagihan</span>
                      <span className="font-mono tabular-nums">
                        Rp {liveTotalTagihan.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </>
                )}
                {useDp && (
                  <>
                    <div className="flex justify-between gap-4 pt-1 text-[#475569]">
                      <span>DP 50%</span>
                      <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                        Rp {liveDpAmount.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 font-bold text-[#B91C1C]">
                      <span>Kekurangan Bayar</span>
                      <span className="font-mono tabular-nums">
                        Rp {liveRemainingAmount.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            <div>
              <label htmlFor="inv-notes" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                Catatan Pembayaran
              </label>
              <textarea
                id="inv-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Rekening atau keterangan pembayaran"
                className={'w-full resize-none ' + INPUT_CLASS}
              />
            </div>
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
              {loading ? 'Menyimpan...' : editData ? 'Simpan Perubahan' : 'Simpan Invoice'}
            </button>
          </div>
        </form>
      </div>

      <SuccessBadgeModal
        isOpen={showSuccessBadge}
        message={editData ? 'Perubahan invoice disimpan' : 'Invoice baru berhasil disimpan'}
        onClose={finishSuccess}
      />
    </div>
  )
}
