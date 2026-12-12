import { CameraOff } from 'lucide-react';

export default function ProductPhotoPlaceholder() {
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
