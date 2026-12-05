'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarOff,
  ExternalLink,
  Globe2,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import {
  LucianDownloadButton,
  LucianPillTabs,
  LucianQrShareCard,
  type LucianPillTabItem,
} from '@/components/lucian';
import { AttendanceTab } from '@/components/admin/employees/AttendanceTab';
import { EmployeeProfileModal } from '@/components/admin/employees/EmployeeProfileModal';
import { LeaveTab } from '@/components/admin/employees/LeaveTab';
import { PayrollTab } from '@/components/admin/employees/PayrollTab';
import { useBaleSync } from '@/lib/store/balesync-store';
import {
  computeEmployeeLeaveBalance,
  getExpiryStatus,
  maskArcNumber,
} from '@/lib/utils/hr-calc';
import type { Employee } from '@/types/balesync';

type HrTab = 'directory' | 'attendance' | 'leave' | 'payroll';

/**
 * 7. 직원 · 외국인 비자 · 근태 · 연차 승인 · 급여 정산 (/admin/employees)
 */
export default function AdminEmployeesPage() {
  const {
    state,
    adminRole,
    selectedDate,
    upsertEmployee,
    deleteEmployee,
    saveAttendanceRecord,
    bulkMarkAttendance,
    requestLeave,
    reviewLeaveRequest,
    deleteLeaveRecord,
  } = useBaleSync();

  const isOwner = adminRole === 'OWNER';
  const employees = useMemo(() => state.employees ?? [], [state.employees]);
  const attendanceRecords = useMemo(
    () => state.attendanceRecords ?? [],
    [state.attendanceRecords]
  );
  const leaveRecords = useMemo(
    () => state.leaveRecords ?? [],
    [state.leaveRecords]
  );

  const [activeTab, setActiveTab] = useState<HrTab>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'FOREIGN' | 'VISA_ALERT'>('ALL');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [staffQrOpen, setStaffQrOpen] = useState(false);

  const visaAlerts = useMemo(() => {
    return employees
      .filter((e) => e.status === 'ACTIVE' && e.is_foreigner)
      .map((e) => ({
        emp: e,
        visa: getExpiryStatus(e.visa_expiry_date, selectedDate),
      }))
      .filter(
        ({ visa }) =>
          visa.urgency === 'EXPIRED' ||
          visa.urgency === 'URGENT_30' ||
          visa.urgency === 'SOON_60'
      )
      .sort((a, b) => (a.visa.daysLeft ?? 999) - (b.visa.daysLeft ?? 999));
  }, [employees, selectedDate]);

  const pendingLeaveCount = useMemo(
    () => leaveRecords.filter((l) => l.status === 'PENDING').length,
    [leaveRecords]
  );

  const tabs = useMemo<LucianPillTabItem[]>(
    () => [
      { id: 'directory', label: '직원 명부 · 비자 (Directory)', count: employees.length },
      { id: 'attendance', label: '출퇴근 · 근태 (Attendance)' },
      {
        id: 'leave',
        label: '연차 승인 (Leave)',
        count: pendingLeaveCount,
        accentColor: pendingLeaveCount > 0 ? '#F59E0B' : '#10B981',
      },
      { id: 'payroll', label: '급여 정산 (Payroll)' },
    ],
    [employees.length, pendingLeaveCount]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((e) => {
      if (filterMode === 'FOREIGN' && !e.is_foreigner) return false;
      if (filterMode === 'VISA_ALERT') {
        const st = getExpiryStatus(e.visa_expiry_date, selectedDate);
        if (
          !e.is_foreigner ||
          (st.urgency !== 'EXPIRED' &&
            st.urgency !== 'URGENT_30' &&
            st.urgency !== 'SOON_60')
        ) {
          return false;
        }
      }
      if (!q) return true;
      return [
        e.name_ko,
        e.name_en,
        e.nationality,
        e.department,
        e.phone,
        e.visa_type,
        e.login_id ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [employees, filterMode, searchQuery, selectedDate]);

  const staffPortalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/staff`
      : 'https://superb-manifestation-production-d9b831be.up.railway.app/staff';

  const handleExportEmployees = async () => {
    const { exportEmployeesVisaExcel } = await import(
      '@/lib/utils/excel-export'
    );
    await exportEmployeesVisaExcel({
      employees: filteredEmployees,
      orgName: state.organization.name,
      refDate: selectedDate,
      includeSensitive: isOwner,
    });
  };

  const currentYear = selectedDate.slice(0, 4);

  return (
    <div className="space-y-4">
      {/* 비자 만료 임박 + 연차 승인 대기 알림 스트립 (절제된 헤어라인 스타일) */}
      {(visaAlerts.length > 0 || pendingLeaveCount > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {visaAlerts.length > 0 && (
            <div
              className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              style={{
                background: 'var(--ux-danger-soft)',
                borderColor: 'color-mix(in srgb, var(--ux-danger) 28%, transparent)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--ux-danger)' }}
                />
                <div className="text-xs min-w-0">
                  <span className="font-bold" style={{ color: 'var(--ux-danger)' }}>
                    비자 만료 주의 {visaAlerts.length}명
                  </span>
                  <span className="mx-1.5" style={{ color: 'var(--ux-ink-3)' }}>
                    ·
                  </span>
                  <span className="truncate" style={{ color: 'var(--ux-ink)' }}>
                    {visaAlerts
                      .slice(0, 3)
                      .map((v) => `${v.emp.name_ko}(${v.visa.badgeText})`)
                      .join(', ')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('directory');
                  setFilterMode('VISA_ALERT');
                }}
                className="lx-btn-ghost h-7 px-2.5 text-[11px] cursor-pointer shrink-0"
              >
                필터 보기
              </button>
            </div>
          )}

          {pendingLeaveCount > 0 && (
            <div
              className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              style={{
                background: 'var(--ux-warn-soft)',
                borderColor: 'color-mix(in srgb, var(--ux-warn) 28%, transparent)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <CalendarOff
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--ux-warn)' }}
                />
                <div className="text-xs">
                  <span className="font-bold" style={{ color: 'var(--ux-warn)' }}>
                    연차 승인 대기 {pendingLeaveCount}건
                  </span>
                  <span className="ml-2" style={{ color: 'var(--ux-ink-2)' }}>
                    직원 앱(/staff) 신청 건 확인 필요
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('leave')}
                className="lx-btn-primary h-7 px-2.5 text-[11px] cursor-pointer shrink-0"
              >
                결재함 열기
              </button>
            </div>
          )}
        </div>
      )}

      {/* 상단 탭 + 직원 포털 QR 공유 + 신규 직원 등록 (데스크톱 1줄 정렬) */}
      <div className="lx-card px-3.5 py-2.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
        <div className="min-w-0 overflow-x-auto no-scrollbar">
          <LucianPillTabs
            tabs={tabs}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as HrTab)}
            ariaLabel="직원 관리 기능 탭"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setStaffQrOpen(true)}
            className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap"
            title="직원 전용 모바일 웹앱(/staff) QR코드"
          >
            <QrCode className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>직원 앱 QR</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingEmployee(null);
              setProfileModalOpen(true);
            }}
            className="lx-btn-primary h-8 px-3 inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>신규 직원 등록</span>
          </button>
        </div>
      </div>

      {/* 탭 1: 직원 명부 & 비자 관리 (가로형 전체폭 리스트) */}
      {activeTab === 'directory' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="inline-flex items-center h-8 p-0.5 rounded-[8px] text-xs"
              style={{
                background: 'var(--ux-surface-2)',
                border: '1px solid var(--ux-line)',
              }}
              role="group"
              aria-label="직원 명부 필터"
            >
              {(
                [
                  { id: 'ALL', label: `전체 ${employees.length}` },
                  {
                    id: 'FOREIGN',
                    label: `외국인 ${employees.filter((e) => e.is_foreigner).length}`,
                  },
                  { id: 'VISA_ALERT', label: `비자 만료 주의 ${visaAlerts.length}` },
                ] as const
              ).map((f) => {
                const active = filterMode === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterMode(f.id)}
                    className="h-7 px-2.5 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-all"
                    style={{
                      background: active ? 'var(--ux-surface)' : 'transparent',
                      color: active ? 'var(--ux-ink)' : 'var(--ux-ink-3)',
                      boxShadow: active
                        ? '0 1px 2px var(--ux-shadow-strong)'
                        : 'none',
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ux-ink-3)' }}
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="이름·국적·비자·연락처 검색..."
                  className="lx-input h-8 w-56 pl-8 pr-7 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <LucianDownloadButton
                label="직원·비자 현황 (.xlsx)"
                doneLabel="저장 완료"
                onDownload={handleExportEmployees}
              />
            </div>
          </div>

          {/* 가로형 전체폭 리스트 테이블 */}
          <div className="lx-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="lx-table-head text-[11px] whitespace-nowrap">
                    <th className="py-2.5 px-4 font-semibold">직원 (Employee)</th>
                    <th className="py-2.5 px-3 font-semibold">국적 · 파트 (Dept)</th>
                    <th className="py-2.5 px-3 font-semibold">비자 · 만료일 (Visa / Expiry)</th>
                    <th className="py-2.5 px-3 font-semibold">연락처 · 주소 (Contact)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">잔여 연차 (Leave)</th>
                    {isOwner && (
                      <th className="py-2.5 px-3 font-semibold text-right">급여 기준 (Pay)</th>
                    )}
                    <th className="py-2.5 px-4 font-semibold text-right">관리</th>
                  </tr>
                </thead>
                <tbody className="text-xs tabular-nums">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isOwner ? 7 : 6}
                        className="py-10 text-center space-y-2"
                      >
                        <div className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
                          조건에 일치하는 직원이 없습니다.
                        </div>
                        {(filterMode !== 'ALL' || searchQuery) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFilterMode('ALL');
                              setSearchQuery('');
                            }}
                            className="lx-btn-ghost h-7 px-3 text-[11px] cursor-pointer"
                          >
                            필터 초기화
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const visa = getExpiryStatus(emp.visa_expiry_date, selectedDate);
                      const leaveBal = computeEmployeeLeaveBalance(
                        emp,
                        leaveRecords,
                        currentYear
                      );

                      const visaStyle =
                        visa.urgency === 'EXPIRED' || visa.urgency === 'URGENT_30'
                          ? {
                              background: 'var(--ux-danger-soft)',
                              color: 'var(--ux-danger)',
                            }
                          : visa.urgency === 'SOON_60'
                            ? {
                                background: 'var(--ux-warn-soft)',
                                color: 'var(--ux-warn)',
                              }
                            : {
                                background: 'var(--ux-mint-soft)',
                                color: 'var(--ux-mint)',
                              };

                      const payShort =
                        emp.pay_type === 'HOURLY'
                          ? `시급 ₩${emp.base_pay_krw.toLocaleString('en-US')}`
                          : emp.pay_type === 'DAILY'
                            ? `일당 ₩${emp.base_pay_krw.toLocaleString('en-US')}`
                            : `월급 ₩${emp.base_pay_krw.toLocaleString('en-US')}`;

                      const isInactive = emp.status !== 'ACTIVE';

                      return (
                        <tr
                          key={emp.id}
                          onClick={() => {
                            setEditingEmployee(emp);
                            setProfileModalOpen(true);
                          }}
                          className="lx-table-row cursor-pointer"
                          style={isInactive ? { opacity: 0.6 } : undefined}
                        >
                          {/* 1. 증명사진 + 한글/영문 이름 + 아이디 */}
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div
                                className="w-9 h-11 rounded-md overflow-hidden border flex items-center justify-center shrink-0"
                                style={{
                                  borderColor: 'var(--ux-line-2)',
                                  background: 'var(--ux-surface-2)',
                                }}
                              >
                                {emp.photo_data_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={emp.photo_data_url}
                                    alt={emp.name_ko}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <UserRound
                                    className="w-4 h-4"
                                    style={{ color: 'var(--ux-ink-3)' }}
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[13px] font-bold">
                                    {emp.name_ko}
                                  </span>
                                  {emp.status === 'ON_LEAVE' && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                      style={{
                                        background: 'var(--ux-warn-soft)',
                                        color: 'var(--ux-warn)',
                                      }}
                                    >
                                      휴직
                                    </span>
                                  )}
                                  {emp.status === 'RESIGNED' && (
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                      style={{
                                        background: 'var(--ux-surface-2)',
                                        color: 'var(--ux-ink-3)',
                                      }}
                                    >
                                      퇴사
                                    </span>
                                  )}
                                </div>
                                <div
                                  className="text-[10.5px] font-mono"
                                  style={{ color: 'var(--ux-ink-3)' }}
                                >
                                  {emp.name_en}
                                  {emp.login_id ? ` · @${emp.login_id}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 2. 국적 · 파트 · 입사일 */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-medium">
                              {emp.department.split('(')[0].trim()}
                            </div>
                            <div
                              className="text-[10.5px]"
                              style={{ color: 'var(--ux-ink-3)' }}
                            >
                              {emp.nationality.split('(')[0].trim()} · 입사{' '}
                              <span className="font-mono">{emp.hire_date}</span>
                            </div>
                          </td>

                          {/* 3. 비자 · 만료 D-Day · 등록번호 */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {emp.is_foreigner ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <Globe2
                                    className="w-3.5 h-3.5 shrink-0"
                                    style={{ color: 'var(--ux-ink-3)' }}
                                  />
                                  <span className="font-semibold">
                                    {emp.visa_type}
                                  </span>
                                  <span
                                    className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono"
                                    style={visaStyle}
                                  >
                                    {visa.badgeText}
                                  </span>
                                </div>
                                <div
                                  className="text-[10.5px] font-mono"
                                  style={{ color: 'var(--ux-ink-3)' }}
                                  title={emp.visa_note || undefined}
                                >
                                  {emp.visa_expiry_date || '미등록'} ·{' '}
                                  {maskArcNumber(emp.arc_number)}
                                </div>
                                {emp.visa_note && (
                                  <div
                                    className="text-[10px] truncate max-w-[230px]"
                                    style={{ color: 'var(--ux-ink-3)' }}
                                    title={emp.visa_note}
                                  >
                                    {emp.visa_note}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span
                                className="text-[11px]"
                                style={{ color: 'var(--ux-ink-3)' }}
                              >
                                내국인 정규
                              </span>
                            )}
                          </td>

                          {/* 4. 연락처 · 주소 */}
                          <td className="py-2.5 px-3">
                            <div className="inline-flex items-center gap-1 font-mono whitespace-nowrap">
                              <Phone
                                className="w-3 h-3 shrink-0"
                                style={{ color: 'var(--ux-ink-3)' }}
                              />
                              <span>{emp.phone || '미등록'}</span>
                            </div>
                            <div
                              className="text-[10.5px] truncate max-w-[240px]"
                              style={{ color: 'var(--ux-ink-3)' }}
                              title={emp.address}
                            >
                              {emp.address || '주소 미등록'}
                            </div>
                          </td>

                          {/* 5. 잔여 연차 */}
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            <div>
                              <strong style={{ color: 'var(--ux-accent)' }}>
                                {leaveBal.remaining}
                              </strong>
                              <span style={{ color: 'var(--ux-ink-3)' }}>
                                /{leaveBal.total}일
                              </span>
                            </div>
                            {leaveBal.pending > 0 && (
                              <div
                                className="text-[10px]"
                                style={{ color: 'var(--ux-warn)' }}
                              >
                                대기 {leaveBal.pending}일
                              </div>
                            )}
                          </td>

                          {/* 6. 급여 기준 (대표 OWNER 전용 · 중복 라벨 제거) */}
                          {isOwner && (
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              <div
                                className="font-semibold"
                                style={{
                                  color:
                                    emp.pay_type === 'MONTHLY'
                                      ? 'var(--ux-accent)'
                                      : 'var(--ux-ink)',
                                }}
                              >
                                {payShort}
                              </div>
                              {emp.pay_type === 'HOURLY' &&
                                emp.include_weekly_holiday_pay && (
                                  <div
                                    className="text-[10px]"
                                    style={{ color: 'var(--ux-mint)' }}
                                  >
                                    주휴수당 포함
                                  </div>
                                )}
                            </td>
                          )}

                          {/* 7. 수정 버튼 */}
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEmployee(emp);
                                setProfileModalOpen(true);
                              }}
                              className="lx-btn-ghost h-7 px-2.5 inline-flex items-center gap-1 text-[11px] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>수정</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 탭 2: 출퇴근·근무시간 */}
      {activeTab === 'attendance' && (
        <AttendanceTab
          employees={employees}
          attendanceRecords={attendanceRecords}
          defaultDate={selectedDate}
          onSaveRecord={saveAttendanceRecord}
          onBulkMark={bulkMarkAttendance}
        />
      )}

      {/* 탭 3: 연차 승인·관리 */}
      {activeTab === 'leave' && (
        <LeaveTab
          employees={employees}
          leaveRecords={leaveRecords}
          defaultDate={selectedDate}
          onRequestLeave={requestLeave}
          onReviewLeave={reviewLeaveRequest}
          onDeleteLeave={deleteLeaveRecord}
        />
      )}

      {/* 탭 4: 월 급여 자동 정산 (사장님 전용 — 시급/월급 인라인 즉시 전환 지원) */}
      {activeTab === 'payroll' && (
        <PayrollTab
          employees={employees}
          attendanceRecords={attendanceRecords}
          orgName={state.organization.name}
          defaultMonth={selectedDate.slice(0, 7)}
          isOwner={isOwner}
          onUpdateEmployeePay={(emp, patch) => {
            upsertEmployee({
              id: emp.id,
              login_id: emp.login_id,
              password: emp.password,
              name_ko: emp.name_ko,
              name_en: emp.name_en,
              photo_data_url: emp.photo_data_url,
              nationality: emp.nationality,
              is_foreigner: emp.is_foreigner,
              department: emp.department,
              position: emp.position,
              hire_date: emp.hire_date,
              status: emp.status,
              phone: emp.phone,
              emergency_contact: emp.emergency_contact,
              address: emp.address,
              visa_type: emp.visa_type,
              arc_number: emp.arc_number,
              passport_number: emp.passport_number,
              visa_expiry_date: emp.visa_expiry_date,
              passport_expiry_date: emp.passport_expiry_date,
              contract_expiry_date: emp.contract_expiry_date,
              visa_note: emp.visa_note,
              bank_name: emp.bank_name,
              bank_account: emp.bank_account,
              bank_holder: emp.bank_holder,
              annual_leave_total: emp.annual_leave_total,
              ...patch,
            });
          }}
        />
      )}

      {/* 직원 등록·수정 모달 */}
      <EmployeeProfileModal
        open={profileModalOpen}
        editingEmployee={editingEmployee}
        isOwner={isOwner}
        onClose={() => {
          setProfileModalOpen(false);
          setEditingEmployee(null);
        }}
        onSave={upsertEmployee}
        onDelete={deleteEmployee}
      />

      {/* 직원 셀프 포털(/staff) QR 공유 모달 */}
      {staffQrOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setStaffQrOpen(false)}
        >
          <div
            className="w-full max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <LucianQrShareCard
              url={staffPortalUrl}
              header={
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--ux-ink-3)' }}
                    >
                      직원 셀프 모바일 웹앱 (Employee Portal)
                    </div>
                    <h3 className="text-base font-bold mt-0.5">
                      직원 회원가입 · 연차 신청 QR
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStaffQrOpen(false)}
                    className="lx-btn-ghost p-1 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              }
              footer={
                <div className="space-y-2">
                  <Link
                    href="/staff"
                    target="_blank"
                    className="lx-btn-primary w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>PC에서 직원 포털 (/staff) 바로 열기</span>
                  </Link>
                  <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                    직원들이 스마트폰으로 QR을 스캔해 아이디를 만들면 정보 등록·근무시간 조회·연차 신청이 바로 가능합니다.
                  </p>
                </div>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
