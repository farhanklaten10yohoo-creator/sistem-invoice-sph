'use client'


import React from 'react'


interface SuccessBadgeModalProps {
  isOpen: boolean
}


export default function SuccessBadgeModal({ isOpen }: SuccessBadgeModalProps) {
  if (!isOpen) return null


  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      {/* Stage Area: 300 x 190 px, Background putih */}
      <div
        className="relative flex flex-col items-center justify-center rounded-2xl shadow-2xl overflow-hidden border border-gray-200"
        style={{ width: '300px', maxWidth: '88vw', height: '190px', backgroundColor: '#FFFFFF' }}
      >
        {/* Container Badge (efek pop) */}
        <div
          className="relative flex items-center justify-center"
          style={{ animation: 'sbmPopBadge 4s ease-in-out infinite' }}
        >
          {/* Glow belakang */}
          <div
            className="absolute rounded-full pointer-events-none"
            style={{
              width: '120px',
              height: '120px',
              background: 'rgba(80, 150, 255, 0.35)',
              filter: 'blur(30px)',
              animation: 'sbmFadeInGlow 4s ease-in-out infinite',
            }}
          />


          <svg width="120" height="120" viewBox="-92 -92 184 184" className="relative z-10">
            <defs>
              {/* userSpaceOnUse supaya gradient stabil di stroke (Safari/Chrome) */}
              <linearGradient
                id="sbmBadgeGrad"
                gradientUnits="userSpaceOnUse"
                x1="-77"
                y1="-77"
                x2="77"
                y2="77"
              >
                <stop offset="0%" stopColor="#6E5BFF" />
                <stop offset="100%" stopColor="#38C6FF" />
              </linearGradient>
            </defs>


            {/* 1. Track redup */}
            <circle
              cx="0"
              cy="0"
              r="77"
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="11"
            />


            {/* 2. Background lingkaran penuh di akhir */}
            <circle
              cx="0"
              cy="0"
              r="77"
              fill="url(#sbmBadgeGrad)"
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animation: 'sbmFillBgBlock 4s ease-in-out infinite',
              }}
            />


            {/* 3. Stroke gradasi berputar searah jarum jam (mulai jam 12) */}
            <g transform="rotate(-90)">
              <circle
                cx="0"
                cy="0"
                r="77"
                fill="none"
                stroke="url(#sbmBadgeGrad)"
                strokeWidth="11"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray="100 100"
                style={{
                  strokeDashoffset: 100,
                  animation: 'sbmDrawArc 4s cubic-bezier(0.4, 0, 0.2, 1) infinite',
                }}
              />
            </g>


            {/* 4. Centang putih */}
            <path
              d="M -35 2 L -10 27 L 37 -23"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="100"
              strokeDasharray="100 100"
              style={{
                strokeDashoffset: 100,
                opacity: 0,
                animation: 'sbmDrawCheck 4s ease-in-out infinite',
              }}
            />
          </svg>
        </div>


        <p className="mt-3 text-[11px] font-medium tracking-wider text-gray-500 uppercase animate-pulse">
          Berhasil Disimpan
        </p>


        {/* global: supaya nama keyframes terbaca oleh inline style */}
        <style jsx global>{`
          @keyframes sbmDrawArc {
            0% {
              stroke-dashoffset: 100;
              opacity: 1;
            }
            50% {
              stroke-dashoffset: 0;
              opacity: 1;
            }
            53%,
            100% {
              stroke-dashoffset: 0;
              opacity: 0;
            }
          }
          @keyframes sbmFillBgBlock {
            0%,
            50% {
              opacity: 0;
              transform: scale(0.95);
            }
            54%,
            95% {
              opacity: 1;
              transform: scale(1);
            }
            100% {
              opacity: 0;
              transform: scale(0.95);
            }
          }
          @keyframes sbmPopBadge {
            0%,
            55% {
              transform: scale(1);
            }
            62% {
              transform: scale(1.15);
            }
            85%,
            100% {
              transform: scale(1);
            }
          }
          @keyframes sbmFadeInGlow {
            0%,
            50% {
              opacity: 0;
            }
            55%,
            90% {
              opacity: 1;
            }
            100% {
              opacity: 0;
            }
          }
          @keyframes sbmDrawCheck {
            0%,
            55% {
              stroke-dashoffset: 100;
              opacity: 0;
            }
            60% {
              opacity: 1;
            }
            75%,
            90% {
              stroke-dashoffset: 0;
              opacity: 1;
            }
            100% {
              stroke-dashoffset: 100;
              opacity: 0;
            }
          }
        `}</style>
      </div>
    </div>
  )
}