import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react'
import { signInWithGoogleProfile } from '../lib/auth'

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  const isGoogleAvailable = Boolean(clientId && !clientId.includes('dummy'))
  const isWifiPreview = import.meta.env.VITE_WIFI_PREVIEW === 'true'

  useEffect(() => {
    if (!isOpen) return
    setError('')
    setLoading(false)
    setSuccessMessage('')
  }, [isOpen])

  const googleButton = useRef(null)
  const callbacks = useRef({ onAuthSuccess, onClose })
  callbacks.current = { onAuthSuccess, onClose }

  useEffect(() => {
    if (!isOpen || !isGoogleAvailable) return
    let active = true
    let attempts = 0
    const container = googleButton.current
    function renderGoogleButton() {
      const identity = window.google?.accounts?.id
      if (!identity || !container) return false
      identity.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          if (!active || !credential) return
          setLoading(true)
          setError('')
          try {
            const user = await signInWithGoogleProfile(credential)
            if (!active) return
            setSuccessMessage(`Signed in as ${user.email || 'Google user'}`)
            if (callbacks.current.onAuthSuccess) callbacks.current.onAuthSuccess(user)
            else window.location.reload()
            callbacks.current.onClose()
          } catch (failure) {
            if (active) setError(failure.message || 'Google sign-in could not be completed.')
          } finally {
            if (active) setLoading(false)
          }
        },
      })
      identity.renderButton(container, { type: 'standard', size: 'large', text: 'continue_with', shape: 'pill',
        width: Math.min(400, Math.floor(container.clientWidth)) })
      return true
    }
    const timer = window.setInterval(() => {
      if (renderGoogleButton()) window.clearInterval(timer)
      else if (++attempts >= 50) {
        window.clearInterval(timer)
        setError('Google sign-in could not load. Reopen this window to try again.')
      }
    }, 100)
    return () => {
      active = false
      window.clearInterval(timer)
      container?.replaceChildren()
    }
  }, [clientId, isGoogleAvailable, isOpen])

  if (!isOpen) return null

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md" onClick={onClose}>
      <motion.div initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', damping: 26, stiffness: 350 }}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] p-7 shadow-[0_28px_80px_rgba(0,0,0,0.75)] sm:p-9"
        onClick={(event) => event.stopPropagation()}>
        <div className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#C8AE7D]/80 to-transparent" />
        <button type="button" onClick={onClose} aria-label="Close sign-in"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shop-surface)] text-[var(--shop-muted)] transition-colors hover:text-[var(--shop-text)]">
          <X size={16} />
        </button>

        {successMessage ? (
          <div className="py-10 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
              <CheckCircle2 size={32} className="text-emerald-400" />
            </motion.div>
            <h3 className="mb-2 text-xl font-semibold text-[var(--shop-text)]">Welcome back</h3>
            <p className="text-sm text-[var(--shop-muted)]">{successMessage}</p>
          </div>
        ) : (
          <>
            <div className="mb-8 pr-8">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#805d23]">GarageKings account</p>
              <h3 className="font-grotesk text-3xl font-semibold leading-tight tracking-[-0.04em] text-[var(--shop-text)]">Continue with Google</h3>
              <p className="mt-3 text-sm font-medium leading-relaxed text-[var(--shop-muted)]">
                One secure sign-in for your profile, contact information and delivery details. No password to remember.
              </p>
            </div>

            {error && <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3.5 text-xs text-red-800">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-red-400" /><span>{error}</span>
            </div>}

            {isGoogleAvailable && <div className="grid justify-items-center gap-2">
              <div ref={googleButton} className="w-full" hidden={loading} />
              {loading && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" /> Signing in…</p>}
            </div>}

            {!isGoogleAvailable && (isWifiPreview
              ? <p className="mt-4 text-center text-sm text-[var(--shop-muted)]"><a href="/preview-sign-in" className="shop-secondary">Choose Customer or Admin for this preview</a></p>
              : <p className="mt-4 text-center text-sm text-[var(--shop-muted)]">Google sign-in is unavailable in this environment.</p>)}
            <p className="mt-5 text-center text-[11px] leading-relaxed text-[var(--shop-muted)]">
              GarageKings only receives your name, email address and Google profile identity.
            </p>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
