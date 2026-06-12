import React from 'react'
import { GraduationCap } from 'lucide-react'

export default function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center gap-4">
      <div className="w-16 h-16 bg-brand-500 rounded-2xl flex items-center justify-center animate-pulse">
        <GraduationCap size={32} className="text-white" />
      </div>
      <div className="text-center">
        <p className="text-white font-600 text-sm animate-pulse">An Intelligent IoT-based Smart-bin System</p>
        <p className="text-slate-500 text-xs mt-1">University of Dodoma (UDOM) · Loading…</p>
      </div>
    </div>
  )
}
