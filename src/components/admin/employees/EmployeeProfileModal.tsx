'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CreditCard,
  Globe2,
  KeyRound,
  Lock,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  BANK_OPTIONS,
  compressIdPhotoFile,
  recommendAnnualLeaveDays,
  VISA_TYPE_OPTIONS,
} from '@/lib/utils/hr-calc';
import type {
  Employee,
  EmploymentStatus,
  PayType,
  VisaType,
} from '@/types/balesync';

export interface EmployeeProfileModalProps {
  open: boolean;
  editingEmployee: Employee | null;
  isOwner: boolean;
  onClose: () => void;
  onSave: (
    payload: Omit<Employee, 'id' | 'org_id' | 'created_at' | 'updated_at'> & {
      id?: string;
    }
  ) => { ok: boolean; error?: string };
  onDelete?: (employeeId: string) => void;
}

/**
 * 직원 등록 · 수정 모달 (증명사진 자동 압축 + 인적/연락/주소 + 외국인 비자 + 급여/계좌 + 셀프 로그인 ID)
 */
export function EmployeeProfileModal({
  open,
  editingEmployee,
  isOwner,
  onClose,
  onSave,
  onDelete,
}: EmployeeProfileModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [nameKo, setNameKo] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nationality, setNationality] = useState('태국 (Thailand)');
  const [isForeigner, setIsForeigner] = useState(true);
  const [department, setDepartment] = useState('바지팀 (Pants)');
  const [position, setPosition] = useState('작업자');
  const [hireDate, setHireDate] = useState('2026-01-01');
  const [status, setStatus] = useState<EmploymentStatus>('ACTIVE');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');

  // 외국인 비자 필드
  const [visaType, setVisaType] = useState<VisaType>('E-9');
  const [arcNumber, setArcNumber] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [visaExpiry, setVisaExpiry] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [contractExpiry, setContractExpiry] = useState('');
  const [visaNote, setVisaNote] = useState('');

  // 급여 · 계좌 · 연차
  const [payType, setPayType] = useState<PayType>('HOURLY');
  const [basePayKrw, setBasePayKrw] = useState('10030');
  const [otMult, setOtMult] = useState('1.5');
  const [holMult, setHolMult] = useState('1.5');
  const [allowanceKrw, setAllowanceKrw] = useState('0');
  const [deductionKrw, setDeductionKrw] = useState('0');
  const [bankName, setBankName] = useState('하나은행');
  const [bankAccount, setBankAccount] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [annualLeaveTotal, setAnnualLeaveTotal] = useState('15');

  // 직원 셀프 포털 로그인 계정
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);

    if (editingEmployee) {
      setPhotoDataUrl(editingEmployee.photo_data_url ?? null);
      setNameKo(editingEmployee.name_ko);
      setNameEn(editingEmployee.name_en);
      setNationality(editingEmployee.nationality);
      setIsForeigner(editingEmployee.is_foreigner);
      setDepartment(editingEmployee.department);
      setPosition(editingEmployee.position);
      setHireDate(editingEmployee.hire_date);
      setStatus(editingEmployee.status);
      setPhone(editingEmployee.phone);
      setEmergencyContact(editingEmployee.emergency_contact ?? '');
      setAddress(editingEmployee.address);
      setVisaType(editingEmployee.visa_type);
      setArcNumber(editingEmployee.arc_number ?? '');
      setPassportNumber(editingEmployee.passport_number ?? '');
      setVisaExpiry(editingEmployee.visa_expiry_date ?? '');
      setPassportExpiry(editingEmployee.passport_expiry_date ?? '');
      setContractExpiry(editingEmployee.contract_expiry_date ?? '');
      setVisaNote(editingEmployee.visa_note ?? '');
      setPayType(editingEmployee.pay_type);
      setBasePayKrw(String(editingEmployee.base_pay_krw));
      setOtMult(String(editingEmployee.overtime_multiplier || 1.5));
      setHolMult(String(editingEmployee.holiday_multiplier || 1.5));
      setAllowanceKrw(String(editingEmployee.monthly_allowance_krw || 0));
      setDeductionKrw(String(editingEmployee.monthly_deduction_krw || 0));
      setBankName(editingEmployee.bank_name ?? '하나은행');
      setBankAccount(editingEmployee.bank_account ?? '');
      setBankHolder(editingEmployee.bank_holder ?? '');
      setAnnualLeaveTotal(String(editingEmployee.annual_leave_total ?? 15));
      setLoginId(editingEmployee.login_id ?? '');
      setPassword(editingEmployee.password ?? '');
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setPhotoDataUrl(null);
      setNameKo('');
      setNameEn('');
      setNationality('태국 (Thailand)');
      setIsForeigner(true);
      setDepartment('현장 작업팀 (Field)');
      setPosition('작업자');
      setHireDate(today);
      setStatus('ACTIVE');
      setPhone('');
      setEmergencyContact('');
      setAddress('');
      setVisaType('E-9');
      setArcNumber('');
      setPassportNumber('');
      setVisaExpiry('');
      setPassportExpiry('');
      setContractExpiry('');
      setVisaNote('');
      setPayType('HOURLY');
      setBasePayKrw('10030');
      setOtMult('1.5');
      setHolMult('1.5');
      setAllowanceKrw('0');
      setDeductionKrw('0');
      setBankName('하나은행');
      setBankAccount('');
      setBankHolder('');
      setAnnualLeaveTotal(String(recommendAnnualLeaveDays(today)));
      setLoginId('');
      setPassword('1234');
    }
  }, [editingEmployee, open]);

  if (!open) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressIdPhotoFile(file);
      setPhotoDataUrl(compressed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '사진 업로드 실패');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const res = onSave({
      id: editingEmployee?.id,
      login_id: loginId.trim() || undefined,
      password: password.trim() || editingEmployee?.password || '1234',
      name_ko: nameKo.trim(),
      name_en: nameEn.trim() || nameKo.trim().toUpperCase(),
      photo_data_url: photoDataUrl,
      nationality: nationality.trim() || (isForeigner ? '외국인' : '대한민국 (Korea)'),
      is_foreigner: isForeigner,
      department: department.trim() || '현장 작업팀',
      position: position.trim() || '작업자',
      hire_date: hireDate,
      status,
      phone: phone.trim(),
      emergency_contact: emergencyContact.trim() || undefined,
      address: address.trim(),
      visa_type: isForeigner ? visaType : 'NONE',
      arc_number: isForeigner ? arcNumber.trim() || undefined : undefined,
      passport_number: isForeigner ? passportNumber.trim() || undefined : undefined,
      visa_expiry_date: isForeigner ? visaExpiry || undefined : undefined,
      passport_expiry_date: isForeigner ? passportExpiry || undefined : undefined,
      contract_expiry_date: isForeigner ? contractExpiry || undefined : undefined,
      visa_note: visaNote.trim() || undefined,
      pay_type: isOwner ? payType : (editingEmployee?.pay_type ?? 'HOURLY'),
      base_pay_krw: isOwner
        ? Math.max(0, Math.round(Number(basePayKrw) || 0))
        : (editingEmployee?.base_pay_krw ?? 10030),
      overtime_multiplier: isOwner
        ? Math.max(1, Number(otMult) || 1.5)
        : (editingEmployee?.overtime_multiplier ?? 1.5),
      holiday_multiplier: isOwner
        ? Math.max(1, Number(holMult) || 1.5)
        : (editingEmployee?.holiday_multiplier ?? 1.5),
      monthly_allowance_krw: isOwner
        ? Math.max(0, Math.round(Number(allowanceKrw) || 0))
        : (editingEmployee?.monthly_allowance_krw ?? 0),
      monthly_deduction_krw: isOwner
        ? Math.max(0, Math.round(Number(deductionKrw) || 0))
        : (editingEmployee?.monthly_deduction_krw ?? 0),
      bank_name: isOwner ? bankName.trim() || undefined : editingEmployee?.bank_name,
      bank_account: isOwner
        ? bankAccount.trim() || undefined
        : editingEmployee?.bank_account,
      bank_holder: isOwner
        ? bankHolder.trim() || undefined
        : editingEmployee?.bank_holder,
      annual_leave_total: Math.max(0, Number(annualLeaveTotal) || 0),
    });

    if (!res.ok) {
      setError(res.error || '저장에 실패했습니다.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="lx-card w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        style={{
          color: 'var(--ux-ink)',
          boxShadow: '0 24px 60px -16px var(--ux-shadow-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--ux-accent-soft)', color: 'var(--ux-accent)' }}
            >
              <UserRound className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">
                {editingEmployee
                  ? `직원 상세 정보 수정 — ${editingEmployee.name_ko}`
                  : '+ 신규 직원 및 외국인 비자 등록 (Register Employee)'}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                증명사진 · 연락처/주소 · 외국인 비자 만료일 · 연차 · 급여/계좌 관리
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lx-btn-ghost p-1.5 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
            {error && (
              <div
                className="rounded-xl px-3.5 py-2.5 font-semibold flex items-center gap-2"
                style={{ background: 'var(--ux-danger-soft)', color: 'var(--ux-danger)' }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* 1. 증명사진 & 기본 인적정보 */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* 증명사진 업로더 */}
              <div className="md:col-span-3 flex flex-col items-center gap-2.5">
                <div
                  className="w-28 h-32 rounded-2xl overflow-hidden border flex items-center justify-center relative"
                  style={{
                    borderColor: 'var(--ux-line-2)',
                    background: 'var(--ux-surface-2)',
                  }}
                >
                  {photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoDataUrl}
                      alt="직원 증명사진"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserRound
                      className="w-10 h-10"
                      style={{ color: 'var(--ux-ink-3)' }}
                    />
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="lx-btn-ghost h-7 px-2.5 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>사진 등록</span>
                  </button>
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(null)}
                      className="lx-btn-ghost h-7 px-2 text-[11px] cursor-pointer"
                      style={{ color: 'var(--ux-danger)' }}
                    >
                      삭제
                    </button>
                  )}
                </div>
              </div>

              {/* 기본 인적/연락/주소 */}
              <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold">한글 이름 (Name KO) *</label>
                  <input
                    required
                    value={nameKo}
                    onChange={(e) => setNameKo(e.target.value)}
                    placeholder="예: 솜차이"
                    className="lx-input w-full h-8 px-2.5"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">영문 여권명 (Name EN)</label>
                  <input
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="SOMCHAI SUKSAWAT"
                    className="lx-input w-full h-8 px-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">국적 (Nationality)</label>
                  <input
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="태국 / 베트남 / 한국"
                    className="lx-input w-full h-8 px-2.5"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold">담당 파트 (Department)</label>
                  <input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="예: 바지팀 / 압축기 / 지게차"
                    className="lx-input w-full h-8 px-2.5"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">직책 (Position)</label>
                  <input
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="작업자 / 반장 / 사무원"
                    className="lx-input w-full h-8 px-2.5"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">재직 상태 (Status)</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EmploymentStatus)}
                    className="lx-input w-full h-8 px-2.5"
                  >
                    <option value="ACTIVE">재직중 (Active)</option>
                    <option value="ON_LEAVE">휴직 (On Leave)</option>
                    <option value="RESIGNED">퇴사 (Resigned)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold">입사일 (Hire Date)</label>
                  <input
                    type="date"
                    value={hireDate}
                    onChange={(e) => {
                      setHireDate(e.target.value);
                      if (!editingEmployee) {
                        setAnnualLeaveTotal(
                          String(recommendAnnualLeaveDays(e.target.value))
                        );
                      }
                    }}
                    className="lx-input w-full h-8 px-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">휴대폰 연락처 (Phone)</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010-0000-0000"
                    className="lx-input w-full h-8 px-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">비상연락처 (Emergency)</label>
                  <input
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="가족·지인 연락처"
                    className="lx-input w-full h-8 px-2.5"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold">거주지 주소 / 기숙사 (Address)</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="경기도 시흥시 기숙사 201호..."
                    className="lx-input w-full h-8 px-2.5"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">연간 부여 연차 (일)</label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    step="0.5"
                    value={annualLeaveTotal}
                    onChange={(e) => setAnnualLeaveTotal(e.target.value)}
                    className="lx-input w-full h-8 px-2.5 font-mono font-bold"
                  />
                </div>
              </div>
            </div>

            {/* 2. 외국인 비자 관리 섹션 */}
            <div className="lx-sub rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-xs">
                  <Globe2 className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
                  <span>외국인 비자 및 체류 만료 관리 (Foreign Worker Visa)</span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isForeigner}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIsForeigner(next);
                      if (!next) {
                        setVisaType('NONE');
                        setNationality('대한민국 (Korea)');
                      } else if (visaType === 'NONE') {
                        setVisaType('E-9');
                      }
                    }}
                  />
                  <span>외국인 직원 (Foreign Worker)</span>
                </label>
              </div>

              {isForeigner && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-bold">체류자격 / 비자 종류</label>
                    <select
                      value={visaType}
                      onChange={(e) => setVisaType(e.target.value as VisaType)}
                      className="lx-input w-full h-8 px-2.5 font-semibold"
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
                      value={arcNumber}
                      onChange={(e) => setArcNumber(e.target.value)}
                      placeholder="940512-5123456"
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">여권번호 (Passport No.)</label>
                    <input
                      value={passportNumber}
                      onChange={(e) => setPassportNumber(e.target.value)}
                      placeholder="AA8472910"
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold" style={{ color: 'var(--ux-danger)' }}>
                      비자 만료일 (Visa Expiry) *
                    </label>
                    <input
                      type="date"
                      value={visaExpiry}
                      onChange={(e) => setVisaExpiry(e.target.value)}
                      className="lx-input w-full h-8 px-2.5 font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">여권 만료일 (Passport Expiry)</label>
                    <input
                      type="date"
                      value={passportExpiry}
                      onChange={(e) => setPassportExpiry(e.target.value)}
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">근로계약 만료일 (Contract Expiry)</label>
                    <input
                      type="date"
                      value={contractExpiry}
                      onChange={(e) => setContractExpiry(e.target.value)}
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <label className="font-bold">비자 연장·출입국 특이사항 메모</label>
                    <input
                      value={visaNote}
                      onChange={(e) => setVisaNote(e.target.value)}
                      placeholder="예: 출입국사무소 연장 예약일, 고용허가서 갱신 필요 사항..."
                      className="lx-input w-full h-8 px-2.5"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 3. 급여 조건 & 급여 계좌 (사장님 OWNER 전용 보호) */}
            <div className="lx-sub rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-xs">
                  <CreditCard className="w-4 h-4" style={{ color: 'var(--ux-mint)' }} />
                  <span>급여 기준 및 급여 계좌 (Payroll &amp; Bank Account · 사장님 전용)</span>
                </div>
                {!isOwner && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold"
                    style={{ color: 'var(--ux-ink-3)' }}
                  >
                    <Lock className="w-3 h-3" />
                    사장님(Owner) 권한으로만 열람·수정 가능
                  </span>
                )}
              </div>

              {isOwner && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-bold">급여 형태 (Pay Type)</label>
                    <select
                      value={payType}
                      onChange={(e) => setPayType(e.target.value as PayType)}
                      className="lx-input w-full h-8 px-2.5 font-semibold"
                    >
                      <option value="HOURLY">시급제 (Hourly)</option>
                      <option value="DAILY">일당제 (Daily)</option>
                      <option value="MONTHLY">월급제 (Monthly)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">
                      기준 급여액 (KRW ·{' '}
                      {payType === 'HOURLY'
                        ? '시급'
                        : payType === 'DAILY'
                          ? '일당'
                          : '월급'}
                      )
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={payType === 'MONTHLY' ? 50000 : 100}
                      value={basePayKrw}
                      onChange={(e) => setBasePayKrw(e.target.value)}
                      className="lx-input w-full h-8 px-2.5 font-mono font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="space-y-1">
                      <label className="font-bold">연장 배율</label>
                      <input
                        type="number"
                        step="0.1"
                        min={1}
                        value={otMult}
                        onChange={(e) => setOtMult(e.target.value)}
                        className="lx-input w-full h-8 px-2 font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold">휴일 배율</label>
                      <input
                        type="number"
                        step="0.1"
                        min={1}
                        value={holMult}
                        onChange={(e) => setHolMult(e.target.value)}
                        className="lx-input w-full h-8 px-2 font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold">월 고정 수당 (식대 등 ₩)</label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={allowanceKrw}
                      onChange={(e) => setAllowanceKrw(e.target.value)}
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">월 고정 공제 (숙소/보험 ₩)</label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={deductionKrw}
                      onChange={(e) => setDeductionKrw(e.target.value)}
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>
                  <div />

                  <div className="space-y-1">
                    <label className="font-bold">급여 은행 (Bank)</label>
                    <select
                      value={
                        BANK_OPTIONS.includes(bankName as (typeof BANK_OPTIONS)[number])
                          ? bankName
                          : '직접입력'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '직접입력') {
                          setBankName(e.target.value);
                        }
                      }}
                      className="lx-input w-full h-8 px-2.5"
                    >
                      {BANK_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="직접입력">직접입력</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">계좌번호 (Account No.)</label>
                    <input
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value)}
                      placeholder="356-9102-8841-21"
                      className="lx-input w-full h-8 px-2.5 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">예금주명 (Account Holder)</label>
                    <input
                      value={bankHolder}
                      onChange={(e) => setBankHolder(e.target.value)}
                      placeholder="예: SOMCHAI SUKSAWAT"
                      className="lx-input w-full h-8 px-2.5"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 4. 직원 셀프 포털(/staff) 로그인 계정 */}
            <div className="lx-sub rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-extrabold text-xs">
                <KeyRound className="w-4 h-4" style={{ color: 'var(--ux-accent)' }} />
                <span>직원 셀프 포털 (/staff) 로그인 계정</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold">로그인 아이디 (영문 소문자·숫자)</label>
                  <input
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="예: somchai"
                    className="lx-input w-full h-8 px-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">비밀번호 (초기값 1234)</label>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="1234"
                    className="lx-input w-full h-8 px-2.5 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 하단 버튼 */}
          <div
            className="px-5 py-3 border-t flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'var(--ux-line)', background: 'var(--ux-surface-2)' }}
          >
            <div>
              {editingEmployee && isOwner && onDelete && (
                confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingEmployee.id);
                      onClose();
                    }}
                    className="h-8 px-3 rounded-lg text-xs font-bold text-white cursor-pointer"
                    style={{ background: 'var(--ux-danger)' }}
                  >
                    정말 삭제 확인
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs cursor-pointer"
                    style={{ color: 'var(--ux-danger)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>직원 삭제</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="lx-btn-ghost h-9 px-4 text-xs font-bold cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                className="lx-btn-primary h-9 px-4 inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>직원 정보 저장</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
