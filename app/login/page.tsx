'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  // Reset state saat halaman login dipulihkan dari Next.js Activity/Router Cache
  useEffect(() => {
    setLoading(false)
    const handlePageShow = () => setLoading(false)
    window.addEventListener('pageshow', handlePageShow)
    return () => {
      window.removeEventListener('pageshow', handlePageShow)
      setLoading(false)
      setPassword('')
      setShowPassword(false)
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const trimmedUser = username.trim().toLowerCase()
    if (!trimmedUser || !password) {
      setError('Masukkan username dan kata sandi terlebih dahulu.')
      setLoading(false)
      return
    }

    try {
      // Domain internal ditambahkan otomatis agar sesuai format akun di Supabase Auth
      const emailFormatted = trimmedUser + '@shafa.com'

      const { error: authError } = await supabase.auth.signInWithPassword({
        email: emailFormatted,
        password,
      })

      if (authError) {
        const msg = authError.message.toLowerCase().includes('invalid login')
          ? 'Username atau kata sandi tidak sesuai.'
          : authError.message
        setError(msg)
        setLoading(false)
        return
      }

      const { data: companies } = await supabase
        .from('companies')
        .select('id')
        .order('name', { ascending: true })
        .limit(1)

      if (companies && companies.length > 0) {
        router.replace(`/company/${companies[0].id}/invoice`)
      } else {
        router.replace('/dashboard')
      }
    } catch {
      setError('Terjadi gangguan koneksi. Coba lagi.')
      setLoading(false)
    }
  }

  return (
    <div className="ledger-login-surface min-h-dvh flex items-center justify-center p-4 sm:p-6">
      <main
        id="main-content"
        tabIndex={-1}
        className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-[0_20px_50px_-20px_rgba(15,23,42,0.22)]"
      >
        {/* Crest header gelap dengan logo center */}
        <div className="bg-[#0F172A] px-7 pt-8 pb-7 text-center text-white">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2.5 ring-4 ring-white/10">
            <img
              src="/logo-shafa.png"
              alt="Logo Shafa Marwa Ghani"
              width={48}
              height={41}
              fetchPriority="high"
              className="h-auto w-11 object-contain"
            />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">
            Sistem Invoice &amp; SPH
          </h1>
          <p className="mt-1 font-mono text-[11px] font-medium tracking-wider uppercase text-[#CBD5E1]">
            CV Shafa Marwa Ghani
          </p>
        </div>

        {/* Formulir kredensial */}
        <div className="p-7">
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-300 bg-[#FEF2F2] px-3.5 py-3 text-xs sm:text-sm text-[#B91C1C]"
            >
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="mt-0.5 shrink-0"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4m0 4h.01" strokeLinecap="round" />
              </svg>
              <span className="font-medium">{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#475569]">
                Username
              </label>
              <div className="relative">
                <svg
                  aria-hidden="true"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" strokeLinecap="round" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  enterKeyHint="next"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    if (error) setError(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      passwordRef.current?.focus()
                    }
                  }}
                  aria-invalid={error ? 'true' : undefined}
                  placeholder="Username"
                  className="min-h-11 w-full rounded-xl border border-[#64748B] bg-[#F8F8F6] py-2.5 pl-10 pr-3.5 text-sm font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#475569] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:ring-2 focus:ring-[#1E3A8A]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#475569]">
                Kata Sandi
              </label>
              <div className="relative">
                <svg
                  aria-hidden="true"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="go"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError(null)
                  }}
                  aria-invalid={error ? 'true' : undefined}
                  placeholder="••••••••"
                  className="min-h-11 w-full rounded-xl border border-[#64748B] bg-[#F8F8F6] py-2.5 pl-10 pr-12 text-sm font-medium text-[#0F172A] placeholder:font-normal placeholder:text-[#475569] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:ring-2 focus:ring-[#1E3A8A]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                  className="absolute right-0 top-0 flex h-full min-w-11 items-center justify-center rounded-r-xl text-[#475569] transition-colors hover:text-[#0F172A]"
                >
                  {showPassword ? (
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="min-h-12 w-full rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-bold text-white transition-all hover:bg-[#1E3A8A] active:scale-[0.99] disabled:opacity-60"
              >
                {loading ? 'Memproses...' : 'Masuk'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  )
}
