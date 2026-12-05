// 온누리LD무역 (Onnuri LD Trading) 경량 PWA Service Worker
// [왜 네트워크 패스스루 방식인가?]
// 실시간 재고 수불 원장(/api/state)과 연차·일정 데이터가 구버전 캐시로 오염되지 않도록
// 오프라인 캐시는 강제하지 않고, Android/iOS 홈 화면 앱 설치(standalone PWA) 요건만 안전하게 충족합니다.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // SSE 스트림이나 API 변경 요청은 브라우저 기본 네트워크에 그대로 위임
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/events') || url.pathname.startsWith('/api/scale/events')) {
    return;
  }
  event.respondWith(fetch(event.request));
});
