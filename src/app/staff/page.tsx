'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe2,
  LogIn,
  LogOut,
  Send,
  Smartphone,
  Trash2,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { LucianThemeToggle } from '@/components/lucian';
import { BaleSyncCalendarView } from '@/components/calendar/BaleSyncCalendarView';
import { useBaleSync } from '@/lib/store/balesync-store';
import {
  BANK_OPTIONS,
  compressIdPhotoFile,
  computeEmployeeLeaveBalance,
  getExpiryStatus,
  LEAVE_TYPE_META,
  VISA_TYPE_OPTIONS,
} from '@/lib/utils/hr-calc';
import { getTodayKstDateStr } from '@/lib/utils/korean-holidays';
import type { LeaveType, VisaType } from '@/types/balesync';

type StaffTab = 'profile' | 'hours' | 'leave' | 'calendar';

/**
 * 온누리엘디 무역 — 직원 셀프 모바일 웹앱 (/staff)
 * - 직원 직접 회원가입·로그인
 * - 본인 정보·증명사진·비자·급여계좌 직접 등록/수정
 * - 월별 내 근무시간(출근·정규·연장·휴일) 조회
 * - 모바일 연차/반차 신청 & 데스크 승인/거부 결과 실시간 확인
 * - '옷장정리' 이식 회사 공유 일정 캘린더 (나만보기 메모는 자동 차단)
 */
