import { useEffect, useId, useRef, useState } from 'react'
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
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    if (!isOpen) return
    const element = dialog.current
    if (element && !element.open) element.showModal()
    setError('')
    setLoading(false)
    setSuccessMessage('')
    return () => { if (element?.open) element.close() }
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
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose() }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-[var(--shop-border)] bg-[var(--shop-surface)] text-[var(--shop-text)] shadow-xl backdrop:bg-black/80">
      <div className="relative p-5 sm:p-9">
        <div className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#C8AE7D]/80 to-transparent" />
        <button type="button" autoFocus onClick={onClose} aria-label="Close sign-in"
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-[var(--shop-surface)] text-[var(--shop-muted)] transition-colors hover:text-[var(--shop-text)]">
          <X size={16} />
        </button>

        {successMessage ? (
          <div className="py-10 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
              <CheckCircle2 size={32} className="text-emerald-400" />
            </motion.div>
            <h2 id={titleId} className="mb-2 text-xl font-semibold text-[var(--shop-text)]">Welcome back</h2>
            <p className="text-sm text-[var(--shop-muted)]">{successMessage}</p>
          </div>
        ) : (
          <>
            <div className="mb-8 pr-8">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#805d23]">GarageKings account</p>
              <h2 id={titleId} className="font-grotesk text-3xl font-semibold leading-tight tracking-[-0.04em] text-[var(--shop-text)]">Continue with Google</h2>
              <p className="mt-3 text-sm font-medium leading-relaxed text-[var(--shop-muted)]">
                One secure sign-in for your profile, contact information and delivery details. No password to remember.
              </p>
            </div>

            {error && <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3.5 text-xs text-red-800">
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
      </div>
    </dialog>
  )
}
