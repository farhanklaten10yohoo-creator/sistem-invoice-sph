'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { Lock, User, ArrowRight } from 'lucide-react'

const ERROR_COLOR = '#F43F5E'

// Gelombang zig-zag di tepi bawah kotak saat salah:
// muncul sekaligus, bergerak menggelombang, tingginya mengecil halus sampai jadi garis lurus
const ZIG_AMP = 3.5 // tinggi puncak gelombang (satuan viewBox)
const ZIG_PERIOD = 8 // jarak antar puncak (makin kecil = makin rapat)
const ZIG_STEP = 2 // kerapatan titik penggambaran
const ZIG_ATTACK = 0.15 // detik: waktu membesar sampai penuh
const ZIG_DECAY = 1.75 // detik: waktu mengecil sampai rata
const ZIG_SPEED = 1.4 // kecepatan gelombang bergeser

// Gelombang segitiga: hasil -1..1
function tri(u: number) {
  const f = ((u % 1) + 1) % 1
  return f < 0.5 ? 4 * f - 1 : 3 - 4 * f
}

// Tinggi gelombang pada detik ke-t: cepat membesar, lalu mengecil halus ke nol
function waveAmplitude(t: number) {
  if (t <= 0) return 0
  if (t < ZIG_ATTACK) {
    const k = t / ZIG_ATTACK
    return 1 - Math.pow(1 - k, 3)
  }
  const u = (t - ZIG_ATTACK) / ZIG_DECAY
  if (u >= 1) return 0
  return Math.pow(1 - u, 1.6)
}

// Bentuk garis: kedua ujungnya selalu di garis tengah, jadi menyambung mulus ke sudut kotak
function buildWave(a: number, phase: number) {
  let d = ''
  for (let x = 0; x <= 200; x += ZIG_STEP) {
    const w = Math.pow(Math.sin((Math.PI * x) / 200), 0.6)
    const y = 5 + ZIG_AMP * a * w * tri(x / ZIG_PERIOD + phase)
    d += (x === 0 ? 'M ' : ' L ') + x + ' ' + y.toFixed(2)
  }
  return d
}

// Keyframes ditulis sebagai teks biasa (tanpa backtick)
const LOGIN_CSS = [
  '@keyframes lgPop { 0% { transform: scale(0); } 60% { transform: scale(1.3); } 100% { transform: scale(1); } }',
  '@keyframes lgMsg { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }',
].join('\n')

function ErrorMark() {
  return (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] font-bold leading-none text-white"
      style={{ background: ERROR_COLOR, animation: 'lgPop 380ms cubic-bezier(0.34, 1.56, 0.64, 1) both' }}
    >
      !
    </span>
  )
}

