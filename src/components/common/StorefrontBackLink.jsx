import { Link, useNavigate } from 'react-router-dom'

export default function StorefrontBackLink({ to = '/marketplace', onClick, children, ...props }) {
  const navigate = useNavigate()
  return <Link to={to} {...props} onClick={event => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    // BrowserRouter starts a directly opened page at index zero. Only go back
    // when this tab has a preceding in-app entry; shared links retain a fallback.
    if (Number.isInteger(window.history.state?.idx) && window.history.state.idx > 0) {
      event.preventDefault()
      navigate(-1)
    }
  }}>{children}</Link>
}

export function browsingReturnPath() {
  try {
    const url = new URL(sessionStorage.getItem('gk-last-browsing-path') || '/marketplace', window.location.origin)
    if (url.origin === window.location.origin && /^\/(?:$|marketplace$|search$|brands(?:\/|$)|product\/|collections$)/.test(url.pathname)) return url.pathname + url.search + url.hash
  } catch {}
  return '/marketplace'
}
