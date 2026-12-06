export const trackingPages = {
  delhivery: 'https://www.delhivery.com/tracking',
  dtdc: 'https://www.dtdc.com/shipment/',
};

export function courierTrackingPage(courier) {
  return Object.hasOwn(trackingPages, courier?.trim().toLowerCase()) ? trackingPages[courier.trim().toLowerCase()] : '';
}
