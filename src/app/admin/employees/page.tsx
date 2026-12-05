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
  PAY_TYPE_LABEL,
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
      { id: 'attendance', label: '출퇴근 · 근무시간 (Attendance)' },
      {
        id: 'leave',
        label: '연차 승인 · 관리 (Leave)',
        count: pendingLeaveCount,
        accentColor: pendingLeaveCount > 0 ? '#F59E0B' : '#10B981',
      },
      { id: 'payroll', label: '급여 자동 정산 (Payroll · 사장님)' },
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

      {/* 상단 탭 + 직원 포털 QR 공유 + 신규 직원 등록 */}
      <div className="lx-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <LucianPillTabs
          tabs={tabs}
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as HrTab)}
          ariaLabel="직원 관리 기능 탭"
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setStaffQrOpen(true)}
            className="lx-btn-ghost h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            title="직원 셀프 회원가입·연차신청 모바일 웹앱(/staff) QR코드"
          >
            <QrCode className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>직원 앱 (/staff) QR</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingEmployee(null);
              setProfileModalOpen(true);
            }}
            className="lx-btn-primary h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>신규 직원 등록</span>
          </button>
        </div>
      </div>

      {/* 탭 1: 직원 명부 & 비자 관리 */}
      {activeTab === 'directory' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { id: 'ALL', label: `전체 (${employees.length})` },
                  {
                    id: 'FOREIGN',
                    label: `외국인 (${employees.filter((e) => e.is_foreigner).length})`,
                  },
                  { id: 'VISA_ALERT', label: `비자 만료 주의 (${visaAlerts.length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className="h-8 px-3 rounded-xl font-bold cursor-pointer transition-colors"
                  style={{
                    background:
                      filterMode === f.id ? 'var(--ux-accent)' : 'var(--ux-surface)',
                    color: filterMode === f.id ? '#FFFFFF' : 'var(--ux-ink-2)',
                    border: '1px solid var(--ux-line)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ux-ink-3)' }}
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="이름·국적·비자·연락처 검색..."
                  className="lx-input h-8 w-52 pl-8 pr-7 text-xs"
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

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredEmployees.map((emp) => {
              const visa = getExpiryStatus(emp.visa_expiry_date, selectedDate);
              const leaveBal = computeEmployeeLeaveBalance(
                emp,
                leaveRecords,
                currentYear
              );

              const visaStyle =
                visa.urgency === 'EXPIRED' || visa.urgency === 'URGENT_30'
                  ? { background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }
                  : visa.urgency === 'SOON_60'
                    ? { background: 'var(--ux-warn-soft)', color: 'var(--ux-warn)' }
                    : { background: 'var(--ux-mint-soft)', color: 'var(--ux-mint)' };

              const payMeta = PAY_TYPE_LABEL[emp.pay_type];
              const payShort =
                emp.pay_type === 'HOURLY'
                  ? `시급 ₩${emp.base_pay_krw.toLocaleString('en-US')}`
                  : emp.pay_type === 'DAILY'
                    ? `일당 ₩${emp.base_pay_krw.toLocaleString('en-US')}`
                    : `월급 ₩${emp.base_pay_krw.toLocaleString('en-US')}`;

              return (
                <article
                  key={emp.id}
                  className="lx-card p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    {/* 증명사진 */}
                    <div
                      className="w-14 h-[70px] rounded-lg overflow-hidden border flex items-center justify-center shrink-0"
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
                          className="w-6 h-6"
                          style={{ color: 'var(--ux-ink-3)' }}
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold truncate">
                            {emp.name_ko}
                          </h3>
                          <p
                            className="text-[11px] font-mono truncate"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            {emp.name_en}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmployee(emp);
                            setProfileModalOpen(true);
                          }}
                          className="lx-btn-ghost h-7 px-2 inline-flex items-center gap-1 text-[11px] cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>수정</span>
                        </button>
                      </div>

                      {/* 1줄 정갈한 메타 정보 (과도한 다중 알약 배지 제거) */}
                      <div
                        className="mt-1.5 text-[11px] truncate"
                        style={{ color: 'var(--ux-ink-2)' }}
                      >
                        <span>{emp.nationality.split('(')[0].trim()}</span>
                        <span className="mx-1.5 opacity-40">·</span>
                        <span className="font-medium">{emp.department.split('(')[0].trim()}</span>
                        {emp.login_id && (
                          <>
                            <span className="mx-1.5 opacity-40">·</span>
                            <span className="font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                              @{emp.login_id}
                            </span>
                          </>
                        )}
                      </div>

                      {isOwner && (
                        <div
                          className="mt-1 text-[11px] font-mono font-semibold"
                          style={{ color: 'var(--ux-accent)' }}
                        >
                          {payMeta.ko} · {payShort}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 비자 만료 섹션 (단일 헤어라인 구분, 중첩 카드 제거) */}
                  <div
                    className="pt-2.5 border-t space-y-1 text-xs"
                    style={{ borderColor: 'var(--ux-line)' }}
                  >
                    {emp.is_foreigner ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <Globe2
                              className="w-3.5 h-3.5"
                              style={{ color: 'var(--ux-ink-3)' }}
                            />
                            <span>비자 {emp.visa_type}</span>
                          </span>
                          <span
                            className="px-2 py-0.5 rounded text-[10.5px] font-bold font-mono"
                            style={visaStyle}
                          >
                            {visa.badgeText}
                          </span>
                        </div>
                        <div
                          className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                          style={{ color: 'var(--ux-ink-2)' }}
                        >
                          <span>만료 {emp.visa_expiry_date || '미등록'}</span>
                          <span className="font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                            {maskArcNumber(emp.arc_number)}
                          </span>
                        </div>
                        {emp.visa_note && (
                          <div
                            className="text-[10.5px] truncate"
                            style={{ color: 'var(--ux-ink-3)' }}
                          >
                            {emp.visa_note}
                          </div>
                        )}
                      </>
                    ) : (
                      <div
                        className="text-[11px] flex items-center justify-between"
                        style={{ color: 'var(--ux-ink-3)' }}
                      >
                        <span>내국인 정규 직원</span>
                        <span className="font-mono">입사 {emp.hire_date}</span>
                      </div>
                    )}
                  </div>

                  {/* 연락처 · 주소 · 잔여연차 */}
                  <div
                    className="space-y-1 text-[11px] pt-2 border-t"
                    style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-2)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3" style={{ color: 'var(--ux-ink-3)' }} />
                        {emp.phone || '연락처 미등록'}
                      </span>
                      <span className="font-semibold tabular-nums">
                        잔여연차{' '}
                        <strong style={{ color: 'var(--ux-accent)' }}>
                          {leaveBal.remaining}
                        </strong>
                        /{leaveBal.total}일
                      </span>
                    </div>
                    <div
                      className="truncate"
                      style={{ color: 'var(--ux-ink-3)' }}
                      title={emp.address}
                    >
                      {emp.address || '주소 미등록'}
                    </div>
                  </div>
                </article>
              );
            })}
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
