'use client'


import { useEffect, useState, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, useParams } from 'next/navigation'
import { Plus, ArrowLeft, Building2, Pencil, Trash2 } from 'lucide-react'
import SphModal from '@/components/SphModal'
import SphPreview from '@/components/SphPreview'
import PageTabs from '@/components/PageTabs'


// Komponen utama yang menggunakan useParams dibungkus di sini
// Bingkai "spotlight" untuk kartu arsip: garis gradasi ungu-biru + glow lembut
const CARD_FRAME_STYLE: React.CSSProperties = {
  border: '1.5px solid transparent',
  background:
    'linear-gradient(#FFFFFF, #FFFFFF) padding-box, linear-gradient(135deg, #6E5BFF, #38C6FF) border-box',
  boxShadow: '0 8px 20px -8px rgba(110, 91, 255, 0.45)',
}


function SphContent() {
  const params = useParams()
  const companyId = params?.companyId as string


  const [company, setCompany] = useState<any>(null)
  const [sphList, setSphList] = useState<any[]>([])
  const [selectedSph, setSelectedSph] = useState<any | null>(null)
  const [selectedSphItems, setSelectedSphItems] = useState<any[]>([])
  
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editData, setEditData] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [pressedId, setPressedId] = useState<string | null>(null)
  const router = useRouter()


  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/login')
        return
      }
      if (companyId) fetchCompanyAndSph()
    }
    checkAuth()
  }, [companyId, router])


  const fetchCompanyAndSph = async () => {
    setLoading(true)
    const { data: compData } = await supabase.from('companies').select('*').eq('id', companyId).single()
    if (compData) setCompany(compData)


    const { data: sphData } = await supabase
      .from('sph')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })


    if (sphData) {
      setSphList(sphData)
      if (sphData.length > 0) {
        const currentSelected = selectedSph ? sphData.find(s => s.id === selectedSph.id) : sphData[0]
        if (currentSelected) {
          selectSphDetail(currentSelected.id, sphData)
        }
      } else {
        setSelectedSph(null)
        setSelectedSphItems([])
      }
    }
    setLoading(false)
  }


  const selectSphDetail = async (sphId: string, list = sphList) => {
    const sph = list.find((s) => s.id === sphId)
    if (!sph) return


    const { data: items } = await supabase.from('sph_items').select('*').eq('sph_id', sph.id)
    setSelectedSph(sph)
    setSelectedSphItems(items || [])
  }


  const handleDelete = async (sphId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('Apakah Anda yakin ingin menghapus SPH ini?')) return


    await supabase.from('sph_items').delete().eq('sph_id', sphId)
    const { error } = await supabase.from('sph').delete().eq('id', sphId)


    if (error) {
      alert('Gagal menghapus: ' + error.message)
    } else {
      fetchCompanyAndSph()
    }
  }


  const handleOpenEdit = (sph: any, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditData(sph)
    setIsModalOpen(true)
  }


  const handleOpenCreate = () => {
    setEditData(null)
    setIsModalOpen(true)
  }


  return (
    <div className="min-h-screen bg-[#F6F7FF] flex flex-col">
      <header className="bg-white border-b border-[#E8E6FB] px-6 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/dashboard')}
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-[#6E5BFF] font-medium"
          >
            <ArrowLeft size={16} /> Ganti Perusahaan
          </button>
          <span className="text-gray-300">|</span>
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-[#6E5BFF]" />
            <h1 className="font-bold text-gray-800">{company?.name || 'Memuat...'}</h1>
          </div>
        </div>


        {/* Menu bar liquid bulge: Invoice <-> SPH */}
        <PageTabs active="sph" companyId={companyId} />
      </header>


      <div className="flex-1 grid grid-cols-1 md:grid-cols-4 p-6 gap-6">
        <div className="bg-white rounded-xl p-4 shadow-sm border border-[#E8E6FB] flex flex-col h-[calc(100vh-140px)]">
          <div className="flex items-center justify-between mb-4 border-b pb-3">
            <h2 className="font-bold text-gray-800 text-sm">Arsip SPH</h2>
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1 bg-[linear-gradient(90deg,#6E5BFF,#38C6FF)] text-white px-3 py-1.5 rounded-lg text-xs font-medium shadow-md shadow-[#6E5BFF]/30 hover:brightness-110 transition"
            >
              <Plus size={14} /> Buat Baru
            </button>
          </div>


          <div className="flex-1 overflow-y-auto space-y-2 px-2 py-1.5">
            {loading ? (
              <p className="text-xs text-gray-400 text-center py-4">Memuat data...</p>
            ) : sphList.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">Belum ada SPH</p>
            ) : (
              sphList.map((sph) => (
                <div
                  key={sph.id}
                  onClick={() => selectSphDetail(sph.id)}
                  onMouseEnter={() => setHoveredId(sph.id)}
                  onMouseLeave={() => {
                    setHoveredId(null)
                    setPressedId(null)
                  }}
                  onMouseDown={() => setPressedId(sph.id)}
                  onMouseUp={() => setPressedId(null)}
                  className="relative cursor-pointer rounded-xl text-xs"
                  style={{
                    // Pop-up: membesar + naik sedikit saat menyala, mengempis saat ditekan, memantul saat dilepas
                    transform:
                      pressedId === sph.id
                        ? 'scale(0.97)'
                        : (hoveredId ? hoveredId === sph.id : selectedSph?.id === sph.id)
                        ? 'scale(1.04) translateY(-2px)'
                        : 'scale(1)',
                    transition: 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    zIndex: (hoveredId ? hoveredId === sph.id : selectedSph?.id === sph.id) ? 20 : 1,
                  }}
                >
                  {/* Lapisan dasar: garis tipis + latar putih */}
                  <div className="absolute inset-0 rounded-xl border border-gray-200 bg-white" />
                  {/* Bingkai gradasi: memudar masuk saat kartu menyala (hover / terpilih) */}
                  <div
                    className="absolute inset-0 rounded-xl pointer-events-none transition-opacity duration-300 ease-out"
                    style={{ ...CARD_FRAME_STYLE, opacity: (hoveredId ? hoveredId === sph.id : selectedSph?.id === sph.id) ? 1 : 0 }}
                  />
                  {/* Isi kartu: redup saat tidak menyala */}
                  <div
                    className="relative z-10 p-3 flex justify-between items-center transition-opacity duration-300 ease-out"
                    style={{ opacity: (hoveredId ? hoveredId === sph.id : selectedSph?.id === sph.id) ? 1 : 0.55 }}
                  >
                  <div className="flex-1 truncate pr-2">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-gray-800">{sph.sph_number}</span>
                      <span className="text-gray-500 text-[10px]">{sph.date}</span>
                    </div>
                    <p className="text-gray-600 truncate mb-1">{sph.client_name}</p>
                    {sph.updated_at && (
                      <p className="text-[9px] text-gray-400 italic">
                        Edited by {sph.updated_by} ({new Date(sph.updated_at).toLocaleDateString('id-ID')})
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={(e) => handleOpenEdit(sph, e)}
                      className="text-[#6E5BFF] hover:text-[#4B3FD6] p-1"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={(e) => handleDelete(sph.id, e)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title="Hapus"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>


        <div className="md:col-span-3 overflow-y-auto">
          {selectedSph ? (
            <SphPreview
              data={{
                ...selectedSph,
                company: company,
                items: selectedSphItems,
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-white rounded-xl border border-[#E8E6FB] p-12 text-gray-400 text-sm">
              Silakan pilih atau buat SPH terlebih dahulu.
            </div>
          )}
        </div>
      </div>


      <SphModal
        companyId={companyId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchCompanyAndSph}
        editData={editData}
      />
    </div>
  )
}


// Wrapper utama dengan Suspense untuk memenuhi aturan Next.js 16
export default function SphPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-gray-500 text-sm">Memuat halaman SPH...</div>}>
      <SphContent />
    </Suspense>
  )
}