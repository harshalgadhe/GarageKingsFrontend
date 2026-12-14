export default function BrandWordmark({ light = false }) {
  return (
    <span className={light ? 'brand-wordmark brand-wordmark--light' : 'brand-wordmark'}>
      <img src={light ? '/brand-wordmark.png' : '/brand-wordmark.webp'} alt="" width={light ? 420 : 398} height={light ? 240 : 216} />
    </span>
  );
}
