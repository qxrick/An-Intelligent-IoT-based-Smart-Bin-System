import React, { useState } from 'react'
import { Eye, EyeOff, Loader2, AlertCircle, Wifi, GraduationCap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login } = useAuth()
  const [form,     setForm]     = useState({ username: '', password: '' })
  const [show,     setShow]     = useState(false)
  const [remember, setRemember] = useState(false)
  const [loading,  setLoading]  = useState(false)
  const [err,      setErr]      = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.username || !form.password) { setErr('Please enter username and password'); return }
    setErr(''); setLoading(true)
    try {
      await login(form.username, form.password)
    } catch (e) {
      setErr(e.response?.data?.message || 'Login failed. Check credentials or backend connection.')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-brand-900 flex items-center justify-center p-4">
      {/* dot grid bg */}
      <div className="absolute inset-0 opacity-5" style={{ backgroundImage:'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize:'40px 40px' }} />

      <div className="relative w-full max-w-md">
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden">

          {/* Header */}
          <div className="bg-gradient-to-br from-brand-600 to-brand-800 px-8 py-10 text-center">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
              <GraduationCap size={32} className="text-white" />
            </div>
            <h1 className="text-xl font-800 text-white leading-tight">
              An Intelligent IoT-based<br />Smart-bin System
            </h1>
            <p className="text-brand-200 text-sm mt-2">University of Dodoma (UDOM)</p>
            <div className="flex items-center justify-center gap-2 mt-2">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              <span className="text-brand-200 text-xs">Dodoma, Tanzania</span>
            </div>
          </div>

          {/* Form */}
          <div className="px-8 py-8">
            <h2 className="text-lg font-700 text-slate-900 dark:text-white mb-1">Administrator Login</h2>
            <p className="text-sm text-slate-400 mb-6">Sign in to access the system dashboard</p>

            {err && (
              <div className="flex items-start gap-3 px-4 py-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl mb-5 text-sm text-red-700 dark:text-red-400">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <span>{err}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Username */}
              <div>
                <label className="block text-xs font-600 text-slate-500 dark:text-slate-400 mb-1.5">Username</label>
                <input
                  type="text"
                  value={form.username}
                  onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                  placeholder="Enter your username"
                  autoComplete="username"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-600 text-slate-500 dark:text-slate-400 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={show ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 pr-11 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-400 transition"
                  />
                  <button type="button" onClick={() => setShow(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Remember me */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="remember"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  className="w-4 h-4 accent-brand-500 cursor-pointer"
                />
                <label htmlFor="remember" className="text-sm text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                  Remember me
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-600 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {loading ? <><Loader2 size={16} className="animate-spin" /> Signing in…</> : 'Sign In'}
              </button>
            </form>

            {/* Credentials hint */}
            <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <p className="text-xs font-600 text-slate-500 mb-2">Default Admin Credentials:</p>
              <div className="space-y-1 text-xs font-mono text-slate-600 dark:text-slate-300">
                <p>👤 Username: <span className="font-700">admin</span></p>
                <p>🔑 Password: <span className="font-700">grp009</span></p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 mt-5 text-xs text-slate-400">
              <Wifi size={12} />
              <span>Backend must be running on port 5000</span>
            </div>
          </div>
        </div>

        <p className="text-center text-slate-500 text-xs mt-6">
          An Intelligent IoT-based Smart-bin System · UDOM GRP 009 · v2.0
        </p>
      </div>
    </div>
  )
}
