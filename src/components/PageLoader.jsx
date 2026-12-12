export default function PageLoader({ label = 'Loading page…', className = '' }) {
  return (
    <div className={`shop-loading min-h-44 px-4 text-center ${className}`} role="status">
      <span className="shop-loading__spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
