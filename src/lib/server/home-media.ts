import fs from 'node:fs';
import path from 'node:path';

/**
 * 홈페이지 4단계 공정 패널(#389)의 영상·포스터 파일 자동 탐지 유틸리티 (서버 전용)
 *
 * [왜 서버에서 fs.existsSync로 사전 검사하는가?]
 * 브라우저가 존재하지 않는 .mp4/.webm URL을 요청해 404 콘솔 오류와 불필요한
 * 트래픽을 발생시키지 않도록, 실제 존재하는 파일 경로만 클라이언트로 내려줍니다.
 */
export type HomePanelId = 'sourcing' | 'grading' | 'baling' | 'loading';

export interface HomePanelMediaAsset {
  videoMp4?: string;
  videoWebm?: string;
  posterSrc: string;
}

export type HomePanelMediaMap = Record<HomePanelId, HomePanelMediaAsset>;

const PANEL_CANDIDATES: Record<
  HomePanelId,
  { slugs: readonly string[]; fallbackPoster: string }
> = {
  sourcing: {
    slugs: ['01-sourcing', '01', '1'],
    fallbackPoster: '/images/home/hero-warehouse.jpg',
  },
  grading: {
    slugs: ['02-grading', '02', '2'],
    fallbackPoster: '/images/home/sorting-line.jpg',
  },
  baling: {
    slugs: ['03-baling', '03', '3'],
    fallbackPoster: '/images/home/bales-stack.jpg',
  },
  loading: {
    slugs: ['04-loading', '05-loading', '04', '05', '5'],
    fallbackPoster: '/images/home/container-loading.jpg',
  },
};

const MEDIA_CACHE_VERSION = 'v=2';

function findFirstPublicFile(
  dirAbs: string,
  urlPrefix: string,
  slugs: readonly string[],
  ext: string
): string | undefined {
  for (const slug of slugs) {
    const filename = `${slug}.${ext}`;
    if (fs.existsSync(path.join(dirAbs, filename))) {
      return `${urlPrefix}/${filename}?${MEDIA_CACHE_VERSION}`;
    }
  }
  return undefined;
}

export function detectHomePanelMedia(): HomePanelMediaMap {
  const dirAbs = path.join(process.cwd(), 'public', 'videos', 'home');
  const urlPrefix = '/videos/home';

  const result = {} as HomePanelMediaMap;
  (Object.keys(PANEL_CANDIDATES) as HomePanelId[]).forEach((id) => {
    const cfg = PANEL_CANDIDATES[id];
    const hasDir = fs.existsSync(dirAbs);
    const videoMp4 = hasDir
      ? findFirstPublicFile(dirAbs, urlPrefix, cfg.slugs, 'mp4')
      : undefined;
    const videoWebm = hasDir
      ? findFirstPublicFile(dirAbs, urlPrefix, cfg.slugs, 'webm')
      : undefined;
    const matchedPoster = hasDir
      ? (findFirstPublicFile(dirAbs, urlPrefix, cfg.slugs, 'jpg') ??
        findFirstPublicFile(dirAbs, urlPrefix, cfg.slugs, 'webp'))
      : undefined;

    result[id] = {
      ...(videoMp4 ? { videoMp4 } : {}),
      ...(videoWebm ? { videoWebm } : {}),
      posterSrc: matchedPoster ?? cfg.fallbackPoster,
    };
  });

  return result;
}
