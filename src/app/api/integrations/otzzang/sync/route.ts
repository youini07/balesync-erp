import { NextResponse } from 'next/server';
import { getServerSnapshot } from '@/lib/server/lan-state-hub';
import {
  clearOtzzangCredentials,
  getOtzzangPublicStatus,
  normalizeOtzzangApiUrl,
  resolveSavedOtzzangCredentials,
  saveOtzzangCredentials,
  touchOtzzangLastSynced,
} from '@/lib/server/otzzang-config';
import { getMonthDateRange } from '@/lib/utils/finance-calc';
import type {
  OtzzangCategoryTotal,
  OtzzangDailyTotal,
  OtzzangDriverTotal,
  OtzzangPurchaseSnapshot,
} from '@/types/balesync';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const REQUEST_TIMEOUT_MS = 15_000;

interface OtzzangPartnerInfo {
  id: string;
  businessName: string;
  ownerName: string;
  isApproved?: boolean;
}

interface OtzzangLoginResponse {
  token?: string;
  error?: string;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    role?: string;
    partnerId?: string;
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T | null; errorText?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
    const text = await res.text();
    let data: T | null = null;
    try {
      data = text ? (JSON.parse(text) as T) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const errObj = data as { error?: string; message?: string } | null;
      return {
        ok: false,
        status: res.status,
        data,
        errorText: errObj?.error || errObj?.message || `HTTP ${res.status}`,
      };
    }
    return { ok: true, status: res.status, data };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: isAbort ? 504 : 502,
      data: null,
      errorText: isAbort
        ? '옷장정리 서버 응답 시간이 초과되었습니다 (15초).'
        : '옷장정리 서버에 연결할 수 없습니다. 주소를 확인해 주세요.',
    };
  } finally {
    clearTimeout(timer);
  }
}

function isAllowedTargetUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function verifyOwnerPin(providedPin?: string): boolean {
  const snap = getServerSnapshot();
  const activePin = snap.organization.security_pin?.trim() || '1234';
  return (providedPin ?? '').trim() === activePin;
}

