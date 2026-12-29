import { CameraOff } from 'lucide-react';

export default function ProductPhotoPlaceholder({ compact = false }) {
  if (compact) return <span className="grid h-full w-full place-items-center rounded-lg bg-[var(--shop-surface)] text-[var(--shop-muted)]" role="img" aria-label="Product photo unavailable"><CameraOff size={22} aria-hidden="true" /></span>;
  return (
    <span className="product-photo-placeholder">
      <span className="product-photo-placeholder__bay" aria-hidden="true">
        <CameraOff size={26} strokeWidth={1.5} />
      </span>
      <strong>Oops, this photo took a detour.</strong>
      <span>Product photo unavailable</span>
    </span>
  );
}