export default function StaffSelfPortalPage() {
  const {
    state,
    isHydrated,
    selectedDate,
    staffEmployeeId,
    isStaffAuthLoaded,
    registerStaffAccount,
    loginStaff,
    logoutStaff,
    updateOwnStaffProfile,
    requestLeave,
    deleteLeaveRecord,
  } = useBaleSync();

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [signupNameKo, setSignupNameKo] = useState('');
  const [signupNameEn, setSignupNameEn] = useState('');
  const [signupNationality, setSignupNationality] = useState('태국 (Thailand)');
  const [signupForeigner, setSignupForeigner] = useState(true);
  const [signupPhone, setSignupPhone] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StaffTab>('profile');
  const [month, setMonth] = useState(() => selectedDate.slice(0, 7));

  // 연차 신청 폼
  const [leaveDate, setLeaveDate] = useState(getTodayKstDateStr());
  const [leaveType, setLeaveType] = useState<LeaveType>('ANNUAL');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);

  // 내 정보 수정 상태
  const fileRef = useRef<HTMLInputElement>(null);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [profileDraft, setProfileDraft] = useState<Record<string, string | boolean | null>>({});

  const me = useMemo(
    () => (state.employees ?? []).find((e) => e.id === staffEmployeeId) ?? null,
    [staffEmployeeId, state.employees]
  );

  const myAttendance = useMemo(() => {
    if (!me) return [];
    return (state.attendanceRecords ?? [])
      .filter((r) => r.employee_id === me.id && r.work_date.startsWith(month))
      .sort((a, b) => b.work_date.localeCompare(a.work_date));
  }, [me, month, state.attendanceRecords]);

  const myHourSummary = useMemo(() => {
    let workDays = 0;
    let regular = 0;
    let overtime = 0;
    let holiday = 0;
    for (const r of myAttendance) {
      if (r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_LEAVE') {
        workDays += r.status === 'HALF_LEAVE' ? 0.5 : 1;
        if (r.is_holiday_work) holiday += r.regular_hours + r.overtime_hours;
        else {
          regular += r.regular_hours;
          overtime += r.overtime_hours;
        }
      }
    }
    return {
      workDays,
      regular: Number(regular.toFixed(1)),
      overtime: Number(overtime.toFixed(1)),
      holiday: Number(holiday.toFixed(1)),
    };
  }, [myAttendance]);

  const myLeaves = useMemo(() => {
    if (!me) return [];
    return (state.leaveRecords ?? [])
      .filter((l) => l.employee_id === me.id)
      .sort((a, b) => b.leave_date.localeCompare(a.leave_date));
  }, [me, state.leaveRecords]);

  const myLeaveBalance = useMemo(() => {
    if (!me) return { total: 0, used: 0, pending: 0, remaining: 0 };
    return computeEmployeeLeaveBalance(
      me,
      state.leaveRecords ?? [],
      selectedDate.slice(0, 4)
    );
  }, [me, selectedDate, state.leaveRecords]);

  if (!isHydrated || !isStaffAuthLoaded) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center text-xs"
        style={{ background: 'var(--ux-page)', color: 'var(--ux-ink-3)' }}
      >
        직원 포털 로딩 중...
      </div>
    );
  }

  // 비로그인 상태: 로그인 / 회원가입 화면
  if (!me) {
    const handleAuthSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError(null);
      if (authMode === 'login') {
        const res = loginStaff(loginId, password);
        if (!res.ok) setAuthError(res.error || '로그인 실패');
      } else {
        const res = registerStaffAccount({
          loginId,
          password,
          nameKo: signupNameKo,
          nameEn: signupNameEn,
          nationality: signupNationality,
          isForeigner: signupForeigner,
          phone: signupPhone,
        });
        if (!res.ok) setAuthError(res.error || '회원가입 실패');
      }
    };

    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center p-4"
        style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
      >
        <div className="fixed top-3 right-3 flex items-center gap-2">
          <Link
            href="/field"
            className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>베일 카운터</span>
          </Link>
          <LucianThemeToggle />
        </div>

        <div className="lx-card w-full max-w-md p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <OnnuriBrandMark size="md" />
              <div className="min-w-0">
                <div className="text-base font-extrabold tracking-tight truncate">
                  온누리엘디 무역
                </div>
                <p className="text-[11px] truncate" style={{ color: 'var(--ux-ink-3)' }}>
                  직원 전용 모바일 포털 (Onnuri LD Staff)
                </p>
              </div>
            </div>
            <span
              className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded border shrink-0"
              style={{ borderColor: 'var(--ux-line-2)', color: 'var(--ux-ink-3)' }}
            >
              STAFF
            </span>
          </div>

          <div
            className="grid grid-cols-2 p-1 rounded-xl text-xs font-bold"
            style={{
              background: 'var(--ux-surface-2)',
              border: '1px solid var(--ux-line)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className="h-9 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: authMode === 'login' ? 'var(--ux-surface)' : 'transparent',
                color: authMode === 'login' ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
              }}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>로그인 (Sign In)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError(null);
              }}
              className="h-9 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: authMode === 'signup' ? 'var(--ux-surface)' : 'transparent',
                color: authMode === 'signup' ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
              }}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>신규 가입 (Sign Up)</span>
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="font-bold">아이디 (Login ID) *</label>
              <input
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="예: somchai, kim (영문 소문자·숫자)"
                className="lx-input w-full h-10 px-3 font-mono text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold">비밀번호 (Password) *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="4자리 이상 비밀번호"
                className="lx-input w-full h-10 px-3 font-mono text-sm"
              />
            </div>

            {authMode === 'signup' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold">이름 (Name KO) *</label>
                    <input
                      required
                      value={signupNameKo}
                      onChange={(e) => setSignupNameKo(e.target.value)}
                      placeholder="예: 솜차이"
                      className="lx-input w-full h-10 px-3"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">여권 영문명 (EN)</label>
                    <input
                      value={signupNameEn}
                      onChange={(e) => setSignupNameEn(e.target.value)}
                      placeholder="SOMCHAI"
                      className="lx-input w-full h-10 px-3 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold">국적 (Nationality)</label>
                    <input
                      value={signupNationality}
                      onChange={(e) => setSignupNationality(e.target.value)}
                      className="lx-input w-full h-10 px-3"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">휴대폰 (Phone)</label>
                    <input
                      value={signupPhone}
                      onChange={(e) => setSignupPhone(e.target.value)}
                      placeholder="010-0000-0000"
                      className="lx-input w-full h-10 px-3 font-mono"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={signupForeigner}
                    onChange={(e) => setSignupForeigner(e.target.checked)}
                  />
                  <span>외국인 직원입니다 (Foreign Worker · 비자 정보 등록)</span>
                </label>
              </>
            )}

            {authError && (
              <div
                className="rounded-xl px-3 py-2 font-semibold flex items-center gap-1.5"
                style={{
                  background: 'var(--ux-danger-soft)',
                  color: 'var(--ux-danger)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="lx-btn-primary w-full h-11 text-sm font-extrabold cursor-pointer"
            >
              {authMode === 'login' ? '로그인 (Sign In)' : '회원가입 완료 (Create Account)'}
            </button>
          </form>

          {authMode === 'login' && (
            <p
              className="text-[11px] text-center"
              style={{ color: 'var(--ux-ink-3)' }}
            >
              테스트 계정: <code>somchai</code> / <code>kim</code> (초기 비밀번호 <code>1234</code>)
            </p>
          )}
        </div>
      </div>
    );
  }

  // 로그인 완료 상태
  const getVal = <K extends keyof typeof me>(key: K): string => {
    if (key in profileDraft) return String(profileDraft[key] ?? '');
    return String(me[key] ?? '');
  };

  const visaInfo = getExpiryStatus(me.visa_expiry_date, selectedDate);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressIdPhotoFile(file);
      updateOwnStaffProfile(me.id, { photo_data_url: compressed });
      setProfileSavedMsg('증명사진이 저장되었습니다.');
      window.setTimeout(() => setProfileSavedMsg(null), 2000);
    } catch {
      // 무시
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateOwnStaffProfile(me.id, {
      name_ko: getVal('name_ko') || me.name_ko,
      name_en: getVal('name_en') || me.name_en,
      nationality: getVal('nationality') || me.nationality,
      phone: getVal('phone'),
      emergency_contact: getVal('emergency_contact'),
      address: getVal('address'),
      visa_type: (getVal('visa_type') || me.visa_type) as VisaType,
      arc_number: getVal('arc_number'),
      passport_number: getVal('passport_number'),
      visa_expiry_date: getVal('visa_expiry_date'),
      passport_expiry_date: getVal('passport_expiry_date'),
      bank_name: getVal('bank_name'),
      bank_account: getVal('bank_account'),
      bank_holder: getVal('bank_holder'),
    });
    if (res.ok) {
      setProfileDraft({});
      setProfileSavedMsg('내 정보가 사무실 데스크에 실시간 반영되었습니다!');
      window.setTimeout(() => setProfileSavedMsg(null), 2500);
    }
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestLeave({
      employeeId: me.id,
      leaveDate,
      leaveType,
      reason: leaveReason,
      requestedBy: 'STAFF_SELF',
    });
    if (res.ok) {
      setLeaveReason('');
      setLeaveNotice(
        '연차 신청이 사무실 데스크로 전송되었습니다. 승인 결과를 아래에서 확인하세요!'
      );
      window.setTimeout(() => setLeaveNotice(null), 3500);
    }
  };

  return (
    <div
      className="min-h-dvh pb-24"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {/* 상단 고정 헤더 */}
      <header
        className="sticky top-0 z-30 h-14 px-4 border-b backdrop-blur-md flex items-center justify-between gap-2"
        style={{ background: 'var(--ux-glass)', borderColor: 'var(--ux-line)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-full overflow-hidden border flex items-center justify-center shrink-0"
            style={{ borderColor: 'var(--ux-line-2)', background: 'var(--ux-surface-2)' }}
          >
            {me.photo_data_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={me.photo_data_url}
                alt={me.name_ko}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserRound className="w-4 h-4" style={{ color: 'var(--ux-ink-3)' }} />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">
              {me.name_ko}
              <span
                className="ml-1.5 text-[10.5px] font-medium"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                온누리엘디
              </span>
            </div>
            <div className="text-[10.5px] truncate" style={{ color: 'var(--ux-ink-3)' }}>
              {me.department} · @{me.login_id}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <LucianThemeToggle />
          <button
            type="button"
            onClick={logoutStaff}
            className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>로그아웃</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* 본인 비자 만료 D-Day 경고 */}
        {me.is_foreigner &&
          (visaInfo.urgency === 'EXPIRED' ||
            visaInfo.urgency === 'URGENT_30' ||
            visaInfo.urgency === 'SOON_60') && (
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center gap-2"
              style={{
                background: 'var(--ux-danger-soft)',
                borderColor: 'color-mix(in srgb, var(--ux-danger) 35%, transparent)',
                color: 'var(--ux-danger)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                비자 만료 안내 ({me.visa_type}): {me.visa_expiry_date} ({visaInfo.badgeText}) — 사무실에 연장 서류를 확인해 주세요!
              </span>
            </div>
          )}

        {/* 탭 1: 내 정보 & 비자 직접 등록/수정 */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
            <section className="lx-card p-4 space-y-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-20 h-24 rounded-2xl overflow-hidden border flex items-center justify-center shrink-0"
                  style={{
                    borderColor: 'var(--ux-line-2)',
                    background: 'var(--ux-surface-2)',
                  }}
                >
                  {me.photo_data_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={me.photo_data_url}
                      alt={me.name_ko}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserRound className="w-8 h-8" style={{ color: 'var(--ux-ink-3)' }} />
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="text-sm font-extrabold">증명사진 (ID Photo)</div>
                  <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                    휴대폰 카메라로 찍거나 앨범에서 선택하면 자동 압축 저장됩니다.
                  </p>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoPick}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>사진 촬영 / 업로드</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold">한글 이름 (Name KO)</label>
                  <input
                    value={getVal('name_ko')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, name_ko: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">여권 영문명 (Passport Name)</label>
                  <input
                    value={getVal('name_en')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, name_en: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-3 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">휴대폰 번호 (Phone)</label>
                  <input
                    value={getVal('phone')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-3 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">비상연락처 (Emergency Contact)</label>
                  <input
                    value={getVal('emergency_contact')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({
                        ...p,
                        emergency_contact: e.target.value,
                      }))
                    }
                    className="lx-input w-full h-9 px-3"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold">거주지 주소 / 기숙사 (Address)</label>
                  <input
                    value={getVal('address')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, address: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-3"
                  />
                </div>
              </div>
            </section>

            {/* 외국인 비자 정보 */}
            {me.is_foreigner && (
              <section className="lx-card p-4 space-y-3">
                <div className="text-sm font-extrabold flex items-center gap-1.5">
                  <Globe2 className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
                  <span>내 비자 · 여권 정보 (My Visa &amp; Passport)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold">비자 종류 (Visa Type)</label>
                    <select
                      value={getVal('visa_type') || me.visa_type}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, visa_type: e.target.value }))
                      }
                      className="lx-input w-full h-9 px-3"
                    >
                      {VISA_TYPE_OPTIONS.filter((v) => v.value !== 'NONE').map(
                        (v) => (
                          <option key={v.value} value={v.value}>
                            {v.label}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">외국인등록번호 (ARC No.)</label>
                    <input
                      value={getVal('arc_number')}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, arc_number: e.target.value }))
                      }
                      className="lx-input w-full h-9 px-3 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">여권번호 (Passport No.)</label>
                    <input
                      value={getVal('passport_number')}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          passport_number: e.target.value,
                        }))
                      }
                      className="lx-input w-full h-9 px-3 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">비자 만료일 (Visa Expiry)</label>
                    <input
                      type="date"
                      value={getVal('visa_expiry_date')}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          visa_expiry_date: e.target.value,
                        }))
                      }
                      className="lx-input w-full h-9 px-3 font-mono"
                    />
                  </div>
                </div>
              </section>
            )}

            {/* 급여 계좌 */}
            <section className="lx-card p-4 space-y-3">
              <div className="text-sm font-extrabold flex items-center gap-1.5">
                <CreditCard className="w-4 h-4" style={{ color: 'var(--ux-mint)' }} />
                <span>급여 수령 계좌 (Salary Bank Account)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold">은행 (Bank)</label>
                  <select
                    value={getVal('bank_name') || '하나은행'}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, bank_name: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-2.5"
                  >
                    {BANK_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold">계좌번호 (Account No.)</label>
                  <input
                    value={getVal('bank_account')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, bank_account: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">예금주 (Holder)</label>
                  <input
                    value={getVal('bank_holder')}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, bank_holder: e.target.value }))
                    }
                    className="lx-input w-full h-9 px-2.5"
                  />
                </div>
              </div>
            </section>

            {profileSavedMsg && (
              <div
                className="rounded-xl px-3.5 py-2.5 font-bold flex items-center gap-2"
                style={{ background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{profileSavedMsg}</span>
              </div>
            )}

            <button
              type="submit"
              className="lx-btn-primary w-full h-11 text-sm font-extrabold cursor-pointer"
            >
              내 정보 저장하기 (Save My Profile)
            </button>
          </form>
        )}

        {/* 탭 2: 내 근무시간 조회 */}
        {activeTab === 'hours' && (
          <div className="space-y-3">
            <div className="lx-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-extrabold">
                내 월별 근무시간 (My Work Hours)
              </div>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  if (e.target.value) setMonth(e.target.value);
                }}
                className="lx-input h-9 px-3 font-mono text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  출근일수 (Days)
                </div>
                <div className="text-xl font-black mt-0.5">
                  {myHourSummary.workDays}일
                </div>
              </div>
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  정규근무 (Regular)
                </div>
                <div className="text-xl font-black mt-0.5">
                  {myHourSummary.regular}h
                </div>
              </div>
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  연장근무 (Overtime)
                </div>
                <div
                  className="text-xl font-black mt-0.5"
                  style={{ color: 'var(--ux-warn)' }}
                >
                  +{myHourSummary.overtime}h
                </div>
              </div>
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  휴일근무 (Holiday)
                </div>
                <div
                  className="text-xl font-black mt-0.5"
                  style={{ color: 'var(--ux-accent)' }}
                >
                  {myHourSummary.holiday}h
                </div>
              </div>
            </div>

            <section className="lx-card overflow-hidden">
              {myAttendance.length === 0 ? (
                <div
                  className="p-8 text-center text-xs"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  {month}에 기록된 출퇴근 내역이 없습니다.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="lx-table-head text-[11px]">
                      <th className="py-2.5 px-3">날짜</th>
                      <th className="py-2.5 px-3">상태</th>
                      <th className="py-2.5 px-3">출근 ~ 퇴근</th>
                      <th className="py-2.5 px-3 text-right">정규 / 연장</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {myAttendance.map((r) => (
                      <tr key={r.id} className="lx-table-row">
                        <td className="py-2.5 px-3 font-mono font-bold">
                          {r.work_date}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{r.status}</td>
                        <td className="py-2.5 px-3 font-mono">
                          {r.check_in && r.check_out
                            ? `${r.check_in} ~ ${r.check_out}`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {r.regular_hours}h
                          {r.overtime_hours > 0 && (
                            <span style={{ color: 'var(--ux-warn)' }}>
                              {' '}
                              +{r.overtime_hours}h
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}

        {/* 탭 3: 모바일 연차 신청 & 승인 결과 확인 */}
        {activeTab === 'leave' && (
          <div className="space-y-4">
            {/* 내 연차 잔여 요약 */}
            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  총 연차 (Total)
                </div>
                <div className="text-xl font-black mt-0.5">
                  {myLeaveBalance.total}일
                </div>
              </div>
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  사용 완료 (Used)
                </div>
                <div className="text-xl font-black mt-0.5">
                  {myLeaveBalance.used}일
                </div>
              </div>
              <div className="lx-card p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  잔여 연차 (Left)
                </div>
                <div
                  className="text-xl font-black mt-0.5"
                  style={{ color: 'var(--ux-mint)' }}
                >
                  {myLeaveBalance.remaining}일
                </div>
              </div>
            </div>

            {/* 연차 신청 폼 */}
            <form onSubmit={handleLeaveSubmit} className="lx-card p-4 space-y-3 text-xs">
              <div className="text-sm font-extrabold">
                연차 · 휴가 신청하기 (Apply for Leave)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold">희망 날짜 (Date) *</label>
                  <input
                    type="date"
                    required
                    value={leaveDate}
                    onChange={(e) => setLeaveDate(e.target.value)}
                    className="lx-input w-full h-10 px-3 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">휴가 유형 (Leave Type) *</label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="lx-input w-full h-10 px-3"
                  >
                    {(Object.keys(LEAVE_TYPE_META) as LeaveType[]).map((k) => (
                      <option key={k} value={k}>
                        {LEAVE_TYPE_META[k].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold">신청 사유 (Reason) *</label>
                <input
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="예: 출입국사무소 방문 / 병원 진료 / 개인 사정"
                  className="lx-input w-full h-10 px-3"
                />
              </div>

              {leaveNotice && (
                <div
                  className="rounded-xl px-3 py-2 font-bold"
                  style={{ background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' }}
                >
                  {leaveNotice}
                </div>
              )}

              <button
                type="submit"
                className="lx-btn-primary w-full h-11 inline-flex items-center justify-center gap-1.5 text-sm font-extrabold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>사무실 데스크로 신청 보내기</span>
              </button>
            </form>

            {/* 내 신청 & 승인 결과 내역 */}
            <section className="lx-card p-4 space-y-2.5">
              <div className="text-sm font-extrabold">
                내 연차 신청 내역 (My Leave History)
              </div>
              {myLeaves.length === 0 ? (
                <p className="text-xs py-3 text-center" style={{ color: 'var(--ux-ink-3)' }}>
                  아직 신청한 연차 내역이 없습니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {myLeaves.map((l) => (
                    <div
                      key={l.id}
                      className="lx-sub rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold">{l.leave_date}</span>
                          <span className="font-semibold">
                            {LEAVE_TYPE_META[l.leave_type].shortLabel}
                          </span>
                        </div>
                        <div style={{ color: 'var(--ux-ink-2)' }}>{l.reason}</div>
                        {l.reject_reason && (
                          <div
                            className="text-[11px] font-bold"
                            style={{ color: 'var(--ux-danger)' }}
                          >
                            거부 사유: {l.reject_reason}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="px-2.5 py-1 rounded-full text-[11px] font-extrabold"
                          style={{
                            background:
                              l.status === 'APPROVED'
                                ? 'var(--ux-mint-soft)'
                                : l.status === 'REJECTED'
                                  ? 'var(--ux-danger-soft)'
                                  : 'var(--ux-warn-soft)',
                            color:
                              l.status === 'APPROVED'
                                ? 'var(--ux-mint)'
                                : l.status === 'REJECTED'
                                  ? 'var(--ux-danger)'
                                  : 'var(--ux-warn)',
                          }}
                        >
                          {l.status === 'APPROVED'
                            ? '승인됨'
                            : l.status === 'REJECTED'
                              ? '거부됨'
                              : '승인대기'}
                        </span>
                        {l.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => deleteLeaveRecord(l.id)}
                            title="신청 취소"
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ color: 'var(--ux-danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 탭 4: 회사 공유 캘린더 (옷장정리 이식 · 읽기 전용 · 나만보기 차단) */}
        {activeTab === 'calendar' && (
          <div className="space-y-2.5">
            <div className="lx-card px-4 py-2.5 text-xs" style={{ color: 'var(--ux-ink-2)' }}>
              공휴일, 본인 연차, 사무실 공유 공지 메모를 확인할 수 있습니다. (사장님 비공개 메모는 표시되지 않습니다)
            </div>
            <BaleSyncCalendarView
              memos={state.calendarMemos ?? []}
              employees={[me]}
              leaveRecords={myLeaves}
              shipments={[]}
              readOnly={true}
              canPrivate={false}
              initialDate={selectedDate}
            />
          </div>
        )}
      </main>

      {/* 하단 고정 모바일 탭 바 */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 h-16 border-t backdrop-blur-md grid grid-cols-4 px-2"
        style={{ background: 'var(--ux-glass)', borderColor: 'var(--ux-line)' }}
      >
        {(
          [
            { id: 'profile', label: '내 정보·비자', icon: UserRound },
            { id: 'hours', label: '근무시간', icon: Clock },
            { id: 'leave', label: '연차 신청', icon: CalendarOff },
            { id: 'calendar', label: '일정 캘린더', icon: CalendarDays },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className="flex flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer"
              style={{
                color: active ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
              }}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