function Zigzag() {
  const pathRef = useRef<SVGPathElement>(null)
  const eraserRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const total = ZIG_ATTACK + ZIG_DECAY

    const frame = (now: number) => {
      const t = (now - start) / 1000
      const a = waveAmplitude(t)
      if (pathRef.current) {
        pathRef.current.setAttribute('d', buildWave(a, t * ZIG_SPEED))
        pathRef.current.style.opacity = String(Math.min(1, a * 5))
      }
      // Penutup garis lurus ikut memudar saat gelombang hampir rata, jadi garis kembali tanpa tumpukan
      if (eraserRef.current) eraserRef.current.style.opacity = String(Math.min(1, a / 0.3))
      if (t < total) raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <>
      {/* Penutup: menyembunyikan garis lurus di bawah gelombang selama gelombang terlihat */}
      <span
        ref={eraserRef}
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{ left: 10.5, right: 10.5, bottom: -1.75, height: 2, background: '#FFF1F4', opacity: 0 }}
      />
      <svg
        viewBox="0 0 200 10"
        preserveAspectRatio="none"
        className="pointer-events-none absolute"
        style={{ left: 10.5, right: 10.5, bottom: -5.75, width: 'calc(100% - 21px)', height: 10 }}
      >
        <path
          ref={pathRef}
          d="M 0 5 L 200 5"
          fill="none"
          stroke={ERROR_COLOR}
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={{ opacity: 0 }}
        />
      </svg>
    </>
  )
}

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorKey, setErrorKey] = useState(0) // naik tiap gagal, supaya animasi diputar ulang
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Otomatis menambahkan domain di belakang username agar sesuai sistem Supabase Auth
    const emailFormatted = username.trim().toLowerCase() + '@shafa.com'

    const { error } = await supabase.auth.signInWithPassword({
      email: emailFormatted,
      password,
    })

    if (error) {
      const msg = error.message.toLowerCase().includes('invalid login')
        ? 'Username atau kata sandi salah'
        : error.message
      setError(msg)
      setErrorKey((k) => k + 1)
      setLoading(false)
    } else {
      router.push('/dashboard')
    }
  }

  const hasError = error !== null
  const boxBase =
    'group relative flex items-center gap-3 rounded-xl border-[1.5px] px-4 py-2 transition-colors duration-300 '
  const boxClass = hasError
    ? boxBase + 'bg-[#FFF1F4]'
    : boxBase + 'border-gray-300 bg-white focus-within:border-[#6E5BFF] focus-within:ring-4 focus-within:ring-[#6E5BFF]/15'
  const boxStyle = hasError ? { borderColor: ERROR_COLOR } : undefined
  const labelClass =
    'block text-[11px] font-medium tracking-wide transition-colors ' +
    (hasError ? '' : 'text-gray-500 group-focus-within:text-[#6E5BFF]')
  const labelStyle = hasError ? { color: ERROR_COLOR } : undefined
  const inputClass =
    'w-full bg-transparent text-sm font-medium text-gray-800 outline-none placeholder:font-normal placeholder:text-gray-400'

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F7FF] px-4">
      <style>{LOGIN_CSS}</style>

      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#E8E6FB] bg-white p-8 shadow-xl">
        <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#6E5BFF,#38C6FF)]" />

        <h2 className="mb-2 text-center text-2xl font-bold text-gray-800">Login Aplikasi</h2>
        <p className="mb-6 text-center text-sm text-gray-500">Sistem Pembuatan Invoice & SPH</p>

        <form onSubmit={handleLogin} className="space-y-4">
          {/* Username */}
          <div className={boxClass} style={boxStyle}>
            <span className={hasError ? 'text-[#F43F5E]' : 'text-gray-400 group-focus-within:text-[#6E5BFF]'}>
              <User size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <label className={labelClass} style={labelStyle}>Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  if (error) setError(null)
                }}
                className={inputClass}
                placeholder="Masukkan username Anda"
              />
            </div>
            {hasError && <ErrorMark key={'u' + errorKey} />}
            {hasError && <Zigzag key={'uz' + errorKey} />}
          </div>

          {/* Kata sandi */}
          <div>
            <div className={boxClass} style={boxStyle}>
              <span className={hasError ? 'text-[#F43F5E]' : 'text-gray-400 group-focus-within:text-[#6E5BFF]'}>
                <Lock size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <label className={labelClass} style={labelStyle}>Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError(null)
                  }}
                  className={inputClass}
                  placeholder="••••••••"
                />
              </div>
              {hasError && <ErrorMark key={'p' + errorKey} />}
              {hasError && <Zigzag key={'pz' + errorKey} />}
            </div>

            {hasError && (
              <p
                key={'m' + errorKey}
                className="mt-2 text-xs font-medium"
                style={{ color: ERROR_COLOR, animation: 'lgMsg 300ms ease-out both' }}
              >
                {error}
              </p>
            )}
          </div>

          {/* Tombol Masuk: pill gradasi, hover membesar + warna lebih tua, ditekan mengempis */}
          <button
            type="submit"
            disabled={loading}
            className="group/btn relative w-full overflow-hidden rounded-full py-3 text-sm font-bold text-white shadow-lg shadow-[#6E5BFF]/30 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.03] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
            style={{ background: 'linear-gradient(90deg, #6E5BFF, #38C6FF)' }}
          >
            {/* Lapisan gradasi lebih tua, memudar masuk saat hover */}
            <span
              className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/btn:opacity-100"
              style={{ background: 'linear-gradient(90deg, #4F3FE0, #1B8FD6)' }}
            />
            <span className="relative z-10 inline-flex items-center justify-center gap-2">
              {loading ? 'Memproses...' : 'Masuk'}
              {!loading && (
                <ArrowRight size={16} className="transition-transform duration-300 group-hover/btn:translate-x-1" />
              )}
            </span>
          </button>
        </form>
      </div>
    </div>
  )
}