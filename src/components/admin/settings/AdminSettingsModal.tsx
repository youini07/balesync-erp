'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Settings,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useBaleSync } from '@/lib/store/balesync-store';

export interface AdminSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onDemoResetDone?: () => void;
}

type SettingsTab = 'reset' | 'org';

/**
 * 관리자 통합 설정 및 보안 제어 모달 (Admin Settings & Security Modal)
 *
 * [핵심 기능]
 * 1. 전체 재고 수량 0 리셋 (보안 비밀번호 보호, 초기값 1234):
 *    stock_ledger에 보유 재고 품목별 -현재고 ADJUSTMENT 트랜잭션을 일괄 기록하여
 *    원장 무결성을 유지하면서 모든 품목의 현재고를 정확히 0 Bales로 초기화합니다.
 * 2. 회사명(온누리엘디 무역) 수정 및 보안 비밀번호 변경
 * 3. 데모 데이터 복원 (보안 비밀번호 검증 적용)
 */
export function AdminSettingsModal({
  open,
  onClose,
  onDemoResetDone,
}: AdminSettingsModalProps) {
  const {
    state,
    selectedDate,
    selectedComputedStocks,
    verifySecurityPin,
    updateOrganizationSettings,
    resetAllStocksToZero,
    resetDemoData,
  } = useBaleSync();

  const [tab, setTab] = useState<SettingsTab>('reset');

  // 전체 재고 0 리셋 폼 상태
  const [resetPin, setResetPin] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  // 데모 복원 비밀번호 상태
  const [demoPin, setDemoPin] = useState('');
  const [demoFeedback, setDemoFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  // 회사명 / KITA 영문 Seller / 보안 비밀번호 변경 폼 상태
  const [orgNameInput, setOrgNameInput] = useState(state.organization.name);
  const [sellerEnNameInput, setSellerEnNameInput] = useState(
    state.organization.seller_en_name || 'Onnuri LD Trading Co., Ltd.'
  );
  const [sellerEnAddrInput, setSellerEnAddrInput] = useState(
    state.organization.seller_en_address || 'Republic of Korea'
  );
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmNewPinInput, setConfirmNewPinInput] = useState('');
  const [newStaffPinInput, setNewStaffPinInput] = useState('');
  const [orgFeedback, setOrgFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setOrgNameInput(state.organization.name);
    setSellerEnNameInput(
      state.organization.seller_en_name || 'Onnuri LD Trading Co., Ltd.'
    );
    setSellerEnAddrInput(
      state.organization.seller_en_address || 'Republic of Korea'
    );
    setResetPin('');
    setResetNote('');
    setResetFeedback(null);
    setDemoPin('');
    setDemoFeedback(null);
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmNewPinInput('');
    setNewStaffPinInput('');
    setOrgFeedback(null);
  }, [
    open,
    state.organization.name,
    state.organization.seller_en_address,
    state.organization.seller_en_name,
  ]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, open]);

  const stockSummary = useMemo(() => {
    let activeCount = 0;
    let totalBales = 0;
    for (const row of selectedComputedStocks) {
      if (row.currentStockQty !== 0) {
        activeCount += 1;
        totalBales += row.currentStockQty;
      }
    }
    return { activeCount, totalBales };
  }, [selectedComputedStocks]);

  if (!open) return null;

  const handleResetAllStocks = (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);

    const res = resetAllStocksToZero({
      securityPin: resetPin,
      workDate: selectedDate,
      note: resetNote,
    });

    if (!res.ok) {
      setResetFeedback({
        type: 'error',
        text: res.error || '보안 비밀번호가 올바르지 않습니다.',
      });
      return;
    }

    setResetPin('');
    setResetNote('');
    setResetFeedback({
      type: 'ok',
      text:
        res.resetItemCount === 0
          ? '이미 모든 품목의 현재고가 0 Bales 상태입니다.'
          : `전체 재고 0 리셋 완료! (${res.resetItemCount}개 품목 · 총 ${res.resetTotalBales.toLocaleString('en-US')} Bales 원장 상계 처리)`,
    });
  };

  const handleResetDemo = (e: React.FormEvent) => {
    e.preventDefault();
    setDemoFeedback(null);
    if (!verifySecurityPin(demoPin)) {
      setDemoFeedback({
        type: 'error',
        text: '보안 비밀번호가 올바르지 않습니다. (초기값: 1234)',
      });
      return;
    }
    resetDemoData();
    setDemoPin('');
    setDemoFeedback({
      type: 'ok',
      text: '초기 데모 데이터가 복원되었습니다.',
    });
    onDemoResetDone?.();
  };

  const handleSaveOrgSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setOrgFeedback(null);

    const wantsOwnerPinChange =
      newPinInput.trim().length > 0 || confirmNewPinInput.trim().length > 0;
    const wantsStaffPinChange = newStaffPinInput.trim().length > 0;

    if (wantsOwnerPinChange && newPinInput.trim() !== confirmNewPinInput.trim()) {
      setOrgFeedback({
        type: 'error',
        text: '새 사장님 비밀번호와 비밀번호 확인이 일치하지 않습니다.',
      });
      return;
    }

    const res = updateOrganizationSettings({
      name: orgNameInput,
      sellerEnName: sellerEnNameInput,
      sellerEnAddress: sellerEnAddrInput,
      currentPin:
        wantsOwnerPinChange || wantsStaffPinChange ? currentPinInput : undefined,
      newPin: wantsOwnerPinChange ? newPinInput : undefined,
      newStaffPin: wantsStaffPinChange ? newStaffPinInput : undefined,
    });

    if (!res.ok) {
      setOrgFeedback({
        type: 'error',
        text: res.error || '설정 저장에 실패했습니다.',
      });
      return;
    }

    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmNewPinInput('');
    setNewStaffPinInput('');
    setOrgFeedback({
      type: 'ok',
      text:
        wantsOwnerPinChange || wantsStaffPinChange
          ? '회사 정보 및 보안 비밀번호가 안전하게 변경되었습니다.'
          : '회사명 및 KITA 영문 Seller 정보가 저장되었습니다.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-settings-modal-title"
      onClick={onClose}
    >
      <div
        className="lx-card w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
        style={{
          color: 'var(--ux-ink)',
          boxShadow: '0 24px 60px -16px var(--ux-shadow-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 헤더 */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'var(--ux-accent-soft)',
                color: 'var(--ux-accent)',
                border: '1px solid color-mix(in srgb, var(--ux-accent) 28%, transparent)',
              }}
            >
              <Settings className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="admin-settings-modal-title"
                className="text-base font-extrabold"
                style={{ color: 'var(--ux-ink)' }}
              >
                관리자 설정 및 보안 (Admin Settings)
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                재고 전체 0 리셋 · 회사 정보 · 보안 비밀번호(초기값 1234) 관리
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="lx-btn-ghost p-1.5 rounded-lg cursor-pointer"
            aria-label="설정 모달 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 상단 탭 전환 */}
        <div
          className="px-5 pt-3 pb-2 border-b flex items-center gap-2 shrink-0"
          style={{ borderColor: 'var(--ux-line)' }}
        >
          <button
            type="button"
            onClick={() => setTab('reset')}
            className="h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              background: tab === 'reset' ? 'var(--ux-danger-soft)' : 'transparent',
              color: tab === 'reset' ? 'var(--ux-danger)' : 'var(--ux-ink-2)',
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>재고 0 리셋 / 초기화 (Stock Reset)</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('org')}
            className="h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              background: tab === 'org' ? 'var(--ux-accent-soft)' : 'transparent',
              color: tab === 'org' ? 'var(--ux-accent)' : 'var(--ux-ink-2)',
            }}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>회사명 &amp; 비밀번호 (Company &amp; PIN)</span>
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'reset' ? (
            <>
              {/* 1) 전체 재고 0 리셋 */}
              <form
                onSubmit={handleResetAllStocks}
                className="rounded-xl border p-4 space-y-3.5"
                style={{
                  borderColor: 'color-mix(in srgb, var(--ux-danger) 32%, transparent)',
                  background: 'var(--ux-surface-2)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div
                      className="text-sm font-extrabold flex items-center gap-1.5"
                      style={{ color: 'var(--ux-danger)' }}
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>전체 재고 수량 0 리셋 (Reset All Stock to 0)</span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
                      실운영 시작 전 테스트 재고를 모두 비우거나 창고 전수 초기화가 필요할 때 사용합니다.
                      원장 무결성 원칙에 따라 보유 재고가 있는 품목에{' '}
                      <code className="font-mono font-bold">ADJUSTMENT</code> 상계 기록을 생성해 모든 현재고를{' '}
                      <strong>0 Bales</strong>로 만듭니다.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                  <div className="lx-card p-3">
                    <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                      재고 보유 품목 수 (Active Items)
                    </div>
                    <div className="text-lg font-black mt-0.5">
                      {stockSummary.activeCount.toLocaleString('en-US')} 종
                    </div>
                  </div>
                  <div className="lx-card p-3">
                    <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                      현재 총 보유 재고 (Current Stock)
                    </div>
                    <div className="text-lg font-black mt-0.5">
                      {stockSummary.totalBales.toLocaleString('en-US')} Bales
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="reset-stock-pin"
                      className="block text-[11px] font-bold"
                      style={{ color: 'var(--ux-ink-2)' }}
                    >
                      보안 비밀번호 입력 (초기값: 1234) *
                    </label>
                    <input
                      id="reset-stock-pin"
                      type="password"
                      required
                      value={resetPin}
                      onChange={(e) => setResetPin(e.target.value)}
                      placeholder="보안 비밀번호 입력"
                      autoComplete="off"
                      className="lx-input w-full h-9 px-3 text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="reset-stock-note"
                      className="block text-[11px] font-bold"
                      style={{ color: 'var(--ux-ink-2)' }}
                    >
                      리셋 사유 메모 (Optional Note)
                    </label>
                    <input
                      id="reset-stock-note"
                      type="text"
                      value={resetNote}
                      onChange={(e) => setResetNote(e.target.value)}
                      placeholder="예: 실운영 개시 전 재고 0 초기화"
                      className="lx-input w-full h-9 px-3 text-xs"
                    />
                  </div>
                </div>

                {resetFeedback && (
                  <div
                    className="rounded-lg px-3 py-2 text-xs font-semibold flex items-center gap-1.5"
                    style={{
                      background:
                        resetFeedback.type === 'ok'
                          ? 'var(--ux-mint-soft)'
                          : 'var(--ux-danger-soft)',
                      color:
                        resetFeedback.type === 'ok'
                          ? 'var(--ux-mint)'
                          : 'var(--ux-danger)',
                    }}
                  >
                    {resetFeedback.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{resetFeedback.text}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!resetPin.trim()}
                    className="h-9 px-4 rounded-xl text-xs font-extrabold text-white inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                    style={{ background: 'var(--ux-danger)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>전체 재고 0으로 리셋 실행</span>
                  </button>
                </div>
              </form>

              {/* 2) 초기 데모 시드 복원 */}
              <form
                onSubmit={handleResetDemo}
                className="lx-sub rounded-xl p-4 space-y-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--ux-warn)' }} />
                    <span>초기 데모 시드 복원 (Restore Demo Seed)</span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ux-ink-3)' }}>
                    시연용 샘플 생산/출고/재고 데이터를 다시 불러옵니다. 실운영 중 실수 실행을 막기 위해 보안 비밀번호 확인이 필요합니다.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    value={demoPin}
                    onChange={(e) => setDemoPin(e.target.value)}
                    placeholder="보안 비밀번호 (초기 1234)"
                    autoComplete="off"
                    className="lx-input h-8 px-3 text-xs font-mono flex-1 min-w-[160px]"
                  />
                  <button
                    type="submit"
                    disabled={!demoPin.trim()}
                    className="lx-btn-ghost h-8 px-3 text-xs font-bold disabled:opacity-45 cursor-pointer"
                  >
                    데모 데이터 복원
                  </button>
                </div>

                {demoFeedback && (
                  <div
                    className="text-xs font-semibold"
                    style={{
                      color:
                        demoFeedback.type === 'ok'
                          ? 'var(--ux-mint)'
                          : 'var(--ux-danger)',
                    }}
                  >
                    {demoFeedback.text}
                  </div>
                )}
              </form>
            </>
          ) : (
            <form onSubmit={handleSaveOrgSettings} className="space-y-4">
              {/* 회사명 & KITA 영문 Seller 정보 설정 */}
              <div className="lx-sub rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-extrabold flex items-center gap-1.5">
                  <Building2 className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
                  <span>업체명 및 영문 Seller 정보 (Organization &amp; KITA Seller)</span>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                    화면/엑셀 표시 회사명 (Organization Name)
                  </label>
                  <input
                    type="text"
                    required
                    value={orgNameInput}
                    onChange={(e) => setOrgNameInput(e.target.value)}
                    placeholder="예: 온누리엘디 무역 (Onnuri LD Trading)"
                    className="lx-input w-full h-9 px-3 text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                      KITA ① Seller 영문 상호
                    </label>
                    <input
                      type="text"
                      value={sellerEnNameInput}
                      onChange={(e) => setSellerEnNameInput(e.target.value)}
                      placeholder="Onnuri LD Trading Co., Ltd."
                      className="lx-input w-full h-9 px-3 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                      KITA ① Seller 영문 주소·연락처
                    </label>
                    <input
                      type="text"
                      value={sellerEnAddrInput}
                      onChange={(e) => setSellerEnAddrInput(e.target.value)}
                      placeholder="예: 123 Gongdan-ro, Siheung, Gyeonggi, Korea"
                      className="lx-input w-full h-9 px-3 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* 보안 비밀번호 변경 */}
              <div className="lx-sub rounded-xl p-4 space-y-3">
                <div className="text-xs font-extrabold flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
                  <span>로그인 &amp; 보안 비밀번호 변경 (Owner &amp; Staff PIN)</span>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  변경하지 않으려면 아래 칸을 비워두세요. (초기 기본값: 사장님 <code>1234</code> · 사무직원 <code>0000</code>)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                      현재 사장님 비밀번호 (변경 시 필수)
                    </label>
                    <input
                      type="password"
                      value={currentPinInput}
                      onChange={(e) => setCurrentPinInput(e.target.value)}
                      placeholder="1234"
                      autoComplete="off"
                      className="lx-input w-full h-9 px-2.5 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                      새 사무직원 비밀번호 (초기 0000)
                    </label>
                    <input
                      type="password"
                      value={newStaffPinInput}
                      onChange={(e) => setNewStaffPinInput(e.target.value)}
                      placeholder="변경 시 입력 (4~12자)"
                      autoComplete="new-password"
                      className="lx-input w-full h-9 px-2.5 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                      새 사장님 비밀번호 (4~12자)
                    </label>
                    <input
                      type="password"
                      value={newPinInput}
                      onChange={(e) => setNewPinInput(e.target.value)}
                      placeholder="새 사장님 비밀번호"
                      autoComplete="new-password"
                      className="lx-input w-full h-9 px-2.5 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold" style={{ color: 'var(--ux-ink-2)' }}>
                      새 사장님 비밀번호 확인
                    </label>
                    <input
                      type="password"
                      value={confirmNewPinInput}
                      onChange={(e) => setConfirmNewPinInput(e.target.value)}
                      placeholder="다시 입력"
                      autoComplete="new-password"
                      className="lx-input w-full h-9 px-2.5 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {orgFeedback && (
                <div
                  className="rounded-lg px-3 py-2 text-xs font-semibold flex items-center gap-1.5"
                  style={{
                    background:
                      orgFeedback.type === 'ok'
                        ? 'var(--ux-mint-soft)'
                        : 'var(--ux-danger-soft)',
                    color:
                      orgFeedback.type === 'ok'
                        ? 'var(--ux-mint)'
                        : 'var(--ux-danger)',
                  }}
                >
                  {orgFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{orgFeedback.text}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="lx-btn-ghost h-9 px-4 text-xs font-bold cursor-pointer"
                >
                  닫기
                </button>
                <button
                  type="submit"
                  className="lx-btn-primary h-9 px-4 text-xs font-extrabold cursor-pointer"
                >
                  설정 저장 (Save Settings)
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
