'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  KeyRound,
  LogIn,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { OnnuriBrandMark } from '@/components/brand/OnnuriBrandMark';
import { LucianThemeToggle } from '@/components/lucian';
import { useBaleSync } from '@/lib/store/balesync-store';
import type { AdminRole } from '@/types/balesync';

/**
 * 온누리엘디 무역 (Onnuri LD Trading) — 사내 전용 관리자 로그인 게이트
 * - 불필요한 장식을 배제하고 기업 전용 업무 포털에 맞는 정갈한 구조로 설계했습니다.
 */
export function AdminLoginGate() {
  const { state, loginAdmin } = useBaleSync();
  const [role, setRole] = useState<AdminRole>('OWNER');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const orgShortName =
    state.organization.name.split('(')[0].trim() || '온누리엘디 무역';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginAdmin(role, pin);
    if (!res.ok) {
      setError(res.error || '비밀번호가 올바르지 않습니다.');
      setPin('');
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between p-4 sm:p-6"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {/* 상단 최소 유틸 바 */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <OnnuriBrandMark size="sm" />
          <span className="text-xs font-bold tracking-tight">{orgShortName}</span>
          <span
            className="hidden sm:inline text-[11px] font-medium"
            style={{ color: 'var(--ux-ink-3)' }}
          >
            ONNURI LD TRADING CO., LTD.
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/staff"
            className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs"
          >
            <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
            <span>직원 앱</span>
          </Link>
          <Link
            href="/field"
            className="lx-btn-ghost h-8 px-2.5 inline-flex items-center gap-1 text-xs"
          >
            <Smartphone className="w-3.5 h-3.5" style={{ color: 'var(--ux-accent)' }} />
            <span>현장 카운터</span>
          </Link>
          <Link
            href="/download"
            className="lx-btn-ghost h-8 px-2.5 hidden sm:inline-flex items-center gap-1 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>태블릿 APK</span>
          </Link>
          <LucianThemeToggle />
        </div>
      </header>

      {/* 중앙 기업 전용 로그인 카드 */}
      <main className="w-full max-w-[420px] mx-auto my-8">
        <div className="lx-card p-6 sm:p-7 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <OnnuriBrandMark size="lg" />
              <span
                className="text-[10.5px] font-mono font-semibold tracking-wider uppercase px-2 py-0.5 rounded border"
                style={{
                  borderColor: 'var(--ux-line-2)',
                  color: 'var(--ux-ink-3)',
                }}
              >
                PRIVATE ERP
              </span>
            </div>

            <div>
              <h1 className="text-xl font-extrabold tracking-tight">
                {orgShortName}
              </h1>
              <p className="text-xs mt-1" style={{ color: 'var(--ux-ink-3)' }}>
                온누리엘디 무역 사내 전용 통합 관제 (Office Admin Sign-In)
              </p>
            </div>
          </div>

          {/* 역할 전환 세그먼트 */}
          <div
            className="grid grid-cols-2 p-1 rounded-[10px] gap-1"
            style={{
              background: 'var(--ux-surface-2)',
              border: '1px solid var(--ux-line)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setRole('OWNER');
                setError(null);
              }}
              className="rounded-[7px] px-3 py-2 text-left transition-all cursor-pointer"
              style={{
                background: role === 'OWNER' ? 'var(--ux-surface)' : 'transparent',
                boxShadow:
                  role === 'OWNER' ? '0 1px 3px var(--ux-shadow-strong)' : 'none',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <ShieldCheck
                  className="w-3.5 h-3.5 shrink-0"
                  style={{
                    color: role === 'OWNER' ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                  }}
                />
                <span>대표 / 관리자 (Owner)</span>
              </div>
              <p
                className="text-[10.5px] mt-0.5 truncate"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                급여 · 단가 · 설정 전 권한
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setRole('STAFF');
                setError(null);
              }}
              className="rounded-[7px] px-3 py-2 text-left transition-all cursor-pointer"
              style={{
                background: role === 'STAFF' ? 'var(--ux-surface)' : 'transparent',
                boxShadow:
                  role === 'STAFF' ? '0 1px 3px var(--ux-shadow-strong)' : 'none',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <UserCheck
                  className="w-3.5 h-3.5 shrink-0"
                  style={{
                    color: role === 'STAFF' ? 'var(--ux-mint)' : 'var(--ux-ink-3)',
                  }}
                />
                <span>사무직원 (Staff)</span>
              </div>
              <p
                className="text-[10.5px] mt-0.5 truncate"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                일정 · 생산 · 출고 · 근태
              </p>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-login-pin"
                className="flex items-center justify-between text-xs font-semibold"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {role === 'OWNER'
                      ? '대표 비밀번호 (Owner PIN)'
                      : '사무직원 비밀번호 (Staff PIN)'}
                  </span>
                </span>
                <span
                  className="text-[11px] font-mono"
                  style={{ color: 'var(--ux-ink-3)' }}
                >
                  초기값 {role === 'OWNER' ? '1234' : '0000'}
                </span>
              </label>
              <input
                id="admin-login-pin"
                type="password"
                required
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="비밀번호 입력"
                autoComplete="current-password"
                className="lx-input w-full h-11 px-3.5 text-base font-mono font-bold tracking-[0.22em]"
              />
            </div>

            {error && (
              <div
                className="rounded-lg px-3 py-2 text-xs font-semibold flex items-center gap-1.5"
                style={{
                  background: 'var(--ux-danger-soft)',
                  color: 'var(--ux-danger)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!pin.trim()}
              className="lx-btn-primary w-full h-10 text-sm inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {role === 'OWNER' ? '대표 계정으로 접속' : '사무직원 계정으로 접속'}
              </span>
            </button>
          </form>

          <div
            className="pt-3 border-t flex items-center justify-between text-[11px]"
            style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-3)' }}
          >
            <span>현장 작업자 · 직원 셀프 접속</span>
            <div className="flex items-center gap-3 font-semibold">
              <Link
                href="/staff"
                className="inline-flex items-center gap-0.5 hover:underline"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                <span>직원 앱</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
              <Link
                href="/field"
                className="inline-flex items-center gap-0.5 hover:underline"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                <span>현장 /field</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer
        className="text-center text-[11px]"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        © Onnuri LD Trading Co., Ltd. · 온누리엘디 무역 사내 전용 시스템
      </footer>
    </div>
  );
}
