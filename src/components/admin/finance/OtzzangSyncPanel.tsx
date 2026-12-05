'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Link2,
  Loader2,
  RefreshCw,
  Scale,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import { parseOtzzangTaxPurchaseExcel } from '@/lib/utils/finance-calc';
import type { OtzzangPurchaseSnapshot } from '@/types/balesync';

interface OtzzangPublicStatus {
  configured: boolean;
  source: 'env' | 'saved' | 'none';
  apiUrl: string;
  emailMasked: string | null;
  defaultPartnerId: string | null;
  defaultPartnerName: string | null;
  lastSyncedAt: string | null;
}

interface PartnerOption {
  id: string;
  businessName: string;
  ownerName: string;
}

export interface OtzzangSyncPanelProps {
  month: string;
  ownerPin: string;
  snapshots: OtzzangPurchaseSnapshot[];
  factoryProdWeightKg: number;
  factoryProdBales: number;
  factoryTrashWeightKg: number;
  onSaveSnapshot: (snap: Omit<OtzzangPurchaseSnapshot, 'id'>) => void;
  onDeleteSnapshot: (id: string) => void;
}

function formatSyncTime(iso?: string | null): string {
  if (!iso) return '기록 없음';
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
 * '옷장정리(api.ot-zzang.com)' 실시간 수거·매입 정산 연동 & 엑셀 가져오기 패널
 * - 운영 중인 www.ot-zzang.com 서버는 수정하지 않고 읽기 전용 GET API만 안전하게 호출합니다.
 */
export function OtzzangSyncPanel({
  month,
  ownerPin,
  snapshots,
  factoryProdWeightKg,
  factoryProdBales,
  factoryTrashWeightKg,
  onSaveSnapshot,
  onDeleteSnapshot,
}: OtzzangSyncPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [status, setStatus] = useState<OtzzangPublicStatus | null>(null);
  const [configOpen, setConfigOpen] = useState(false);

  const [apiUrl, setApiUrl] = useState('https://api.ot-zzang.com');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saveCredentials, setSaveCredentials] = useState(true);
  const [partners, setPartners] = useState<PartnerOption[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState('ALL');

  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/integrations/otzzang/sync', {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        status?: OtzzangPublicStatus;
      };
      if (data.status) {
        setStatus(data.status);
        setApiUrl(data.status.apiUrl || 'https://api.ot-zzang.com');
        if (data.status.defaultPartnerId) {
          setSelectedPartnerId(data.status.defaultPartnerId);
        }
        if (!data.status.configured) {
          setConfigOpen(true);
        }
      }
    } catch {
      // 무시
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleTestAndLoadPartners = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTesting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/integrations/otzzang/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_and_partners',
          ownerPin,
          apiUrl,
          email: email || undefined,
          password: password || undefined,
          saveCredentials,
          partnerId: selectedPartnerId,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        role?: string;
        userName?: string;
        partners?: PartnerOption[];
        status?: OtzzangPublicStatus;
      };
      if (!res.ok || !data.ok) {
        setNotice({
          type: 'err',
          text: data.error || '옷장정리 연결 테스트에 실패했습니다.',
        });
        return;
      }
      if (data.status) setStatus(data.status);
      const loadedPartners = data.partners ?? [];
      setPartners(loadedPartners);
      if (data.role === 'PARTNER' && loadedPartners[0]) {
        setSelectedPartnerId(loadedPartners[0].id);
      }
      setPassword('');
      setNotice({
        type: 'ok',
        text: `연결 확인 완료 (${data.userName} · ${data.role}${
          saveCredentials ? ' · 서버 암호화 저장됨' : ''
        }). 이제 [${month} 즉시 동기화]를 눌러 매입 원장을 불러오세요.`,
      });
    } catch {
      setNotice({ type: 'err', text: '네트워크 오류로 연결에 실패했습니다.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSyncMonth = async () => {
    setIsSyncing(true);
    setNotice(null);
    try {
      const matchedPartner = partners.find((p) => p.id === selectedPartnerId);
      const res = await fetch('/api/integrations/otzzang/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sync_month',
          ownerPin,
          apiUrl,
          email: email || undefined,
          password: password || undefined,
          saveCredentials: Boolean(email && password && saveCredentials),
          month,
          partnerId: selectedPartnerId,
          partnerName: matchedPartner?.businessName,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        partners?: PartnerOption[];
        snapshot?: Omit<OtzzangPurchaseSnapshot, 'id'>;
        status?: OtzzangPublicStatus;
      };
      if (!res.ok || !data.ok || !data.snapshot) {
        setNotice({
          type: 'err',
          text: data.error || '옷장정리 월별 매입 데이터를 가져오지 못했습니다.',
        });
        if (!status?.configured) setConfigOpen(true);
        return;
      }
      if (data.status) setStatus(data.status);
      if (data.partners && data.partners.length > 0) setPartners(data.partners);
      onSaveSnapshot(data.snapshot);
      setPassword('');
      setConfigOpen(false);
      setNotice({
        type: 'ok',
        text: `${month} 동기화 완료 — ${data.snapshot.partner_name} · ${data.snapshot.total_tx_count.toLocaleString(
          'en-US'
        )}건 · ${data.snapshot.total_weight_kg.toLocaleString(
          'en-US'
        )}kg · ₩${data.snapshot.total_payout_krw.toLocaleString('en-US')}`,
      });
    } catch {
      setNotice({ type: 'err', text: '동기화 요청 중 오류가 발생했습니다.' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearCredentials = async () => {
    try {
      const res = await fetch('/api/integrations/otzzang/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'clear_credentials',
          ownerPin,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        status?: OtzzangPublicStatus;
      };
      if (data.status) setStatus(data.status);
      setPartners([]);
      setEmail('');
      setPassword('');
      setConfigOpen(true);
      setNotice({ type: 'ok', text: '저장된 옷장정리 연동 계정이 삭제되었습니다.' });
    } catch {
      setNotice({ type: 'err', text: '연동 해제 중 오류가 발생했습니다.' });
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setNotice(null);
    try {
      const parsed = await parseOtzzangTaxPurchaseExcel(file, month);
      onSaveSnapshot({
        ...parsed,
        synced_at: new Date().toISOString(),
      });
      setNotice({
        type: 'ok',
        text: `엑셀 가져오기 완료 (${parsed.month_key} · ${parsed.partner_name} · ${parsed.total_tx_count.toLocaleString(
          'en-US'
        )}건 · ₩${parsed.total_payout_krw.toLocaleString('en-US')})`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text:
          err instanceof Error ? err.message : '엑셀 파일을 읽을 수 없습니다.',
      });
    } finally {
      setIsImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const totalWeightKg = snapshots.reduce((s, x) => s + x.total_weight_kg, 0);
  const totalPayoutKrw = snapshots.reduce((s, x) => s + x.total_payout_krw, 0);
  const totalTxCount = snapshots.reduce((s, x) => s + x.total_tx_count, 0);
  const avgPricePerKg =
    totalWeightKg > 0 ? Math.round(totalPayoutKrw / totalWeightKg) : 0;
  const yieldPct =
    totalWeightKg > 0
      ? Number(((factoryProdWeightKg / totalWeightKg) * 100).toFixed(1))
      : null;

  return (
    <div className="space-y-4">
      {/* 상단 연동 제어 카드 */}
      <section className="lx-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
              <h3 className="text-sm font-bold">
                옷장정리 (ot-zzang.com) 수거 매입비 실시간 연동
              </h3>
              <span
                className="text-[10.5px] font-semibold px-2 py-0.5 rounded"
                style={
                  status?.configured
                    ? { background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }
                    : { background: 'var(--ux-surface-2)', color: 'var(--ux-ink-3)' }
                }
              >
                {status?.configured
                  ? `연결됨 (${status.emailMasked})`
                  : '연동 대기'}
              </span>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              읽기 전용(Read-Only) 동기화로 운영 중인 옷장정리 서버에 영향 없이 {month} 수거량·매입 지급액을 자동 집계합니다.
              {status?.lastSyncedAt && ` · 최근 동기화 ${formatSyncTime(status.lastSyncedAt)}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => void handleExcelUpload(e)}
            />
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileRef.current?.click()}
              className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer disabled:opacity-50"
              title="옷장정리 세무제출용_사입내역명세서.xlsx 직접 업로드"
            >
              {isImporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>엑셀(.xlsx) 가져오기</span>
            </button>

            <button
              type="button"
              onClick={() => setConfigOpen((v) => !v)}
              className="lx-btn-ghost h-8 px-3 text-xs cursor-pointer"
            >
              {configOpen ? '계정 설정 닫기' : '계정 설정'}
            </button>

            <button
              type="button"
              disabled={isSyncing || (!status?.configured && (!email || !password))}
              onClick={() => void handleSyncMonth()}
              className="lx-btn-primary h-8 px-3.5 inline-flex items-center gap-1.5 text-xs cursor-pointer disabled:opacity-45"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>{month} 즉시 동기화</span>
            </button>
          </div>
        </div>

        {notice && (
          <div
            className="rounded-lg px-3 py-2 text-xs font-medium flex items-center gap-2"
            style={
              notice.type === 'ok'
                ? { background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }
                : { background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }
            }
          >
            {notice.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {/* 옷장정리 API 계정 설정 폼 */}
        {configOpen && (
          <form
            onSubmit={(e) => void handleTestAndLoadPartners(e)}
            className="pt-3 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs"
            style={{ borderColor: 'var(--ux-line)' }}
          >
            <div className="space-y-1">
              <label className="font-semibold">옷장정리 API 서버 주소</label>
              <input
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://api.ot-zzang.com"
                className="lx-input w-full h-8 px-2.5 font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">관리자 아이디 / 이메일</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={status?.emailMasked || '슈퍼관리자 또는 사장님 ID'}
                className="lx-input w-full h-8 px-2.5"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">비밀번호</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={status?.configured ? '변경 시에만 입력' : '비밀번호 입력'}
                className="lx-input w-full h-8 px-2.5"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">대상 지점 (Partner)</label>
              <select
                value={selectedPartnerId}
                onChange={(e) => setSelectedPartnerId(e.target.value)}
                className="lx-input w-full h-8 px-2.5"
              >
                <option value="ALL">전체 지점 합산 (All Branches)</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.businessName}
                    {p.ownerName ? ` (${p.ownerName})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveCredentials}
                  onChange={(e) => setSaveCredentials(e.target.checked)}
                />
                <span>
                  서버에 암호화(AES-256) 저장하여 다음부터 1클릭 동기화 *(직원 화면에 비공개)*
                </span>
              </label>

              <div className="flex items-center gap-2">
                {status?.source === 'saved' && (
                  <button
                    type="button"
                    onClick={() => void handleClearCredentials()}
                    className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs cursor-pointer"
                    style={{ color: 'var(--ux-danger)' }}
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    <span>연동 해제</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isTesting}
                  className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                >
                  {isTesting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>연결 테스트 · 지점 불러오기</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* 수거 kg vs 공장 생산 kg 수율 대조 스트립 */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="lx-card p-3.5">
          <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
            옷장정리 총 매입비 ({month})
          </div>
          <div
            className="text-lg font-extrabold font-mono mt-1"
            style={{ color: 'var(--ux-danger)' }}
          >
            ₩{totalPayoutKrw.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-3)' }}>
            완료 {totalTxCount.toLocaleString('en-US')}건
          </div>
        </div>

        <div className="lx-card p-3.5">
          <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
            총 수거 중량 · 평균 매입단가
          </div>
          <div className="text-lg font-extrabold font-mono mt-1">
            {totalWeightKg.toLocaleString('en-US')} kg
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-3)' }}>
            평균 {avgPricePerKg > 0 ? `₩${avgPricePerKg.toLocaleString('en-US')}/kg` : '—'}
          </div>
        </div>

        <div className="lx-card p-3.5">
          <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
            당월 공장 압축 생산량
          </div>
          <div className="text-lg font-extrabold font-mono mt-1">
            {factoryProdWeightKg.toLocaleString('en-US')} kg
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-3)' }}>
            {factoryProdBales.toLocaleString('en-US')} Bales · 쓰레기{' '}
            {factoryTrashWeightKg.toLocaleString('en-US')} kg
          </div>
        </div>

        <div className="lx-card p-3.5">
          <div className="text-[11px] inline-flex items-center gap-1" style={{ color: 'var(--ux-ink-3)' }}>
            <Scale className="w-3 h-3" />
            <span>수거 → 베일 전환율 (수율)</span>
          </div>
          <div
            className="text-lg font-extrabold font-mono mt-1"
            style={{ color: 'var(--ux-accent)' }}
          >
            {yieldPct !== null ? `${yieldPct}%` : '—'}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ux-ink-3)' }}>
            공장 생산 kg ÷ 옷장정리 수거 kg
          </div>
        </div>
      </section>

      {/* 동기화된 스냅샷 목록 */}
      {snapshots.length === 0 ? (
        <div className="lx-card p-8 text-center space-y-2">
          <FileSpreadsheet
            className="w-7 h-7 mx-auto"
            style={{ color: 'var(--ux-ink-3)' }}
          />
          <div className="text-sm font-bold">
            아직 {month} 옷장정리 수거매입 데이터가 동기화되지 않았습니다.
          </div>
          <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--ux-ink-3)' }}>
            위에서 <strong>옷장정리 관리자 계정으로 즉시 동기화</strong>하거나, 옷장정리에서 내려받은{' '}
            <code>세무제출용_사입내역명세서.xlsx</code> 파일을 업로드하면 월 순이익에 자동 합산됩니다.
          </p>
        </div>
      ) : (
        snapshots.map((snap) => (
          <div key={snap.id} className="lx-card overflow-hidden">
            <div
              className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                borderColor: 'var(--ux-line)',
                background: 'var(--ux-surface-2)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">{snap.partner_name}</span>
                <span
                  className="font-mono text-[10.5px]"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  {snap.start_date} ~ {snap.end_date}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                  style={{
                    background: 'var(--ux-surface)',
                    color: 'var(--ux-ink-2)',
                    border: '1px solid var(--ux-line)',
                  }}
                >
                  {snap.source === 'EXCEL_IMPORT'
                    ? '엑셀 가져오기'
                    : snap.source === 'LIVE_API_LEDGER'
                      ? '실시간 사입원장 API'
                      : '실시간 기사정산 API'}
                </span>
                <span className="text-[10.5px]" style={{ color: 'var(--ux-ink-3)' }}>
                  동기화 {formatSyncTime(snap.synced_at)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onDeleteSnapshot(snap.id)}
                className="lx-btn-ghost h-7 px-2 inline-flex items-center gap-1 text-[11px] cursor-pointer"
                style={{ color: 'var(--ux-danger)' }}
              >
                <Trash2 className="w-3 h-3" />
                <span>삭제</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x" style={{ borderColor: 'var(--ux-line)' }}>
              {/* 품목군별 소계 */}
              <div className="p-4 space-y-2">
                <h4 className="text-xs font-bold">품목별 수거 매입 소계</h4>
                {snap.category_totals.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                    품목별 세부 내역이 없습니다.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                          <th className="pb-1.5 font-medium">품목</th>
                          <th className="pb-1.5 font-medium text-right">수량</th>
                          <th className="pb-1.5 font-medium text-right">매입액</th>
                        </tr>
                      </thead>
                      <tbody>
                        {snap.category_totals.map((c, idx) => (
                          <tr
                            key={`${c.category}-${idx}`}
                            className="border-t"
                            style={{ borderColor: 'var(--ux-line)' }}
                          >
                            <td className="py-1.5 font-medium">{c.category_label}</td>
                            <td className="py-1.5 text-right font-mono" style={{ color: 'var(--ux-ink-2)' }}>
                              {c.quantity.toLocaleString('en-US')}{' '}
                              {c.unit_type === 'UNIT' ? '대' : 'kg'}
                            </td>
                            <td className="py-1.5 text-right font-mono font-semibold">
                              ₩{c.subtotal_krw.toLocaleString('en-US')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 일자별(또는 기사별) 집계 */}
              <div className="p-4 space-y-2">
                <h4 className="text-xs font-bold">
                  {snap.driver_totals && snap.driver_totals.length > 0
                    ? '기사별 매입 집계'
                    : `일자별 매입 추이 (${snap.daily_totals.length}일)`}
                </h4>
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                        <th className="pb-1.5 font-medium">
                          {snap.driver_totals && snap.driver_totals.length > 0
                            ? '기사명'
                            : '일자'}
                        </th>
                        <th className="pb-1.5 font-medium text-right">건수</th>
                        <th className="pb-1.5 font-medium text-right">중량</th>
                        <th className="pb-1.5 font-medium text-right">지급액</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snap.driver_totals && snap.driver_totals.length > 0
                        ? snap.driver_totals.map((d) => (
                            <tr
                              key={d.driver_id}
                              className="border-t"
                              style={{ borderColor: 'var(--ux-line)' }}
                            >
                              <td className="py-1.5 font-medium">{d.driver_name}</td>
                              <td className="py-1.5 text-right font-mono">{d.tx_count}건</td>
                              <td className="py-1.5 text-right font-mono">
                                {d.weight_kg.toLocaleString('en-US')} kg
                              </td>
                              <td className="py-1.5 text-right font-mono font-semibold">
                                ₩{d.payout_krw.toLocaleString('en-US')}
                              </td>
                            </tr>
                          ))
                        : snap.daily_totals.map((d) => (
                            <tr
                              key={d.date}
                              className="border-t"
                              style={{ borderColor: 'var(--ux-line)' }}
                            >
                              <td className="py-1.5 font-mono">{d.date}</td>
                              <td className="py-1.5 text-right font-mono">{d.tx_count}건</td>
                              <td className="py-1.5 text-right font-mono">
                                {d.weight_kg.toLocaleString('en-US')} kg
                              </td>
                              <td className="py-1.5 text-right font-mono font-semibold">
                                ₩{d.payout_krw.toLocaleString('en-US')}
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
