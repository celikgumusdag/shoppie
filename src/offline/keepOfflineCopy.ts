/** Stores the app on this device, so that it also opens without a connection. */
export function keepOfflineCopy(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  // Pages such as /tr/ are one level deeper; the manifest is always next to sw.js.
  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) return;
  navigator.serviceWorker.register(new URL('sw.js', manifest.href)).catch((error) => {
    // Shoppie works without it, as long as there is a connection.
    console.warn(error);
  });
}
