// Lucian UX/UI Prompt #389 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#389
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import './lucian-389.css';

export interface PhotoAccordionPanel {
  id: string;
  step: string;
  title: string;
  description: string;
  badge: string;
  imageSrc: string;
  videoSrc?: string;
  videoWebmSrc?: string;
  fallbackGradient: string;
  imageAlt: string;
  targetHref?: string;
}

export interface LucianPhotoAccordionProps {
  panels: PhotoAccordionPanel[];
  ariaLabel?: string;
  onSelectPanelCta?: (panel: PhotoAccordionPanel) => void;
}

/**
 * Lucian #389 옆으로 펼쳐지는 사진/영상 패널 — 온누리LD무역 4단계 5:7 실제 현장 영상 쇼케이스
 * - 마우스 오버·터치·방향키(←/→)로 펼쳐진 1개 패널의 무음 루프 영상만 자동재생하고,
 *   접힌 패널 및 화면 밖(IntersectionObserver)에서는 즉시 일시정지해 트래픽·배터리를 절약합니다.
 * - prefers-reduced-motion 환경에서는 자동재생을 멈추고 재생 버튼 클릭 시에만 재생합니다.
 */
export function LucianPhotoAccordion({
  panels,
  ariaLabel = '공장 선별 및 수출 공정 영상',
  onSelectPanelCta,
}: LucianPhotoAccordionProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const [activeIdx, setActiveIdx] = useState(0);
  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [readyVideos, setReadyVideos] = useState<Record<string, boolean>>({});
  const [brokenVideos, setBrokenVideos] = useState<Record<string, boolean>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // 동작 줄이기 설정 감지
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mql.matches);
      if (mql.matches) setUserPaused(true);
    };
    apply();
    mql.addEventListener('change', apply);
    return () => mql.removeEventListener('change', apply);
  }, []);

  // 섹션이 뷰포트 밖으로 나가면 모든 영상을 자동 일시정지
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 활성 패널 1개만 재생, 나머지 패널은 즉시 일시정지
  useEffect(() => {
    panels.forEach((panel, idx) => {
      const v = videoRefs.current[panel.id];
      if (!v) return;
      const shouldPlay =
        idx === activeIdx &&
        inView &&
        !userPaused &&
        !brokenVideos[panel.id];

      if (shouldPlay) {
        const p = v.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            // 브라우저 자동재생 정책 차단 시 포스터 이미지가 안전하게 유지됨
          });
        }
      } else if (!v.paused) {
        v.pause();
      }
    });
  }, [activeIdx, brokenVideos, inView, panels, userPaused]);

  const activatePanel = (idx: number) => {
    setActiveIdx(idx);
    // 동작 줄이기 모드가 아닌 경우 새 패널로 이동하면 자연스럽게 재생 재개
    if (!reducedMotion) {
      setUserPaused(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target === panelRefs.current[idx]) {
        e.preventDefault();
        activatePanel(idx);
      }
      return;
    }
    const isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const isPrev = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!isNext && !isPrev) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(panels.length - 1, idx + (isNext ? 1 : -1)));
    activatePanel(next);
    panelRefs.current[next]?.focus();
  };

  return (
    <div ref={rootRef} className="ux u389" role="group" aria-label={ariaLabel}>
      {panels.map((panel, idx) => {
        const isOpen = idx === activeIdx;
        const hasVideo =
          Boolean(panel.videoSrc || panel.videoWebmSrc) &&
          !brokenVideos[panel.id];
        const isVideoReady = Boolean(readyVideos[panel.id]);
        const isPlaying = isOpen && hasVideo && inView && !userPaused;
        const imgFailed = Boolean(brokenImages[panel.id]);

        return (
          <div
            key={panel.id}
            ref={(el) => {
              panelRefs.current[idx] = el;
            }}
            role="button"
            tabIndex={0}
            className={`u389-p ${isOpen ? 'on' : ''} ${hasVideo ? 'has-vid' : 'no-vid'}`}
            style={{ '--bg': panel.fallbackGradient } as React.CSSProperties}
            aria-expanded={isOpen}
            aria-label={`${panel.step} ${panel.title}`}
            onPointerEnter={(e) => {
              // 터치 기기의 hover 에뮬레이션 중복 방지
              if (e.pointerType === 'mouse' && idx !== activeIdx) {
                activatePanel(idx);
              }
            }}
            onFocus={(e) => {
              if (e.target === panelRefs.current[idx] && idx !== activeIdx) {
                activatePanel(idx);
              }
            }}
            onClick={() => {
              if (!isOpen) {
                activatePanel(idx);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {/* 기본 포스터 / 폴백 이미지 (접힘 상태 및 영상 버퍼링 중 즉시 표시) */}
            {!imgFailed && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={panel.imageSrc}
                alt={panel.imageAlt}
                className="u389-img"
                loading={idx === 0 ? 'eager' : 'lazy'}
                onError={() =>
                  setBrokenImages((prev) => ({ ...prev, [panel.id]: true }))
                }
              />
            )}

            {/* 실제 현장 짧은 루프 영상 (활성 패널만 재생, 준비되면 부드럽게 페이드인) */}
            {hasVideo && (
              <video
                ref={(el) => {
                  videoRefs.current[panel.id] = el;
                }}
                className={`u389-vid ${isVideoReady ? 'is-ready' : ''}`}
                muted
                loop
                playsInline
                preload={isOpen ? 'auto' : 'metadata'}
                poster={panel.imageSrc}
                aria-hidden="true"
                onCanPlay={() =>
                  setReadyVideos((prev) =>
                    prev[panel.id] ? prev : { ...prev, [panel.id]: true }
                  )
                }
                onPlaying={() =>
                  setReadyVideos((prev) =>
                    prev[panel.id] ? prev : { ...prev, [panel.id]: true }
                  )
                }
                onError={() =>
                  setBrokenVideos((prev) => ({ ...prev, [panel.id]: true }))
                }
              >
                {panel.videoWebmSrc && (
                  <source src={panel.videoWebmSrc} type="video/webm" />
                )}
                {panel.videoSrc && (
                  <source src={panel.videoSrc} type="video/mp4" />
                )}
              </video>
            )}

            {/* 좌측 상단 단계 번호 (+ 영상 재생 상태 점) */}
            <span className="u389-step">
              <span>{panel.step}</span>
              {hasVideo && isOpen && (
                <span
                  className={`u389-dot ${isPlaying ? '' : 'paused'}`}
                  aria-hidden="true"
                />
              )}
            </span>

            {/* 우측 상단 미니 재생/일시정지 버튼 */}
            {hasVideo && (
              <button
                type="button"
                className="u389-playbtn"
                tabIndex={isOpen ? 0 : -1}
                aria-label={
                  isPlaying ? `${panel.title} 영상 일시정지` : `${panel.title} 영상 재생`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setUserPaused((prev) => !prev);
                }}
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3 h-3" />
                    <span>PAUSE</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" />
                    <span>PLAY</span>
                  </>
                )}
              </button>
            )}

            {/* 회전 타이틀 */}
            <span className="u389-lb">{panel.title}</span>

            {/* 하단 설명 + 이동 배지 버튼 */}
            <span className="u389-ds">
              <span>{panel.description}</span>
              <button
                type="button"
                className="u389-cta"
                tabIndex={isOpen ? 0 : -1}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPanelCta?.(panel);
                }}
              >
                {panel.badge} →
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
