'use client'

import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function DashboardRedirectPage() {
  const [status, setStatus] = useState<'loading' | 'empty' | 'error'>('loading')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const router = useRouter()

  const redirectToWorkspace = useCallback(async () => {
    setStatus('loading')
    setErrorMsg(null)

    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      router.replace('/login')
      return
    }

    const { data, error } = await supabase
      .from('companies')
      .select('id')
      .order('name', { ascending: true })
      .limit(1)

    if (error) {
      setErrorMsg(error.message)
      setStatus('error')
      return
    }

    if (data && data.length > 0) {
      router.replace(`/company/${data[0].id}/invoice`)
    } else {
      setStatus('empty')
    }
  }, [router])

  useEffect(() => {
    redirectToWorkspace()
  }, [redirectToWorkspace])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.assign('/login')
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-dvh bg-[#F3F4F6] flex items-center justify-center p-4"
    >
      {status === 'loading' ? (
        <p role="status" className="text-sm font-medium text-[#475569]">
          Membuka ruang kerja...
        </p>
      ) : status === 'error' ? (
        <div role="alert" className="w-full max-w-md rounded-lg border border-red-300 bg-[#FEF2F2] p-6 text-[#B91C1C]">
          <h1 className="text-base font-bold">Gagal memuat perusahaan</h1>
          <p className="mt-1 text-sm">{errorMsg}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={redirectToWorkspace}
              className="min-h-11 rounded-md bg-[#1B365D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#122644]"
            >
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-11 rounded-md border border-[#64748B] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-slate-100"
            >
              Keluar
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white p-6 text-center">
          <h1 className="text-base font-bold text-[#0F172A]">Belum ada perusahaan</h1>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-4 min-h-11 rounded-md border border-[#64748B] bg-white px-4 py-2 text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            Keluar
          </button>
        </div>
      )}
    </main>
  )
}
