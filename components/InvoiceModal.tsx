'use client'


import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { X, Plus, Trash2 } from 'lucide-react'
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


// Gaya warna (senada dengan PageTabs: ungu #6E5BFF -> biru #38C6FF)
const INPUT_BASE =
  'rounded-lg border border-gray-300 p-2 focus:border-[#6E5BFF] focus:outline-none focus:ring-2 focus:ring-[#6E5BFF]/20'
const PRIMARY_BTN =
  'rounded-lg bg-[linear-gradient(90deg,#6E5BFF,#38C6FF)] px-6 py-2 font-medium text-white shadow-md shadow-[#6E5BFF]/30 transition hover:brightness-110 disabled:opacity-50'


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
  const [showSuccessBadge, setShowSuccessBadge] = useState(false)


  useEffect(() => {
    if (isOpen) {
      fetchExistingCustomersAndInvoices()
      setSelectedPastInvoiceId('')
      if (editData) {
        setInvoiceNumber(editData.invoice_number)
        setDate(editData.date)
        setClientName(editData.client_name)
        setClientAddress(editData.client_address)
        setUseDp(editData.use_dp)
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
      setItems(data.map(i => ({ item_name: i.item_name, quantity: i.quantity, price: i.price })))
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
    // Ambil daftar invoice lama perusahaan ini beserta rinciannya agar bisa memilih kekurangan bayar otomatis
    let invList: any[] | null = null
    const { data, error } = await supabase
      .from('invoices')
      .select('id, invoice_number, date, client_name, client_address, use_dp, previous_balance')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })

    if (error) {
      // Fallback jika kolom previous_balance belum dibuat di Supabase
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
      const list = Array.from(uniqueMap, ([name, address]) => ({ name, address }))
      setSavedCustomers(list)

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


    const { data: { user } } = await supabase.auth.getUser()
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
          ? '\n\nPastikan kolom previous_balance dan previous_balance_note sudah ditambahkan ke tabel invoices di Supabase.'
          : ''
        alert('Gagal mengupdate invoice: ' + updateError.message + schemaHint)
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
          ? '\n\nPastikan kolom previous_balance dan previous_balance_note sudah ditambahkan ke tabel invoices di Supabase.'
          : ''
        alert('Gagal menyimpan invoice: ' + (invError?.message || 'Unknown error') + schemaHint)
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
    setTimeout(() => {
      setShowSuccessBadge(false)
      onSuccess()
      onClose()
    }, 4000)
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#13131C]/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-2xl p-6 shadow-xl relative my-auto max-h-[92vh] overflow-y-auto">
        {/* Aksen gradasi di sisi atas */}
        <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#6E5BFF,#38C6FF)]" />


        <div className="flex justify-between items-center pb-4 border-b border-[#E8E6FB] mb-4">
          <h2 className="text-lg font-bold text-gray-800">{editData ? 'Edit Invoice' : 'Buat Invoice Baru'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-[#6E5BFF] transition">
            <X size={20} />
          </button>
        </div>


        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-gray-700 mb-1">No. Invoice</label>
              <input
                type="text"
                disabled
                value={invoiceNumber}
                className="w-full rounded-lg border border-gray-300 bg-gray-100 p-2 text-gray-500 font-semibold cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block font-medium text-gray-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={'w-full ' + INPUT_BASE}
              />
            </div>
          </div>


          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-gray-700 mb-1">Nama Customer</label>
              <input
                type="text"
                list="customer-list"
                required
                value={clientName}
                onChange={(e) => handleCustomerSelect(e.target.value)}
                placeholder="Ketik atau pilih customer..."
                className={'w-full ' + INPUT_BASE}
              />
              <datalist id="customer-list">
                {savedCustomers.map((c, i) => (
                  <option key={i} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-medium text-gray-700 mb-1">Alamat Customer</label>
              <textarea
                required
                rows={2}
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                placeholder="Alamat lengkap customer..."
                className={'w-full resize-none ' + INPUT_BASE}
              />
            </div>
          </div>


          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="font-bold text-gray-700">Rincian Barang</label>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center gap-1 text-[#6E5BFF] hover:text-[#4B3FD6] font-medium"
              >
                <Plus size={14} /> Tambah Barang
              </button>
            </div>


            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {items.map((item, index) => (
                <div key={index} className="flex gap-2 items-center">
                  <input
                    type="text"
                    required
                    placeholder="Nama Barang"
                    value={item.item_name}
                    onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                    className={'flex-1 ' + INPUT_BASE}
                  />
                  <input
                    type="number"
                    required
                    placeholder="Jumlah"
                    value={item.quantity}
                    onFocus={(e) => e.target.value === '0' && handleItemChange(index, 'quantity', '')}
                    onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                    className={'w-20 text-center ' + INPUT_BASE}
                  />
                  <input
                    type="number"
                    required
                    placeholder="Harga Satuan"
                    value={item.price}
                    onFocus={(e) => e.target.value === '0' && handleItemChange(index, 'price', '')}
                    onChange={(e) => handleItemChange(index, 'price', e.target.value)}
                    className={'w-28 text-right ' + INPUT_BASE}
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>


          {/* Kekurangan Bayar Sebelumnya (Otomatis dari Invoice Lama atau Input Manual) */}
          <div className="rounded-xl border border-[#E8E6FB] bg-[#F6F7FF]/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-gray-700">
                Kekurangan Bayar Sebelumnya <span className="font-normal text-gray-400">(Opsional)</span>
              </label>
              {(livePrevBalance > 0 || previousBalanceNote) && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviousBalance('')
                    setPreviousBalanceNote('')
                    setSelectedPastInvoiceId('')
                  }}
                  className="text-[11px] font-medium text-red-500 hover:text-red-700 transition"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {matchingPastInvoices.length > 0 && (
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">
                  Ambil Otomatis dari Invoice Lama ({clientName})
                </label>
                <select
                  value={selectedPastInvoiceId}
                  onChange={(e) => handleSelectPastInvoice(e.target.value)}
                  className={'w-full bg-white ' + INPUT_BASE}
                >
                  <option value="">-- Pilih invoice lama untuk isi otomatis (atau ketik manual di bawah) --</option>
                  {matchingPastInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} ({inv.date}) — {inv.use_dp ? 'Sisa DP' : 'Total'}: Rp{' '}
                      {inv.suggested_amount.toLocaleString('id-ID')}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">Nominal Kekurangan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={previousBalance}
                  onFocus={(e) => e.target.value === '0' && setPreviousBalance('')}
                  onChange={(e) => {
                    setPreviousBalance(e.target.value)
                    setSelectedPastInvoiceId('')
                  }}
                  placeholder="0 (kosongkan jika tidak ada)"
                  className={'w-full bg-white text-right ' + INPUT_BASE}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-600 mb-1">
                  Referensi / Keterangan <span className="text-gray-400">(Opsional)</span>
                </label>
                <input
                  type="text"
                  value={previousBalanceNote}
                  onChange={(e) => setPreviousBalanceNote(e.target.value)}
                  placeholder="Contoh: INV-2026-0003"
                  className={'w-full bg-white ' + INPUT_BASE}
                />
              </div>
            </div>
          </div>


          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="use_dp"
              checked={useDp}
              onChange={(e) => setUseDp(e.target.checked)}
              className="rounded border-gray-300 accent-[#6E5BFF] h-4 w-4"
            />
            <label htmlFor="use_dp" className="font-medium text-gray-700 cursor-pointer">
              Gunakan Opsi DP 50% (Dihitung dari Sub Total barang baru)
            </label>
          </div>


          {/* Ringkasan perhitungan otomatis sebelum disimpan */}
          {(liveSubTotal > 0 || livePrevBalance > 0) && (
            <div className="rounded-xl border border-[#E8E6FB] bg-gray-50 p-3 space-y-1 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Sub Total Barang Baru</span>
                <span className="font-medium text-gray-800">Rp {liveSubTotal.toLocaleString('id-ID')}</span>
              </div>
              {livePrevBalance > 0 && (
                <>
                  <div className="flex justify-between text-amber-700">
                    <span>
                      Kekurangan Bayar Sebelumnya{previousBalanceNote.trim() ? ` (${previousBalanceNote.trim()})` : ''}
                    </span>
                    <span className="font-semibold">Rp {livePrevBalance.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between border-t border-gray-200 pt-1 font-bold text-[#6E5BFF]">
                    <span>Total Tagihan</span>
                    <span>Rp {liveTotalTagihan.toLocaleString('id-ID')}</span>
                  </div>
                </>
              )}
              {useDp && (
                <>
                  <div className="flex justify-between text-gray-600 pt-0.5">
                    <span>DP 50% (dari Sub Total)</span>
                    <span className="font-medium text-gray-800">Rp {liveDpAmount.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between font-bold text-red-600">
                    <span>Kekurangan Bayar</span>
                    <span>Rp {liveRemainingAmount.toLocaleString('id-ID')}</span>
                  </div>
                </>
              )}
            </div>
          )}


          <div>
            <label className="block font-medium text-gray-700 mb-1">Catatan Pembayaran</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Pembayaran melalui Rekening BRI..."
              className={'w-full resize-none ' + INPUT_BASE}
            />
          </div>


          <div className="flex justify-end gap-2 pt-4 border-t border-[#E8E6FB]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-gray-100 px-4 py-2 font-medium text-gray-600 hover:bg-gray-200 transition"
            >
              Batal
            </button>
            <button type="submit" disabled={loading} className={PRIMARY_BTN}>
              {loading ? 'Menyimpan...' : editData ? 'Simpan Perubahan' : 'Simpan Invoice'}
            </button>
          </div>
        </form>
      </div>


      {/* Pemanggilan Komponen Success Badge */}
      <SuccessBadgeModal isOpen={showSuccessBadge} />
    </div>
  )
}