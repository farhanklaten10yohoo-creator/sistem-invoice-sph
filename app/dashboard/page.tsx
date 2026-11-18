'use client'


import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { Building2, ArrowRight, LogOut } from 'lucide-react'


interface Company {
  id: string
  name: string
  address: string
}


// Warna senada dengan PageTabs: ungu #6E5BFF -> biru #38C6FF
const GRADIENT_BLOCK = 'linear-gradient(135deg, #6E5BFF, #38C6FF)'


// Bingkai "spotlight": garis gradasi + glow lembut
const CARD_FRAME_STYLE: React.CSSProperties = {
  border: '1.5px solid transparent',
  background:
    'linear-gradient(#FFFFFF, #FFFFFF) padding-box, linear-gradient(135deg, #6E5BFF, #38C6FF) border-box',
  boxShadow: '0 14px 30px -12px rgba(110, 91, 255, 0.5)',
}


export default function DashboardPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [pressedId, setPressedId] = useState<string | null>(null)
  const router = useRouter()


  useEffect(() => {
    // Cek sesi aktif saat halaman dimuat / direfresh
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/login')
        return
      }
      fetchCompanies()
    }


    checkUser()


    // Listener untuk memantau perubahan status Auth (misal token expired / logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        router.push('/login')
      }
    })


    return () => {
      subscription.unsubscribe()
    }
  }, [router])


  const fetchCompanies = async () => {
    const { data, error } = await supabase.from('companies').select('*')
    if (error) {
      console.error('Error fetching companies:', error.message)
    } else {
      setCompanies(data || [])
    }
    setLoading(false)
  }


  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }


  return (
    <div className="min-h-screen bg-[#F6F7FF] p-6">
      <div className="mx-auto max-w-4xl">
        {/* Header Dashboard */}
        <div className="relative mb-8 flex items-center justify-between overflow-hidden rounded-xl border border-[#E8E6FB] bg-white p-6 shadow-sm">
          <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#6E5BFF,#38C6FF)]" />
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Pilih Perusahaan</h1>
            <p className="text-sm text-gray-500">Silakan pilih perusahaan untuk mengelola SPH & Invoice</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 transition"
          >
            <LogOut size={16} /> Keluar
          </button>
        </div>


        {/* Daftar Kartu Perusahaan */}
        {loading ? (
          <div className="text-center py-12 text-gray-500">Memuat data perusahaan...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {companies.map((company) => {
              // Spotlight: kartu yang disorot menyala, kartu lain meredup
              const lit = hoveredId === company.id
              const dimmed = hoveredId !== null && !lit
              const pressed = pressedId === company.id


              return (
                <div
                  key={company.id}
                  onClick={() => router.push('/company/' + company.id + '/invoice')}
                  onMouseEnter={() => setHoveredId(company.id)}
                  onMouseLeave={() => {
                    setHoveredId(null)
                    setPressedId(null)
                  }}
                  onMouseDown={() => setPressedId(company.id)}
                  onMouseUp={() => setPressedId(null)}
                  className="relative cursor-pointer rounded-2xl"
                  style={{
                    // Pop-up: membesar + naik saat menyala, mengempis saat ditekan, memantul saat dilepas
                    transform: pressed ? 'scale(0.97)' : lit ? 'scale(1.03) translateY(-4px)' : 'scale(1)',
                    transition: 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    zIndex: lit ? 20 : 1,
                  }}
                >
                  {/* Lapisan dasar: garis tipis + latar putih */}
                  <div className="absolute inset-0 rounded-2xl border border-gray-200 bg-white shadow-sm" />
                  {/* Bingkai gradasi: memudar masuk saat kartu menyala */}
                  <div
                    className="absolute inset-0 rounded-2xl pointer-events-none transition-opacity duration-300 ease-out"
                    style={{ ...CARD_FRAME_STYLE, opacity: lit ? 1 : 0 }}
                  />


                  {/* Isi kartu */}
                  <div
                    className="relative z-10 flex h-full flex-col justify-between p-8 transition-opacity duration-300 ease-out"
                    style={{ opacity: dimmed ? 0.55 : 1 }}
                  >
                    <div>
                      {/* Blok ikon gradasi */}
                      <div
                        className="mb-4 inline-flex rounded-xl p-3 text-white shadow-md shadow-[#6E5BFF]/30"
                        style={{
                          background: GRADIENT_BLOCK,
                          transform: lit ? 'scale(1.1) rotate(-4deg)' : 'scale(1) rotate(0deg)',
                          transition: 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                        }}
                      >
                        <Building2 size={28} />
                      </div>
                      <h2 className="text-xl font-bold text-gray-800 mb-1">{company.name}</h2>
                      <p className="text-sm text-gray-500">{company.address}</p>
                    </div>


                    <div className="mt-8 flex items-center justify-between border-t border-gray-100 pt-4 text-sm font-medium text-[#6E5BFF]">
                      <span>Kelola Dokumen</span>
                      <ArrowRight
                        size={18}
                        style={{
                          transform: lit ? 'translateX(4px)' : 'translateX(0)',
                          transition: 'transform 300ms ease-out',
                        }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}