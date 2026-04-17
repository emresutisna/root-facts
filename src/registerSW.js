import { registerSW } from 'virtual:pwa-register';

registerSW({
  onOfflineReady() {
    console.log('Aplikasi siap digunakan secara offline.');
  },
  onNeedRefresh() {
    console.log('Versi baru tersedia, silakan muat ulang halaman.');
  }
});
