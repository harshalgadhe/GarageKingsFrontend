export function LoadingWheel() {
  return <span className="shop-loading__wheel" aria-hidden="true">
    <span className="shop-loading__rim" />
  </span>
}

export default function PageLoader({ label = 'Loading page…', className = '' }) {
  return (
    <div className={`shop-loading shop-loading--page min-h-44 px-4 text-center ${className}`} role="status">
      <LoadingWheel />
      <span>{label}</span>
    </div>
  )
}
