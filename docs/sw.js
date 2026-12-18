// Service worker: odbiera powiadomienia push, gdy apka jest zamknięta.
importScripts('firebase-config.js');
importScripts(
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js'
);
firebase.initializeApp(self.FIREBASE_CONFIG);
firebase.messaging(); // powiadomienia z polem "notification" wyświetlają się same

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
