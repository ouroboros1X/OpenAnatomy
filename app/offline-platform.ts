interface InstallPrompt extends Event {
 prompt(): Promise<{outcome: 'accepted' | 'dismissed'}>;
}
let installPrompt: InstallPrompt | undefined;
let registration: ServiceWorkerRegistration | undefined;
let registrationFailure = '';
const isDesktop = () => document.querySelector('meta[name="human-atlas-desktop"]')?.getAttribute('content')==='linux' || location.hostname==='appassets.androidplatform.net';
const changed = () => window.dispatchEvent(new Event('atlas-offline-change'));
export function startOfflinePlatform() {
 if (!import.meta.env.PROD || isDesktop() || !isSecureContext || !('serviceWorker' in navigator)) return;
 window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event as InstallPrompt;
  changed();
 });
 window.addEventListener('appinstalled', () => { installPrompt = undefined; changed(); });
 navigator.serviceWorker.addEventListener('controllerchange', changed);
 void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(result=>{
  registration = result;
  result.addEventListener('updatefound',()=>result.installing?.addEventListener('statechange',changed));
  changed();
 }).catch(error=>{registrationFailure = String(error); changed();});
}
export function offlinePlatformStatus() {
 return {
  desktop: isDesktop(),
  controlled: !!navigator.serviceWorker?.controller,
  canInstall: !!installPrompt,
  waiting: !!registration?.waiting,
  failure: registrationFailure,
  standalone: matchMedia('(display-mode: standalone)').matches,
  supported: !!navigator.serviceWorker && !!window.caches && !!navigator.locks && !!window.DecompressionStream
 };
}
export async function installAtlasApp() {
 const prompt = installPrompt;
 if (!prompt) return;
 installPrompt = undefined;
 try { await prompt.prompt(); } finally { changed(); }
}
export async function checkAtlasUpdate() {
 if (!registration) throw Error('Open the production app on HTTPS or localhost to enable updates.');
 await registration.update();
 changed();
}
