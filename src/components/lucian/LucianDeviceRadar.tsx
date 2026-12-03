// Lucian UX/UI Prompt #186 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#186
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './LucianDeviceRadar.css';

export interface LucianRadarDeviceNode {
  id: string;
  /** 기기 전체 별칭 (예: '1번 압축기 메인 태블릿 (Press #1 Main Tablet)') */
  name: string;
  /** 레이더 노드 하단에 노출할 짧은 이름 */
  shortLabel?: string;
  /** 담당 파트 한영 라벨 */
  categoryLabel: string;
  /** 6자리 PIN */
  pin: string;
  /** 현재 연결 상태: Online / Pending PIN(WAITING) / Offline·Revoked(REVOKED) */
  status: 'ONLINE' | 'WAITING' | 'REVOKED';
}

export interface LucianDeviceRadarProps {
  /** 현장 등록 기기 배열 */
  devices: LucianRadarDeviceNode[];
  /** 현재 선택/스포트라이트 중인 기기 ID */
  selectedDeviceId?: string | null;
  /** 레이더 상의 기기 노드 클릭 시 선택·스크롤 포커스 콜백 */
  onSelectDevice?: (deviceId: string) => void;
  /** 추가 클래스 */
  className?: string;
}

const CENTER = 118;
const MAX_RADIUS = 86;
const SPIN_MS = 1600;

// 최대 8대의 현장 기기가 서로 겹치지 않도록 균형 배치된 극좌표 슬롯 (각도 deg, 반지름 비율)
const POLAR_SLOTS: ReadonlyArray<readonly [number, number]> = [
  [310, 0.6],
  [50, 0.58],
  [140, 0.62],
  [222, 0.56],
  [12, 0.72],
  [96, 0.68],
  [182, 0.68],
  [266, 0.68],
];

function extractShortName(raw: string): string {
  const withoutParen = raw.split('(')[0]?.trim() || raw.trim();
  return withoutParen.length > 10 ? `${withoutParen.slice(0, 9)}…` : withoutParen;
}

/**
 * 기기 페어링 레이더 위젯 (#186 포팅)
 * - 현장 태블릿·스마트폰(Online / Pending PIN / Revoked)을 1.6초 주기 레이더 스윕 파동과 발광 노드로 시각화합니다.
 * - 기기 노드를 클릭하면 onSelectDevice를 호출하여 우측 QR/PIN 스포트라이트 및 하단 기기 카드를 즉시 선택·스크롤 포커스합니다.
 */
