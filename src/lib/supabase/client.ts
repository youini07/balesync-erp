import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * BaleSync ERP — Supabase 싱글톤 클라이언트 & 환경변수 판별기
 *
 * [설계 의도]
 * - 실제 배포 환경에서는 Supabase PostgreSQL + Realtime을 사용하고,
 *   로컬 시연 및 오프라인/무설정 환경에서는 에러 없이 즉시 Dual-Mode(LocalStorage + BroadcastChannel)로
 *   자동 전환할 수 있도록 환경변수 유효성을 엄격히 검증합니다.
 */

let cachedSupabaseClient: SupabaseClient | null = null;

/**
 * 플레이스홀더 문자열이나 빈 값을 걸러내어 실제 연결 가능한 Supabase 설정인지 확인합니다.
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

  if (!url || !anonKey) {
    return false;
  }

  const isValidProtocol = url.startsWith('https://') || url.startsWith('http://');
  const isPlaceholder =
    url.includes('your-project') ||
    url.includes('example.supabase.co') ||
    anonKey === 'your-anon-key' ||
    anonKey.length < 20;

  return isValidProtocol && !isPlaceholder;
}

/**
 * 브라우저/클라이언트 전역에서 단일 인스턴스만 재사용하여
 * WebSocket(Realtime) 중복 연결과 메모리 누수를 방지합니다.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (cachedSupabaseClient) {
    return cachedSupabaseClient;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

  cachedSupabaseClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
    realtime: {
      params: {
        // 현장 다수 태블릿의 연속 +1 탭 입력이 지연 없이 전파되도록 초당 이벤트 한도를 넉넉히 확보
        eventsPerSecond: 20,
      },
    },
  });

  return cachedSupabaseClient;
}
