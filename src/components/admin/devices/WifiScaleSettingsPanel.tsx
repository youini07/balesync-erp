'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Scale,
  Wifi,
} from 'lucide-react';
import { LucianSpringSwitch } from '@/components/lucian';
import type { WifiScaleTelemetry } from '@/types/balesync';

/**
 * 선택형 Wi-Fi 전자저울 연동 패널 (CAS CI-200A × USR-W610)
 * - 기본값 OFF(비활성): 저울을 연동하지 않는 공장에서는 1줄 접힘 상태로 유지되어 기존 운영에 전혀 개입하지 않습니다.
 * - ON(활성) 시: USR-W610 TCP 서버(IP:8899) 연결 설정, 다라이 공무게(Tare) 차감,
 *   컨버터 도착 전 즉시 시연 가능한 가상 계근 시뮬레이터를 제공합니다.
 */
export function WifiScaleSettingsPanel() {
  const [telemetry, setTelemetry] = useState<WifiScaleTelemetry | null>(null);
  const [hostDraft, setHostDraft] = useState('');
  const [portDraft, setPortDraft] = useState('8899');
  const [tareDraft, setTareDraft] = useState('0');
  const [minKgDraft, setMinKgDraft] = useState('30');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // 초기 설정 로드 + 실시간 SSE 구독
  useEffect(() => {
    let active = true;

    const applyTelemetry = (t: WifiScaleTelemetry, syncInputs = false) => {
      if (!active) return;
      setTelemetry(t);
      if (syncInputs) {
        setHostDraft(t.config.host);
        setPortDraft(String(t.config.port));
        setTareDraft(String(t.config.tareKg));
        setMinKgDraft(String(t.config.minTriggerKg));
      }
    };

    void (async () => {
      try {
        const res = await fetch('/api/scale/config', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { telemetry?: WifiScaleTelemetry };
          if (data.telemetry) applyTelemetry(data.telemetry, true);
        }
      } catch {
        // 오프라인 무시
      }
    })();

    let es: EventSource | null = null;
    if (typeof window !== 'undefined' && 'EventSource' in window) {
      es = new EventSource('/api/scale/events');
      es.addEventListener('scale', (evt) => {
        try {
          const data = JSON.parse((evt as MessageEvent<string>).data) as WifiScaleTelemetry;
          applyTelemetry(data, false);
        } catch {
          // 파싱 오류 무시
        }
      });
    }

    return () => {
      active = false;
      if (es) es.close();
    };
  }, []);

  const updateConfig = async (patch: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch('/api/scale/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = (await res.json()) as { telemetry?: WifiScaleTelemetry };
        if (data.telemetry) setTelemetry(data.telemetry);
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 1800);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    void updateConfig({
      host: hostDraft.trim(),
      port: Number(portDraft) || 8899,
      tareKg: Math.max(0, Number(tareDraft) || 0),
      minTriggerKg: Math.max(1, Number(minKgDraft) || 30),
    });
  };

  const sendSimulatedWeight = async (weightKg: number) => {
    await fetch('/api/scale/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weightKg, stable: true }),
    });
  };

  const enabled = telemetry?.config.enabled ?? false;
  const autoPopup = telemetry?.config.autoPopup ?? true;

  const statusBadge = (() => {
    if (!telemetry || !enabled) {
      return { text: '사용 안 함 (Disabled)', bg: 'var(--ux-surface-2)', color: 'var(--ux-ink-3)' };
    }
    switch (telemetry.connectionStatus) {
      case 'CONNECTED':
        return { text: 'Wi-Fi 저울 연결됨 (Connected)', bg: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' };
      case 'SIMULATED':
        return { text: '대기 / 시뮬레이터 (Ready)', bg: 'var(--ux-accent-soft)', color: 'var(--ux-accent)' };
      case 'CONNECTING':
        return { text: '연결 시도 중 (Connecting)', bg: 'var(--ux-warn-soft)', color: 'var(--ux-warn)' };
      case 'ERROR':
        return { text: '연결 오류 (Retry)', bg: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' };
      default:
        return { text: '꺼짐 (Off)', bg: 'var(--ux-surface-2)', color: 'var(--ux-ink-3)' };
    }
  })();

  const phaseText: Record<string, string> = {
    DISABLED: '비활성',
    IDLE: '빈 저울 대기 (0kg)',
    WEIGHING: '무게 측정 중...',
    READY_TO_CLASSIFY: '안정 확정 · 현장 팝업 대기!',
    LOCKED_WAIT_ZERO: '저장 완료 · 다라이 내림 대기',
  };

  return (
    <section className="lx-card overflow-hidden">
      {/* 상단 1줄 헤더 + 선택형 옵션 ON/OFF 스위치 */}
      <div
        className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        style={enabled ? { borderBottom: '1px solid var(--ux-line)' } : undefined}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Scale className="w-4 h-4 shrink-0" style={{ color: 'var(--ux-accent)' }} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold">
                Wi-Fi 전자저울 자동 계근 연동 (CAS CI-200A)
              </h2>
              <span
                className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                style={{ background: 'var(--ux-surface-2)', color: 'var(--ux-ink-3)' }}
              >
                선택 옵션 (Optional)
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                style={{ background: statusBadge.bg, color: statusBadge.color }}
              >
                {statusBadge.text}
              </span>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-3)' }}>
              USR-W610(RS-232→Wi-Fi) 연결 시 다라이를 저울에 올리면 현장 화면에 품목 선택 창이 자동 표시됩니다. 미사용 시 꺼두세요.
            </p>
          </div>
        </div>

        <LucianSpringSwitch
          checked={enabled}
          onChange={(next) => void updateConfig({ enabled: next })}
          label={enabled ? '옵션 켜짐 (ON)' : '옵션 꺼짐 (OFF)'}
        />
      </div>

      {/* 옵션 ON일 때만 펼쳐지는 설정 및 시뮬레이터 */}
      {enabled && telemetry && (
        <div className="p-4 space-y-4">
          {/* 실시간 저울 전광판 + 자동 팝업 토글 */}
          <div className="lx-sub rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                  실시간 순중량 (Net Weight)
                </div>
                <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                  <span className="text-2xl font-black font-mono">
                    {telemetry.netWeightKg.toFixed(1)} kg
                  </span>
                  <span
                    className="text-[11px] font-semibold"
                    style={{
                      color:
                        telemetry.phase === 'READY_TO_CLASSIFY'
                          ? 'var(--ux-mint)'
                          : 'var(--ux-ink-3)',
                    }}
                  >
                    {phaseText[telemetry.phase] ?? telemetry.phase}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <LucianSpringSwitch
                checked={autoPopup}
                onChange={(next) => void updateConfig({ autoPopup: next })}
                label="현장 자동 팝업 강제"
              />
            </div>
          </div>

          {telemetry.lastError && (
            <div
              className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium"
              style={{ background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{telemetry.lastError}</span>
            </div>
          )}

          {/* USR-W610 TCP 설정 폼 */}
          <form
            onSubmit={handleSaveForm}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
          >
            <div className="space-y-1">
              <label className="font-semibold flex items-center gap-1">
                <Wifi className="w-3 h-3" />
                USR-W610 IP 주소
              </label>
              <input
                type="text"
                value={hostDraft}
                onChange={(e) => setHostDraft(e.target.value)}
                placeholder="예: 172.30.1.201 (비우면 시뮬레이터)"
                className="lx-input w-full h-9 px-2.5 font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">TCP 포트 (Port)</label>
              <input
                type="number"
                min={1}
                max={65535}
                value={portDraft}
                onChange={(e) => setPortDraft(e.target.value)}
                className="lx-input w-full h-9 px-2.5 font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">다라이 공무게 차감 (Tare kg)</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={tareDraft}
                onChange={(e) => setTareDraft(e.target.value)}
                className="lx-input w-full h-9 px-2.5 font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">팝업 최소 무게 (Min kg)</label>
              <input
                type="number"
                min={1}
                step="1"
                value={minKgDraft}
                onChange={(e) => setMinKgDraft(e.target.value)}
                className="lx-input w-full h-9 px-2.5 font-mono text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="lx-btn-primary h-9 px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>적용 완료</span>
                </>
              ) : (
                <span>설정 저장 · 연결</span>
              )}
            </button>
          </form>

          {/* 컨버터 도착 전 즉시 시연용 가상 계근 시뮬레이터 */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              <FlaskConical className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
              <span>가상 계근 테스트 (컨버터 없이 현장 팝업 시연):</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void sendSimulatedWeight(90.4)}
                className="lx-btn-ghost h-8 px-2.5 text-[11px] font-mono cursor-pointer"
              >
                90.4kg 올리기 (90kg류)
              </button>
              <button
                type="button"
                onClick={() => void sendSimulatedWeight(100.2)}
                className="lx-btn-ghost h-8 px-2.5 text-[11px] font-mono cursor-pointer"
              >
                100.2kg 올리기 (100kg류)
              </button>
              <button
                type="button"
                onClick={() => void sendSimulatedWeight(88.5)}
                className="lx-btn-ghost h-8 px-2.5 text-[11px] font-mono cursor-pointer"
              >
                88.5kg 올리기 (쓰레기)
              </button>
              <button
                type="button"
                onClick={() => void sendSimulatedWeight(0)}
                className="lx-btn-ghost h-8 px-2.5 text-[11px] font-mono cursor-pointer"
                style={{ color: 'var(--ux-mint)' }}
              >
                0.0kg 다라이 내리기 (영점복귀)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
