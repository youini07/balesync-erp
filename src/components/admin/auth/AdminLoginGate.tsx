'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  Download,
  KeyRound,
  LogIn,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { LucianThemeToggle } from '@/components/lucian';
import { useBaleSync } from '@/lib/store/balesync-store';
import type { AdminRole } from '@/types/balesync';

/**
 * 온누리엘디 무역 — 사무실 관리자 로그인 게이트 (/admin/* 보호)
 * - 사장님(OWNER): 단가·자산금액·설정·재고 0 리셋 포함 전 권한 (초기 비밀번호 1234)
 * - 사무직원(STAFF): 생산·재고·컨테이너 출고·패킹리스트·기기·로그 관리 (초기 비밀번호 0000)
 * - 현장 작업자(/field) 및 앱 설치 센터(/download)는 별도 로그인 없이 바로 접근 가능합니다.
 */
export function AdminLoginGate() {
  const { state, loginAdmin } = useBaleSync();
  const [role, setRole] = useState<AdminRole>('OWNER');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const orgShortName = state.organization.name.split('(')[0].trim();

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
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      <div className="fixed top-4 right-4 flex items-center gap-2">
        <Link
          href="/staff"
          className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs"
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>직원 포털 (/staff)</span>
        </Link>
        <Link
          href="/field"
          className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>현장 화면 (/field)</span>
        </Link>
        <Link
          href="/download"
          className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>태블릿 앱</span>
        </Link>
        <LucianThemeToggle />
      </div>

      <div
        className="lx-card w-full max-w-md p-6 sm:p-7 space-y-5"
        style={{ boxShadow: '0 24px 60px -18px var(--ux-shadow-strong)' }}
      >
        {/* 브랜드 헤더 */}
        <div className="flex items-center gap-3">
          <span
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white"
            style={{
              background: 'var(--ux-accent)',
              boxShadow: '0 10px 24px -10px var(--ux-accent)',
            }}
          >
            <Boxes className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight truncate">
              {orgShortName} · BaleSync ERP
            </div>
            <div className="text-xs" style={{ color: 'var(--ux-ink-3)' }}>
              사무실 관제 로그인 (Office Admin Sign-In)
            </div>
          </div>
        </div>

        {/* 역할 선택 카드 */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setRole('OWNER');
              setError(null);
            }}
            className="rounded-xl p-3.5 text-left transition-all cursor-pointer"
            style={{
              background:
                role === 'OWNER' ? 'var(--ux-accent-soft)' : 'var(--ux-surface-2)',
              border:
                role === 'OWNER'
                  ? '2px solid var(--ux-accent)'
                  : '1px solid var(--ux-line)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <ShieldCheck
                className="w-4 h-4 shrink-0"
                style={{
                  color: role === 'OWNER' ? 'var(--ux-accent)' : 'var(--ux-ink-3)',
                }}
              />
              <span>사장님 (Owner)</span>
            </div>
            <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--ux-ink-3)' }}>
              전 권한 · 단가·설정·재고 리셋
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setRole('STAFF');
              setError(null);
            }}
            className="rounded-xl p-3.5 text-left transition-all cursor-pointer"
            style={{
              background:
                role === 'STAFF' ? 'var(--ux-mint-soft)' : 'var(--ux-surface-2)',
              border:
                role === 'STAFF'
                  ? '2px solid var(--ux-mint)'
                  : '1px solid var(--ux-line)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <UserCheck
                className="w-4 h-4 shrink-0"
                style={{
                  color: role === 'STAFF' ? 'var(--ux-mint)' : 'var(--ux-ink-3)',
                }}
              />
              <span>사무직원 (Staff)</span>
            </div>
            <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--ux-ink-3)' }}>
              생산·출고·패킹리스트·로그 관리
            </p>
          </button>
        </div>

        {/* 비밀번호 입력 폼 */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-login-pin"
              className="flex items-center justify-between text-xs font-bold"
              style={{ color: 'var(--ux-ink-2)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {role === 'OWNER'
                    ? '사장님 비밀번호 (Owner PIN)'
                    : '사무직원 비밀번호 (Staff PIN)'}
                </span>
              </span>
              <span className="text-[11px] font-mono" style={{ color: 'var(--ux-ink-3)' }}>
                초기값: {role === 'OWNER' ? '1234' : '0000'}
              </span>
            </label>
            <input
              id="admin-login-pin"
              type="password"
              required
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="비밀번호를 입력하세요"
              autoComplete="current-password"
              className="lx-input w-full h-11 px-3.5 text-base font-mono font-bold tracking-[0.2em]"
            />
          </div>

          {error && (
            <div
              className="rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5"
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
            className="lx-btn-primary w-full h-11 text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {role === 'OWNER'
                ? '사장님 권한으로 로그인'
                : '사무직원 권한으로 로그인'}
            </span>
          </button>
        </form>

        <p
          className="text-[11px] text-center leading-relaxed pt-1 border-t"
          style={{ borderColor: 'var(--ux-line)', color: 'var(--ux-ink-3)' }}
        >
          현장 작업자 스마트폰/태블릿은 이 로그인 없이 <strong>/field</strong>에서 6자리 기기 PIN으로 바로 입력합니다.
        </p>
      </div>
    </div>
  );
}
