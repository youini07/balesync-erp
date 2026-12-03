@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul
title BaleSync ERP - Dev Server (localhost:3000)

echo ============================================================================
echo   BaleSync ERP - 개발자 모드 실행기 (Developer Mode Launcher)
echo   경로 (Workspace): %CD%
echo   PC 관제 웹 (/admin) : http://localhost:3000/admin/production
echo   현장 모바일 (/field): http://localhost:3000/field
echo ============================================================================
echo.

REM 1. Node.js 런타임 설치 여부 확인 (환경 미구성 시 즉시 원인 안내)
where node >nul 2>nul
if errorlevel 1 goto :NO_NODE

REM 2. 의존성(node_modules) 미설치 시 자동 설치 수행
if exist "node_modules\" goto :CHECK_ARGS
echo [안내] node_modules 폴더가 없어 패키지 설치(npm install)를 먼저 진행합니다...
call npm install
if errorlevel 1 goto :INSTALL_FAIL

:CHECK_ARGS
REM 자체 문법/환경 검증용 플래그 (--check 전달 시 브라우저 오픈 없이 정상 검증 종료)
if /i "%~1"=="--check" goto :SELF_CHECK_OK

REM 3. 3000번 포트 중복 실행 감지 (이미 켜져 있으면 포트 밀림 없이 브라우저만 즉시 오픈)
netstat -ano | findstr /R /C:":3000 .*LISTENING" >nul 2>nul
if not errorlevel 1 goto :ALREADY_RUNNING

REM 4. 서버 기동 3초 후 기본 브라우저로 PC 관제 화면 자동 오픈 예약
echo [실행] Next.js 개발 서버(Port 3000)를 시작하고 잠시 후 브라우저를 엽니다...
echo [종료 안내] 서버를 끄려면 이 창에서 Ctrl + C 를 누르세요.
echo.
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start "" http://localhost:3000/admin/production"

call npm run dev
echo.
echo [알림] 개발 서버 프로세스가 종료되었습니다.
pause
exit /b 0

:ALREADY_RUNNING
echo [감지] 이미 3000번 포트에서 BaleSync 개발 서버가 실행 중입니다!
echo [이동] 중복 실행 대신 브라우저로 관제 화면(http://localhost:3000/admin/production)을 바로 엽니다...
start "" "http://localhost:3000/admin/production"
timeout /t 3 >nul
exit /b 0

:NO_NODE
echo [오류] Node.js가 설치되어 있지 않거나 PATH에서 찾을 수 없습니다.
echo https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행해 주세요.
echo.
pause
exit /b 1

:INSTALL_FAIL
echo [오류] npm install 패키지 설치 중 문제가 발생했습니다. 위 로그를 확인해 주세요.
echo.
pause
exit /b 1

:SELF_CHECK_OK
echo [검증 완료] start-dev.bat 경로 이동, UTF-8 인코딩 및 Node 런타임 점검 통과!
exit /b 0
