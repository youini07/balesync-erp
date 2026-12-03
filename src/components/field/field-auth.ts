/**
 * 현장 작업자 태블릿/스마트폰 키오스크(/field) 기기 인증 토큰 영속화 유틸리티
 *
 * [설계 의도]
 * - 현장 기기는 매번 이메일/비밀번호로 로그인할 수 없으므로, 최초 1회 6자리 PIN 또는 QR URL로 페어링한 뒤
 *   발급된 `device_token`을 로컬스토리지에 영구 보관하여 앱(PWA) 재실행 시 즉시 작업 화면(/field/work)으로 진입시킵니다.
 * - 사파리 프라이빗 브라우징이나 SSR 환경에서도 런타임 예외가 발생하지 않도록 안전하게 감싸서 처리합니다.
 */

export const FIELD_DEVICE_TOKEN_KEY = 'balesync-field-device-token';

export function readStoredDeviceToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(FIELD_DEVICE_TOKEN_KEY);
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

export function writeStoredDeviceToken(token: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  const trimmed = token.trim();
  if (!trimmed) {
    return;
  }

  try {
    window.localStorage.setItem(FIELD_DEVICE_TOKEN_KEY, trimmed);
  } catch {
    // 스토리지 용량 제한 등 예외 상황에서도 화면 전환이 중단되지 않도록 방어
  }
}

export function clearStoredDeviceToken(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(FIELD_DEVICE_TOKEN_KEY);
  } catch {
    // 무시
  }
}
