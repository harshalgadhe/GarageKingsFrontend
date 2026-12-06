import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const LoadingContext = createContext(null)

export function LoadingProvider({ children }) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const programmaticRef = useRef(false)

  // Disable body scroll when loading is active
  useEffect(() => {
    if (loading) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [loading])

  const showLoader = (msg = '') => {
    programmaticRef.current = true
    setMessage(msg)
    setLoading(true)
  }

  const hideLoader = () => {
    programmaticRef.current = false
    setLoading(false)
    setMessage('')
  }

  return (
    <LoadingContext.Provider value={{ loading, showLoader, hideLoader }}>
      {children}
      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.1 }}
            className="shop-loading fixed inset-0 z-[9999]"
            role="status"
          >
            <span className="shop-loading__spinner" aria-hidden="true" />
            <span>{message || 'Loading…'}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </LoadingContext.Provider>
  )
}

export function useLoading() {
  const context = useContext(LoadingContext)
  if (!context) {
    throw new Error('useLoading must be used within a LoadingProvider')
  }
  return context
}
export default LoadingProvider;
