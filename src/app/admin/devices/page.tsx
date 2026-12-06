'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  ShieldOff,
  Smartphone,
  Tablet,
  UserRound,
  Wifi,
  X,
} from 'lucide-react';
import { LucianQrShareCard } from '@/components/lucian';
import { WifiScaleSettingsPanel } from '@/components/admin/devices/WifiScaleSettingsPanel';
import { CATEGORIES, getCategoryLabel } from '@/constants/categories';
import { useBaleSync } from '@/lib/store/balesync-store';
import type { AssignedCategory, PairedDevice } from '@/types/balesync';

interface NetworkOption {
  interfaceName: string;
  address: string;
  url: string;
  isVirtual: boolean;
}

interface NetworkInfoResponse {
  recommendedUrl: string;
  isLocalhostRequest: boolean;
  port: string;
  candidates: NetworkOption[];
}

function formatPin(pin: string): string {
  const clean = pin.replace(/\s+/g, '');
  return clean.length === 6 ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return '미접속';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * 5. 현장 기기 페어링 관리 (/admin/devices)
 * - PC의 실제 Wi-Fi/LAN IPv4를 자동 감지해 Lucian #478 QR 공유 카드에 인코딩합니다.
 */
export default function AdminDevicesPage() {
  const {
    state,
    createDevicePairing,
    updateDeviceWorker,
    regenerateDevicePin,
    revokeDevice,
  } = useBaleSync();

  const [networkInfo, setNetworkInfo] = useState<NetworkInfoResponse | null>(null);
  const [qrBaseUrl, setQrBaseUrl] = useState<string>('');
  const [customHostMode, setCustomHostMode] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deviceNameInput, setDeviceNameInput] = useState('');
  const [workerNameInput, setWorkerNameInput] = useState('');
  const [assignedCatInput, setAssignedCatInput] = useState<AssignedCategory>('ALL');
  const [editingWorkerDeviceId, setEditingWorkerDeviceId] = useState<string | null>(null);
  const [editingWorkerDraft, setEditingWorkerDraft] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fallbackOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    setQrBaseUrl(fallbackOrigin);

    void (async () => {
      try {
        const res = await fetch('/api/network-info', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = (await res.json()) as NetworkInfoResponse;
        setNetworkInfo(data);
        if (data.recommendedUrl) setQrBaseUrl(data.recommendedUrl);
      } catch {
        // 오프라인 폴백
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const selectedDevice = useMemo<PairedDevice | null>(() => {
    if (selectedId) {
      const found = state.devices.find((d) => d.id === selectedId);
      if (found) return found;
    }
    return state.devices.find((d) => d.is_active) ?? state.devices[0] ?? null;
  }, [selectedId, state.devices]);

  const normalizedBaseUrl = useMemo(() => {
    const trimmed = qrBaseUrl.trim().replace(/\/+$/, '');
    if (!trimmed) return 'http://localhost:3000';
    if (!/^https?:\/\//i.test(trimmed)) return `http://${trimmed}`;
    return trimmed;
  }, [qrBaseUrl]);

  const isLocalhostQr = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(
    normalizedBaseUrl
  );
  const isPublicCloudHost =
    !isLocalhostQr &&
    !/^https?:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|100\.)/i.test(
      normalizedBaseUrl
    );

  const buildQrUrl = useCallback(
    (pin: string) => `${normalizedBaseUrl}/field/pair?pin=${encodeURIComponent(pin)}`,
    [normalizedBaseUrl]
  );

  const handleCopyPin = useCallback((pin: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(pin).catch(() => {});
    }
    setCopiedPin(true);
    window.setTimeout(() => setCopiedPin(false), 1800);
  }, []);

  const handleOpenPreview = useCallback((pin: string) => {
    if (typeof window === 'undefined') return;
    const path = `/field/pair?pin=${encodeURIComponent(pin)}`;
    const popup = window.open(path, 'BaleSyncFieldWindow', 'width=440,height=860,noopener=no');
    if (popup) popup.focus();
    else window.open(path, '_blank');
  }, []);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createDevicePairing({
      deviceName: deviceNameInput.trim() || '현장 태블릿 (Field Tablet)',
      workerName: workerNameInput.trim() || undefined,
      assignedCategory: assignedCatInput,
    });
    setSelectedId(created.id);
    setModalOpen(false);
    setDeviceNameInput('');
    setWorkerNameInput('');
  };

  const onlineCount = state.devices.filter((d) => d.is_active && d.is_paired).length;
  const waitingCount = state.devices.filter((d) => d.is_active && !d.is_paired).length;

  return (
    <div className="space-y-4">
      {/* 상단 LAN 접속 주소 바 */}
      <div className="lx-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Wifi className="w-4 h-4 shrink-0" style={{ color: 'var(--ux-mint)' }} />
            <span>QR 접속 주소 (Phone URL)</span>
          </div>

          {!customHostMode && networkInfo && networkInfo.candidates.length > 0 ? (
            <select
              value={qrBaseUrl}
              onChange={(e) => {
                if (e.target.value === '__custom__') setCustomHostMode(true);
                else setQrBaseUrl(e.target.value);
              }}
              aria-label="QR 접속 네트워크 주소 선택"
              className="lx-input h-8 px-2.5 text-xs font-mono"
            >
              {networkInfo.candidates.map((c) => (
                <option key={`${c.interfaceName}-${c.address}`} value={c.url}>
                  {c.url} ({c.interfaceName}
                  {c.isVirtual ? ' · 가상' : ''})
                </option>
              ))}
              <option value="__custom__">직접 주소 입력...</option>
            </select>
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={qrBaseUrl}
                onChange={(e) => setQrBaseUrl(e.target.value)}
                placeholder="http://172.30.1.82:3000"
                className="lx-input h-8 w-56 px-2.5 text-xs font-mono"
              />
              {networkInfo && networkInfo.candidates.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomHostMode(false);
                    setQrBaseUrl(networkInfo.recommendedUrl);
                  }}
                  className="lx-btn-ghost h-8 px-2.5 text-[11px] cursor-pointer"
                >
                  자동감지
                </button>
              )}
            </div>
          )}

          {isLocalhostQr ? (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium"
              style={{ color: 'var(--ux-warn)' }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              localhost는 스마트폰 접속 불가 — PC Wi-Fi IP를 선택하세요
            </span>
          ) : isPublicCloudHost ? (
            <span className="text-[11px]" style={{ color: 'var(--ux-mint)' }}>
              클라우드 웹 연결됨 · 한국/태국 어디서나 QR 접속 가능
            </span>
          ) : (
            <span className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              같은 Wi-Fi 스마트폰 카메라로 스캔
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/download"
            className="lx-btn-ghost inline-flex items-center gap-1.5 h-8 px-3 text-xs"
            title="태블릿 전용 .apk 다운로드 및 QR 설치 페이지 (/download)"
          >
            <Tablet className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>태블릿 앱 (.apk)</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setDeviceNameInput('');
              setWorkerNameInput('');
              setAssignedCatInput('ALL');
              setModalOpen(true);
            }}
            className="lx-btn-primary inline-flex items-center gap-1.5 h-8 px-3.5 text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>새 현장 기기 연결</span>
          </button>
        </div>
      </div>

      {/* 현장 태블릿 전용 앱 (.apk) 배포 안내 바 */}
      <div className="lx-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--ux-accent-soft)', color: 'var(--ux-accent)' }}
          >
            <Download className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold">
              현장 태블릿 전용 앱 설치 센터 (Android Kiosk .apk)
            </div>
            <div className="text-[11px] truncate" style={{ color: 'var(--ux-ink-3)' }}>
              전체화면 · 화면 꺼짐 방지 · 수동 입력 기본(저울 연동 OFF) · QR 스캔 원클릭 설치
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/field"
            target="_blank"
            rel="noopener noreferrer"
            className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium"
            title="현장 작업자 카운터 웹앱 새 탭 열기 (/field)"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>현장 웹앱 (/field)</span>
          </a>
          <Link
            href="/download"
            className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>설치 페이지 &amp; QR 열기</span>
          </Link>
        </div>
      </div>

      {/* 본문 2컬럼 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 xl:col-span-8 lx-card overflow-hidden">
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-bold">등록 기기 목록</h2>
              <span className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                Paired Devices
              </span>
            </div>
            <div
              className="flex items-center gap-3 text-xs tabular-nums"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              <span>
                연결됨 <strong style={{ color: 'var(--ux-mint)' }}>{onlineCount}</strong>
              </span>
              <span>
                대기중 <strong style={{ color: 'var(--ux-warn)' }}>{waitingCount}</strong>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="lx-table-head text-[11px]">
                  <th className="py-2.5 px-4 font-semibold">기기명 (Device)</th>
                  <th className="py-2.5 px-3 font-semibold">담당 작업자 (Worker)</th>
                  <th className="py-2.5 px-3 font-semibold">담당 파트 (Category)</th>
                  <th className="py-2.5 px-3 font-semibold">상태 (Status)</th>
                  <th className="py-2.5 px-3 font-semibold">6자리 PIN</th>
                  <th className="py-2.5 px-3 font-semibold">최근 접속</th>
                  <th className="py-2.5 px-4 font-semibold text-right">관리</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {state.devices.map((dev) => {
                  const isSelected = selectedDevice?.id === dev.id;
                  const statusLabel = !dev.is_active
                    ? '해제됨 (Revoked)'
                    : dev.is_paired
                      ? '연결됨 (Online)'
                      : '대기중 (Waiting)';

                  return (
                    <tr
                      key={dev.id}
                      onClick={() => setSelectedId(dev.id)}
                      className="lx-table-row cursor-pointer"
                      style={
                        isSelected ? { background: 'var(--ux-accent-soft)' } : undefined
                      }
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Smartphone
                            className="w-4 h-4 shrink-0"
                            style={{
                              color: isSelected ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                            }}
                          />
                          <span className="font-semibold">{dev.device_name}</span>
                        </div>
                      </td>
                      <td
                        className="py-3 px-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingWorkerDeviceId === dev.id ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingWorkerDraft}
                              onChange={(e) => setEditingWorkerDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  updateDeviceWorker(dev.id, {
                                    workerName: editingWorkerDraft,
                                  });
                                  setEditingWorkerDeviceId(null);
                                }
                                if (e.key === 'Escape') {
                                  setEditingWorkerDeviceId(null);
                                }
                              }}
                              className="lx-input h-7 w-28 px-2 text-xs font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updateDeviceWorker(dev.id, {
                                  workerName: editingWorkerDraft,
                                });
                                setEditingWorkerDeviceId(null);
                              }}
                              className="lx-btn-primary h-7 px-2 text-[11px] cursor-pointer"
                            >
                              저장
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingWorkerDeviceId(dev.id);
                              setEditingWorkerDraft(dev.worker_name ?? '');
                            }}
                            title="클릭하여 담당 작업자 이름 수정 (Edit Worker Name)"
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-bold cursor-pointer hover:opacity-80"
                            style={{
                              background: 'var(--ux-surface-2)',
                              color: 'var(--ux-ink)',
                            }}
                          >
                            <UserRound
                              className="w-3 h-3 shrink-0"
                              style={{ color: 'var(--ux-accent)' }}
                            />
                            <span>{dev.worker_name || '미지정'}</span>
                            <Pencil
                              className="w-2.5 h-2.5 shrink-0"
                              style={{ color: 'var(--ux-ink-3)' }}
                            />
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3" style={{ color: 'var(--ux-ink-2)' }}>
                        {getCategoryLabel(dev.assigned_category, true)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold"
                          style={{
                            background: !dev.is_active
                              ? 'var(--ux-surface-2)'
                              : dev.is_paired
                                ? 'var(--ux-mint-soft)'
                                : 'var(--ux-warn-soft)',
                            color: !dev.is_active
                              ? 'var(--ux-ink-3)'
                              : dev.is_paired
                                ? 'var(--ux-mint)'
                                : 'var(--ux-warn)',
                          }}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold tabular-nums">
                        {dev.is_active ? formatPin(dev.pairing_pin) : '—'}
                      </td>
                      <td
                        className="py-3 px-3 tabular-nums"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        {formatShortTime(dev.last_seen_at)}
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              regenerateDevicePin(dev.id);
                              setSelectedId(dev.id);
                            }}
                            title="새 PIN 재발급"
                            className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                            style={{
                              background: 'var(--ux-surface-2)',
                              color: 'var(--ux-ink-2)',
                            }}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>

                          {dev.is_active &&
                            (confirmRevokeId === dev.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  revokeDevice(dev.id);
                                  setConfirmRevokeId(null);
                                }}
                                className="px-2 py-1 rounded-lg text-white text-[11px] font-semibold cursor-pointer"
                                style={{ background: 'var(--ux-danger)' }}
                              >
                                해제 확인
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeId(dev.id)}
                                title="연결 해제 (Revoke)"
                                className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                                style={{
                                  background: 'var(--ux-danger-soft)',
                                  color: 'var(--ux-danger)',
                                }}
                              >
                                <ShieldOff className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 우측: Lucian #478 QR 공유 카드 */}
        <aside className="lg:col-span-5 xl:col-span-4">
          {selectedDevice && selectedDevice.is_active ? (
            <LucianQrShareCard
              url={buildQrUrl(selectedDevice.pairing_pin)}
              header={
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      {getCategoryLabel(selectedDevice.assigned_category, false)}
                    </div>
                    <h3 className="text-base font-bold truncate mt-0.5">
                      {selectedDevice.device_name}
                    </h3>
                  </div>
                  <span
                    className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{
                      background: selectedDevice.is_paired
                        ? 'var(--ux-mint-soft)'
                        : 'var(--ux-warn-soft)',
                      color: selectedDevice.is_paired
                        ? 'var(--ux-mint)'
                        : 'var(--ux-warn)',
                    }}
                  >
                    {selectedDevice.is_paired ? '연결됨' : '스캔 대기'}
                  </span>
                </div>
              }
              pinSlot={
                <div className="lx-sub rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div
                      className="text-[10.5px] font-medium"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      6자리 페어링 PIN
                    </div>
                    <div className="text-xl font-extrabold font-mono tracking-[0.2em] tabular-nums mt-0.5">
                      {formatPin(selectedDevice.pairing_pin)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPin(selectedDevice.pairing_pin)}
                    className="lx-btn-ghost inline-flex items-center gap-1 h-8 px-2.5 text-xs cursor-pointer"
                  >
                    {copiedPin ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
                        <span>복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>PIN 복사</span>
                      </>
                    )}
                  </button>
                </div>
              }
              footer={
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(selectedDevice.pairing_pin)}
                    className="lx-btn-ghost w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>이 PIN으로 PC에서 바로 테스트</span>
                  </button>
                  {!isPublicCloudHost && (
                    <p
                      className="text-[11px] leading-relaxed"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      같은 Wi-Fi 스마트폰에서 열리지 않으면 Windows 방화벽에서 Node.js(포트{' '}
                      {networkInfo?.port ?? '3000'}) 인바운드 허용을 확인해 주세요.
                    </p>
                  )}
                </div>
              }
            />
          ) : selectedDevice ? (
            <div className="lx-card p-6 text-center space-y-3">
              <p className="text-xs" style={{ color: 'var(--ux-ink-2)' }}>
                연결이 해제(Revoked)된 기기입니다. 다시 사용하려면 PIN을 재발급하세요.
              </p>
              <button
                type="button"
                onClick={() => regenerateDevicePin(selectedDevice.id)}
                className="lx-btn-primary inline-flex items-center gap-1.5 h-9 px-4 text-xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>PIN 재발급 및 재활성화</span>
              </button>
            </div>
          ) : null}
        </aside>
      </div>

      {/* 선택형 Wi-Fi 전자저울 연동 옵션 (CAS CI-200A × USR-W610) */}
      <WifiScaleSettingsPanel />

      {/* 새 현장 기기 추가 모달 */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="lx-card w-full max-w-md overflow-hidden"
          >
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--ux-line)' }}
            >
              <h2 className="text-sm font-bold">새 현장 기기 연결 (Pair New Device)</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg cursor-pointer"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  기기 별칭 (Device Name)
                </label>
                <input
                  type="text"
                  required
                  value={deviceNameInput}
                  onChange={(e) => setDeviceNameInput(e.target.value)}
                  placeholder="예: 2번 압축기 태블릿, 상의팀 스마트폰"
                  className="lx-input w-full h-9 px-3 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  담당 현장 작업자 이름 (Worker Name)
                </label>
                <input
                  type="text"
                  required
                  value={workerNameInput}
                  onChange={(e) => setWorkerNameInput(e.target.value)}
                  placeholder="예: 김철수 반장, Somchai, 박민수"
                  className="lx-input w-full h-9 px-3 text-sm"
                />
                <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  작업 로그(/admin/logs)에 누가 몇 시 몇 분 몇 초에 입력했는지 이 이름으로 기록됩니다.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  기본 담당 카테고리 (Assigned Category)
                </label>
                <select
                  value={assignedCatInput}
                  onChange={(e) =>
                    setAssignedCatInput(e.target.value as AssignedCategory)
                  }
                  className="lx-input w-full h-9 px-3 text-sm"
                >
                  <option value="ALL">전체 파트 (All Categories)</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.ko} value={c.ko}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className="px-5 py-3 border-t flex items-center justify-end gap-2"
              style={{ borderColor: 'var(--ux-line)' }}
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="lx-btn-ghost h-8 px-3 text-xs cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                className="lx-btn-primary h-8 px-4 text-xs cursor-pointer"
              >
                QR 및 PIN 발급
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