async function loginToOtzzang(apiUrl: string, email: string, password: string) {
  const res = await fetchJsonWithTimeout<OtzzangLoginResponse>(
    `${apiUrl}/api/auth/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password: password.trim() }),
    }
  );
  if (!res.ok || !res.data?.token || !res.data?.user) {
    return {
      ok: false as const,
      error:
        res.errorText ||
        '옷장정리 로그인에 실패했습니다. 아이디/비밀번호를 확인해 주세요.',
    };
  }
  return {
    ok: true as const,
    token: res.data.token,
    user: res.data.user,
  };
}

async function fetchOtzzangPartners(
  apiUrl: string,
  token: string
): Promise<OtzzangPartnerInfo[]> {
  const res = await fetchJsonWithTimeout<
    Array<{
      id: string;
      businessName?: string | null;
      name?: string | null;
      isApproved?: boolean;
    }>
  >(`${apiUrl}/api/admin/partners`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok || !Array.isArray(res.data)) return [];
  return res.data.map((p) => ({
    id: String(p.id),
    businessName: String(p.businessName || p.name || '지점'),
    ownerName: String(p.name || ''),
    isApproved: p.isApproved,
  }));
}

interface RawTaxLedger {
  meta?: {
    partnerId?: string;
    businessName?: string;
    startDate?: string;
    endDate?: string;
  };
  summary?: {
    totalTxCount?: number;
    totalWeightKg?: number;
    totalUnitCount?: number;
    totalPayoutAmount?: number;
    evidencePhotoCount?: number;
  };
  categoryTotals?: Array<{
    category?: string;
    categoryLabel?: string;
    unitType?: string;
    totalQuantity?: number;
    totalSubtotal?: number;
  }>;
  dailyTotals?: Array<{
    date?: string;
    txCount?: number;
    totalWeightKg?: number;
    totalPayoutAmount?: number;
  }>;
}

function mapTaxLedgerToSnapshot(
  raw: RawTaxLedger,
  month: string,
  fallbackPartnerId: string,
  fallbackPartnerName: string,
  startDate: string,
  endDate: string
): Omit<OtzzangPurchaseSnapshot, 'id'> {
  return {
    month_key: month,
    source: 'LIVE_API_LEDGER',
    partner_id: raw.meta?.partnerId || fallbackPartnerId,
    partner_name: raw.meta?.businessName || fallbackPartnerName,
    start_date: raw.meta?.startDate || startDate,
    end_date: raw.meta?.endDate || endDate,
    total_tx_count: Math.round(Number(raw.summary?.totalTxCount || 0)),
    total_weight_kg: Number(Number(raw.summary?.totalWeightKg || 0).toFixed(1)),
    total_unit_count: Math.round(Number(raw.summary?.totalUnitCount || 0)),
    total_payout_krw: Math.round(Number(raw.summary?.totalPayoutAmount || 0)),
    evidence_photo_count: Math.round(Number(raw.summary?.evidencePhotoCount || 0)),
    category_totals: (raw.categoryTotals ?? []).map((c) => ({
      category: String(c.category || 'OTHER'),
      category_label: String(c.categoryLabel || c.category || '기타'),
      unit_type: c.unitType === 'UNIT' ? 'UNIT' : 'KG',
      quantity: Number(Number(c.totalQuantity || 0).toFixed(1)),
      subtotal_krw: Math.round(Number(c.totalSubtotal || 0)),
    })),
    daily_totals: (raw.dailyTotals ?? []).map((d) => ({
      date: String(d.date || ''),
      tx_count: Math.round(Number(d.txCount || 0)),
      weight_kg: Number(Number(d.totalWeightKg || 0).toFixed(1)),
      payout_krw: Math.round(Number(d.totalPayoutAmount || 0)),
    })),
    synced_at: new Date().toISOString(),
  };
}

/**
 * GET /api/integrations/otzzang/sync
 * - 비밀번호는 절대 반환하지 않고 연동 상태(마스킹된 이메일, 주소, 마지막 동기화 시각)만 반환합니다.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    status: getOtzzangPublicStatus(),
  });
}

/**
 * POST /api/integrations/otzzang/sync
 * - 대표(OWNER) PIN 검증 후 옷장정리(api.ot-zzang.com) 실서버에서 읽기 전용으로 매입 정산 데이터를 가져옵니다.
 * - www.ot-zzang.com 운영 서버에는 어떠한 쓰기/수정 요청도 보내지 않습니다.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: 'test_and_partners' | 'sync_month' | 'clear_credentials';
      ownerPin?: string;
      apiUrl?: string;
      email?: string;
      password?: string;
      saveCredentials?: boolean;
      month?: string;
      partnerId?: string;
      partnerName?: string;
    };

    if (!verifyOwnerPin(body.ownerPin)) {
      return NextResponse.json(
        {
          ok: false,
          error: '대표(Owner) 비밀번호 인증이 필요합니다.',
        },
        { status: 401 }
      );
    }

    const action = body.action || 'sync_month';

    if (action === 'clear_credentials') {
      clearOtzzangCredentials();
      return NextResponse.json({
        ok: true,
        status: getOtzzangPublicStatus(),
      });
    }

    const saved = resolveSavedOtzzangCredentials();
    const apiUrl = normalizeOtzzangApiUrl(body.apiUrl || saved?.apiUrl);
    if (!isAllowedTargetUrl(apiUrl)) {
      return NextResponse.json(
        { ok: false, error: '올바른 HTTP/HTTPS 서버 주소를 입력해 주세요.' },
        { status: 400 }
      );
    }

    const email = (body.email ?? '').trim() || saved?.email || '';
    const password = (body.password ?? '').trim() || saved?.password || '';

    if (!email || !password) {
      return NextResponse.json(
        {
          ok: false,
          error: '옷장정리 관리자 아이디(이메일)와 비밀번호를 입력해 주세요.',
        },
        { status: 400 }
      );
    }

    const loginRes = await loginToOtzzang(apiUrl, email, password);
    if (!loginRes.ok) {
      return NextResponse.json({ ok: false, error: loginRes.error }, { status: 401 });
    }

    const role = String(loginRes.user.role || '').toUpperCase();
    if (role !== 'SUPER_ADMIN' && role !== 'PARTNER') {
      return NextResponse.json(
        {
          ok: false,
          error: `수거매입 원장 조회는 사장님(PARTNER) 또는 슈퍼관리자(SUPER_ADMIN) 계정만 가능합니다. (현재: ${role})`,
        },
        { status: 403 }
      );
    }

    if (body.saveCredentials) {
      saveOtzzangCredentials({
        apiUrl,
        email,
        password,
        defaultPartnerId: body.partnerId,
        defaultPartnerName: body.partnerName,
      });
    }

    const partners: OtzzangPartnerInfo[] =
      role === 'SUPER_ADMIN'
        ? await fetchOtzzangPartners(apiUrl, loginRes.token)
        : [
            {
              id: String(loginRes.user.partnerId || loginRes.user.id || 'self'),
              businessName: String(loginRes.user.name || '옷장정리 내 지점'),
              ownerName: String(loginRes.user.name || ''),
              isApproved: true,
            },
          ];

    if (action === 'test_and_partners') {
      return NextResponse.json({
        ok: true,
        role,
        userName: loginRes.user.name || email,
        partners,
        status: getOtzzangPublicStatus(),
      });
    }

    // action === 'sync_month'
    const month =
      body.month && /^\d{4}-\d{2}$/.test(body.month.trim())
        ? body.month.trim()
        : new Date().toISOString().slice(0, 7);
    const { startDate, endDate } = getMonthDateRange(month);
    const requestedPartnerId =
      body.partnerId?.trim() || saved?.defaultPartnerId || (role === 'SUPER_ADMIN' ? 'ALL' : partners[0]?.id || 'self');

    // 1) SUPER_ADMIN: 정식 세무 사입 원장 API (/api/admin/tax-purchase-ledger) 사용
    if (role === 'SUPER_ADMIN') {
      const targetPartners =
        requestedPartnerId === 'ALL'
          ? partners.filter((p) => p.isApproved !== false)
          : partners.filter((p) => p.id === requestedPartnerId);

      const listToFetch =
        targetPartners.length > 0
          ? targetPartners
          : [
              {
                id: requestedPartnerId === 'ALL' ? '' : requestedPartnerId,
                businessName: body.partnerName || '옷장정리 본사',
                ownerName: '',
              },
            ];

      const snapshots: Array<Omit<OtzzangPurchaseSnapshot, 'id'>> = [];
      for (const p of listToFetch) {
        const qs = new URLSearchParams({
          startDate,
          endDate,
          maskPrivacy: 'true',
        });
        if (p.id) qs.set('partnerId', p.id);

        const ledgerRes = await fetchJsonWithTimeout<RawTaxLedger>(
          `${apiUrl}/api/admin/tax-purchase-ledger?${qs.toString()}`,
          {
            headers: { Authorization: `Bearer ${loginRes.token}` },
          }
        );

        if (ledgerRes.ok && ledgerRes.data) {
          snapshots.push(
            mapTaxLedgerToSnapshot(
              ledgerRes.data,
              month,
              p.id || 'hq',
              p.businessName,
              startDate,
              endDate
            )
          );
        }
      }

      if (snapshots.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: '옷장정리 사입 원장 데이터를 불러오지 못했습니다. 지점 선택을 확인해 주세요.',
          },
          { status: 502 }
        );
      }

      // ALL 선택 시 여러 지점을 깔끔하게 1개 통합 스냅샷으로 합산 (또는 단일 지점은 그대로)
      let merged: Omit<OtzzangPurchaseSnapshot, 'id'>;
      if (snapshots.length === 1) {
        merged = snapshots[0];
      } else {
        const catMap = new Map<string, OtzzangCategoryTotal>();
        const dayMap = new Map<string, OtzzangDailyTotal>();
        let totalTx = 0;
        let totalWeight = 0;
        let totalUnit = 0;
        let totalPayout = 0;
        let totalPhotos = 0;

        for (const s of snapshots) {
          totalTx += s.total_tx_count;
          totalWeight += s.total_weight_kg;
          totalUnit += s.total_unit_count;
          totalPayout += s.total_payout_krw;
          totalPhotos += s.evidence_photo_count;
          for (const c of s.category_totals) {
            const key = `${c.category}:${c.unit_type}`;
            const cur = catMap.get(key) ?? {
              category: c.category,
              category_label: c.category_label,
              unit_type: c.unit_type,
              quantity: 0,
              subtotal_krw: 0,
            };
            cur.quantity = Number((cur.quantity + c.quantity).toFixed(1));
            cur.subtotal_krw += c.subtotal_krw;
            catMap.set(key, cur);
          }
          for (const d of s.daily_totals) {
            const cur = dayMap.get(d.date) ?? {
              date: d.date,
              tx_count: 0,
              weight_kg: 0,
              payout_krw: 0,
            };
            cur.tx_count += d.tx_count;
            cur.weight_kg = Number((cur.weight_kg + d.weight_kg).toFixed(1));
            cur.payout_krw += d.payout_krw;
            dayMap.set(d.date, cur);
          }
        }

        merged = {
          month_key: month,
          source: 'LIVE_API_LEDGER',
          partner_id: 'ALL',
          partner_name: `옷장정리 전체 지점 (${snapshots.length}곳)`,
          start_date: startDate,
          end_date: endDate,
          total_tx_count: totalTx,
          total_weight_kg: Number(totalWeight.toFixed(1)),
          total_unit_count: totalUnit,
          total_payout_krw: totalPayout,
          evidence_photo_count: totalPhotos,
          category_totals: Array.from(catMap.values()).sort(
            (a, b) => b.subtotal_krw - a.subtotal_krw
          ),
          daily_totals: Array.from(dayMap.values()).sort((a, b) =>
            a.date.localeCompare(b.date)
          ),
          synced_at: new Date().toISOString(),
          note: snapshots.map((s) => s.partner_name).join(', '),
        };
      }

      touchOtzzangLastSynced({
        partnerId: merged.partner_id,
        partnerName: merged.partner_name,
      });

      return NextResponse.json({
        ok: true,
        role,
        partners,
        snapshot: merged,
        status: getOtzzangPublicStatus(),
      });
    }

    // 2) PARTNER (지점 사장님): /api/admin/drivers + /api/admin/drivers/daily-stats 연동
    const [driversRes, statsRes] = await Promise.all([
      fetchJsonWithTimeout<
        | Array<{ id: string; user?: { name?: string }; name?: string }>
        | { drivers?: Array<{ id: string; user?: { name?: string }; name?: string }> }
      >(`${apiUrl}/api/admin/drivers`, {
        headers: { Authorization: `Bearer ${loginRes.token}` },
      }),
      fetchJsonWithTimeout<
        Array<{
          date?: string;
          driverId?: string;
          count?: number;
          totalWeight?: number;
          totalPrice?: number;
          categoryStats?: Array<{
            categoryLabel?: string;
            quantity?: number;
            subtotal?: number;
            unitType?: string;
          }>;
        }>
      >(
        `${apiUrl}/api/admin/drivers/daily-stats?startDate=${encodeURIComponent(
          startDate
        )}&endDate=${encodeURIComponent(endDate)}`,
        {
          headers: { Authorization: `Bearer ${loginRes.token}` },
        }
      ),
    ]);

    if (!statsRes.ok || !Array.isArray(statsRes.data)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            statsRes.errorText ||
            '옷장정리 기사별 일일 정산 통계를 불러오지 못했습니다.',
        },
        { status: 502 }
      );
    }

    const driverNameMap = new Map<string, string>();
    const rawDrivers = Array.isArray(driversRes.data)
      ? driversRes.data
      : Array.isArray(driversRes.data?.drivers)
        ? driversRes.data.drivers
        : [];
    for (const d of rawDrivers) {
      driverNameMap.set(String(d.id), String(d.user?.name || d.name || '기사'));
    }

    let totalTx = 0;
    let totalWeight = 0;
    let totalUnit = 0;
    let totalPayout = 0;
    const catMap = new Map<string, OtzzangCategoryTotal>();
    const dayMap = new Map<string, OtzzangDailyTotal>();
    const drvMap = new Map<string, OtzzangDriverTotal>();

    for (const row of statsRes.data) {
      const cnt = Math.round(Number(row.count || 0));
      const wt = Number(row.totalWeight || 0);
      const price = Math.round(Number(row.totalPrice || 0));
      totalTx += cnt;
      totalWeight += wt;
      totalPayout += price;

      const dateStr = String(row.date || '');
      if (dateStr) {
        const dCur = dayMap.get(dateStr) ?? {
          date: dateStr,
          tx_count: 0,
          weight_kg: 0,
          payout_krw: 0,
        };
        dCur.tx_count += cnt;
        dCur.weight_kg = Number((dCur.weight_kg + wt).toFixed(1));
        dCur.payout_krw += price;
        dayMap.set(dateStr, dCur);
      }

      const dId = String(row.driverId || 'unknown');
      const drvCur = drvMap.get(dId) ?? {
        driver_id: dId,
        driver_name: driverNameMap.get(dId) || '수거기사',
        tx_count: 0,
        weight_kg: 0,
        payout_krw: 0,
      };
      drvCur.tx_count += cnt;
      drvCur.weight_kg = Number((drvCur.weight_kg + wt).toFixed(1));
      drvCur.payout_krw += price;
      drvMap.set(dId, drvCur);

      for (const cs of row.categoryStats ?? []) {
        const label = String(cs.categoryLabel || '기타');
        const unitType: 'KG' | 'UNIT' = cs.unitType === 'UNIT' ? 'UNIT' : 'KG';
        const qty = Number(cs.quantity || 0);
        const sub = Math.round(Number(cs.subtotal || 0));
        if (unitType === 'UNIT') totalUnit += Math.round(qty);
        const key = `${label}:${unitType}`;
        const cur = catMap.get(key) ?? {
          category: label,
          category_label: label,
          unit_type: unitType,
          quantity: 0,
          subtotal_krw: 0,
        };
        cur.quantity = Number((cur.quantity + qty).toFixed(1));
        cur.subtotal_krw += sub;
        catMap.set(key, cur);
      }
    }

    const partnerSnapshot: Omit<OtzzangPurchaseSnapshot, 'id'> = {
      month_key: month,
      source: 'LIVE_API_DAILY',
      partner_id: partners[0]?.id || 'self',
      partner_name: partners[0]?.businessName || '옷장정리 지점',
      start_date: startDate,
      end_date: endDate,
      total_tx_count: totalTx,
      total_weight_kg: Number(totalWeight.toFixed(1)),
      total_unit_count: totalUnit,
      total_payout_krw: totalPayout,
      evidence_photo_count: 0,
      category_totals: Array.from(catMap.values()).sort(
        (a, b) => b.subtotal_krw - a.subtotal_krw
      ),
      daily_totals: Array.from(dayMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
      driver_totals: Array.from(drvMap.values()).sort(
        (a, b) => b.payout_krw - a.payout_krw
      ),
      synced_at: new Date().toISOString(),
    };

    touchOtzzangLastSynced({
      partnerId: partnerSnapshot.partner_id,
      partnerName: partnerSnapshot.partner_name,
    });

    return NextResponse.json({
      ok: true,
      role,
      partners,
      snapshot: partnerSnapshot,
      status: getOtzzangPublicStatus(),
    });
  } catch (error) {
    console.error('옷장정리 연동 API 오류:', error);
    return NextResponse.json(
      { ok: false, error: '옷장정리 연동 처리 중 서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
