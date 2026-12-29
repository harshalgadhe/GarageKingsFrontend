import { useState } from 'react';
import ProductPhotoPlaceholder from '../common/ProductPhotoPlaceholder';
import { resolveMediaUrl } from '../../lib/db';

export default function ModelThumbnail({ item, shelf = false }) {
  const [failed, setFailed] = useState(null);
  const source = item?.image ?? item?.imageUrl ?? item?.image_url;
  const image = resolveMediaUrl(typeof source === 'string' ? source : source?.thumbnailUrl || source?.url || source?.fullUrl);
  return <span className={shelf ? 'garage-shelf__photo' : 'order-model-thumbnail grid size-14 shrink-0 place-items-center overflow-hidden'}>
    {image && failed !== image ? <img src={image} alt="" width={56} height={56} loading="lazy" decoding="async"
      onError={() => setFailed(image)} className="h-full w-full object-contain" />
      : <ProductPhotoPlaceholder compact />}
  </span>;
}
