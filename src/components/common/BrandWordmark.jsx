export default function BrandWordmark({ light = false }) {
  return (
    <span className={light ? 'brand-wordmark brand-wordmark--light' : 'brand-wordmark'}>
      <img src="/brand-wordmark.webp" alt="" width="400" height="216" />
    </span>
  );
}