export function LucianDeviceRadar({
  devices,
  selectedDeviceId,
  onSelectDevice,
  className = '',
}: LucianDeviceRadarProps) {
  const sweepRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const [scanning, setScanning] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [pingGeneration, setPingGeneration] = useState(0);

  // ONLINE -> WAITING -> REVOKED 순으로 정렬하여 최대 8개 노드를 레이더 위에 투영
  const radarNodes = useMemo(() => {
    const statusWeight: Record<LucianRadarDeviceNode['status'], number> = {
      ONLINE: 0,
      WAITING: 1,
      REVOKED: 2,
    };
    const sorted = [...devices].sort(
      (a, b) => statusWeight[a.status] - statusWeight[b.status]
    );

    return sorted.slice(0, POLAR_SLOTS.length).map((dev, idx) => {
      const [angleDeg, baseRatio] = POLAR_SLOTS[idx % POLAR_SLOTS.length];
      // 연결 해제(REVOKED) 기기는 레이더 외곽 궤도에 두어 활성 기기와 시각적 거리를 분리
      const distRatio = dev.status === 'REVOKED' ? Math.min(0.76, baseRatio + 0.1) : baseRatio;
      const rad = (angleDeg * Math.PI) / 180;
      const x = CENTER + Math.sin(rad) * distRatio * MAX_RADIUS;
      const y = CENTER - Math.cos(rad) * distRatio * MAX_RADIUS;
      const isPhone = /폰|Phone|스마트폰/i.test(dev.name);

      return {
        ...dev,
        angleDeg,
        x,
        y,
        isPhone,
        badgeLabel: dev.shortLabel ?? extractShortName(dev.name),
      };
    });
  }, [devices]);

  const nodesRef = useRef(radarNodes);
  nodesRef.current = radarNodes;

  const startRadarSweep = useCallback((isInitial = false) => {
    window.cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;

    const currentNodes = nodesRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || currentNodes.length === 0) {
      const allMap: Record<string, boolean> = {};
      for (const n of currentNodes) {
        allMap[n.id] = true;
      }
      setRevealedIds(allMap);
      setScanning(false);
      return;
    }

    setScanning(true);
    setPingGeneration((g) => g + 1);

    // 재탐색 시 WAITING/REVOKED 노드는 스윕 광선이 지나가는 순간 다시 반짝이며 나타나도록 초기화 (#186 원본 동작 보존)
    setRevealedIds(() => {
      const base: Record<string, boolean> = {};
      if (!isInitial) {
        for (const n of currentNodes) {
          if (n.status === 'ONLINE') base[n.id] = true;
        }
      }
      return base;
    });

    const t0 = performance.now();
    const totalDegrees = isInitial ? 420 : 720;

    const frame = (now: number) => {
      const turnDeg = ((now - t0) / SPIN_MS) * 360;
      if (sweepRef.current) {
        sweepRef.current.style.transform = `rotate(${(turnDeg % 360).toFixed(1)}deg)`;
      }

      setRevealedIds((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const node of nodesRef.current) {
          if (!next[node.id] && turnDeg >= node.angleDeg * 0.85) {
            next[node.id] = true;
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      if (turnDeg < totalDegrees) {
        rafRef.current = window.requestAnimationFrame(frame);
        return;
      }

      const full: Record<string, boolean> = {};
      for (const node of nodesRef.current) {
        full[node.id] = true;
      }
      setRevealedIds(full);
      setScanning(false);
      rafRef.current = 0;
    };

    rafRef.current = window.requestAnimationFrame(frame);
  }, []);

  // 마운트 시 1회 레이더 스윕 실행 및 언마운트 시 rAF 완벽 정리 (StrictMode 안전)
  useEffect(() => {
    startRadarSweep(true);
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [startRadarSweep]);

  // 새 현장 기기가 추가되면 즉시 레이더에 노출
  useEffect(() => {
    if (!scanning) {
      setRevealedIds((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const node of radarNodes) {
          if (!next[node.id]) {
            next[node.id] = true;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [radarNodes, scanning]);

  const onlineCount = radarNodes.filter((n) => n.status === 'ONLINE').length;
  const waitingCount = radarNodes.filter((n) => n.status === 'WAITING').length;
  const revokedCount = radarNodes.filter((n) => n.status === 'REVOKED').length;
  const selectedNode = radarNodes.find((n) => n.id === selectedDeviceId) ?? null;

  return (
    <div className={`ux u186 ${scanning ? 'is-scan' : ''} ${className}`.trim()}>
      <div className="u186-hd">
        <h3 className="u186-title">현장 기기 페어링 레이더 (Field Device Radar)</h3>
        <div className="u186-legend" aria-hidden="true">
          <span>
            <i style={{ backgroundColor: '#34D399' }} />
            Online ({onlineCount})
          </span>
          <span>
            <i style={{ backgroundColor: '#FBBF24' }} />
            Pending ({waitingCount})
          </span>
          {revokedCount > 0 && (
            <span>
              <i style={{ backgroundColor: '#FB7185' }} />
              Revoked ({revokedCount})
            </span>
          )}
        </div>
      </div>

      <div
        className="u186-rd"
        role="group"
        aria-label="현장 무선 기기 레이더 맵 (Wireless Field Device Radar)"
      >
        <div ref={sweepRef} className="u186-sw" aria-hidden="true" />
        <i className="u186-wv" aria-hidden="true" />
        <i className="u186-wv wv-2" aria-hidden="true" />

        {/* 중앙 허브 ↔ 기기 노드 신호 연결선 */}
        <svg className="u186-ln" viewBox="0 0 236 236" aria-hidden="true">
          {radarNodes.map((node) => {
            const isSeen = Boolean(revealedIds[node.id]);
            if (!isSeen) return null;
            const lineClass =
              node.status === 'WAITING'
                ? 'waiting'
                : node.status === 'REVOKED'
                  ? 'revoked'
                  : '';
            return (
              <line
                key={node.id}
                x1={CENTER}
                y1={CENTER}
                x2={node.x.toFixed(1)}
                y2={node.y.toFixed(1)}
                className={lineClass}
                style={
                  node.status === 'REVOKED'
                    ? undefined
                    : { opacity: selectedDeviceId === node.id ? 1 : 0.72 }
                }
              />
            );
          })}
        </svg>

        {/* 중앙 BaleSync 관제 서버 허브 아이콘 */}
        <div
          className="u186-me"
          role="img"
          aria-label="BaleSync 중앙 관제 허브 (Central ERP Hub)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="12" rx="2.5" />
            <path d="M8 20h8M12 16v4" />
          </svg>
        </div>

        {/* 기기별 발광 노드 버튼 */}
        {radarNodes.map((node) => {
          const isSeen = Boolean(revealedIds[node.id]);
          const isSelected = selectedDeviceId === node.id;
          const statusClass =
            node.status === 'ONLINE'
              ? 'on'
              : node.status === 'WAITING'
                ? 'waiting'
                : 'revoked';
          const statusReadable =
            node.status === 'ONLINE'
              ? '연결됨 Online'
              : node.status === 'WAITING'
                ? '대기중 Pending PIN'
                : '해제됨 Revoked';

          return (
            <button
              key={`${node.id}-${pingGeneration}`}
              type="button"
              className={`u186-dv ${statusClass} ${isSeen ? 'seen' : ''} ${
                isSelected ? 'is-selected' : ''
              }`.trim()}
              style={{
                left: `${node.x.toFixed(1)}px`,
                top: `${node.y.toFixed(1)}px`,
              }}
              aria-pressed={isSelected}
              aria-label={`${node.name} (${statusReadable} · PIN ${node.pin}) 선택`}
              title={`${node.name} · ${node.categoryLabel} (${statusReadable} · PIN: ${node.pin})`}
              onClick={() => onSelectDevice?.(node.id)}
            >
              {node.isPhone ? (
                <svg viewBox="0 0 22 22" aria-hidden="true">
                  <rect x="6" y="2.5" width="10" height="17" rx="2.5" />
                  <path d="M10 16.5h2" />
                </svg>
              ) : (
                <svg viewBox="0 0 22 22" aria-hidden="true">
                  <rect x="3.5" y="3" width="15" height="16" rx="2.5" />
                  <path d="M9.5 16h3" />
                </svg>
              )}
              <span>{node.badgeLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="u186-ft">
        <p aria-live="polite">
          {scanning
            ? '현장 무선 기기 신호 스캔 중… (Scanning Field Devices…)'
            : selectedNode
              ? `선택됨: ${selectedNode.badgeLabel} · PIN ${selectedNode.pin}`
              : `총 ${radarNodes.length}대 감지됨 · 노드를 눌러 기기 선택`}
        </p>

        <button
          type="button"
          className="u186-sc"
          disabled={scanning}
          onClick={() => startRadarSweep(false)}
        >
          <i aria-hidden="true" />
          <span>{scanning ? '스캔 중…' : '레이더 스캔 (Scan)'}</span>
        </button>
      </div>
    </div>
  );
}
