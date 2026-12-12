'use client'

import { useEffect } from 'react'

interface SuccessBadgeModalProps {
  isOpen: boolean
  message?: string
  onClose?: () => void
}

export default function SuccessBadgeModal({
  isOpen,
  message = 'Dokumen berhasil disimpan',
  onClose,
}: SuccessBadgeModalProps) {
  useEffect(() => {
    if (!isOpen || !onClose) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/45 p-4"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-xs rounded-2xl border border-slate-300 bg-white p-6 text-center shadow-2xl">
        <div
          aria-hidden="true"
          className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-[#F0FDF4] text-[#166534]"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M5 13l4 4L19 7" strokeLinecap="square" strokeLinejoin="miter" />
          </svg>
        </div>
        <p className="text-sm font-bold text-[#0F172A]">{message}</p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mt-4 min-h-11 w-full rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A]"
          >
            Selesai
          </button>
        )}
      </div>
    </div>
  )
}
