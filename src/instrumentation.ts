/**
 * Next.js 15 공식 서버 부트스트랩 훅 (src/instrumentation.ts)
 *
 * [의도]
 * Next.js Webpack Edge 컴파일러가 `if (process.env.NEXT_RUNTIME === 'nodejs')` 블록을
 * 정적으로 제거(dead-code elimination)할 수 있도록 반드시 긍정 비교 블록 안에 동적 import를 배치합니다.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.NEXT_PHASE === 'phase-production-build') return;
    const { startDailyBackupScheduler } = await import('@/lib/server/backup-service');
    startDailyBackupScheduler();
  }
}
