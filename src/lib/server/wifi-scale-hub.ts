import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { parseCi200aLine } from '@/lib/scale/ci200a-parser';
import type { WifiScaleConfig, WifiScaleTelemetry } from '@/types/balesync';

/**
 * CAS CI-200A × USR-W610 Wi-Fi 무선 저울 브릿지 허브 (선택형 옵션)
 *
 * [설계 의도]
 * 1. 완전 선택형(Optional): 기본값 `enabled: false`에서는 어떠한 네트워크 연결이나
 *    현장 팝업도 개입하지 않아, 저울 없이도 기존 수동 카운터 모드가 100% 독립 동작합니다.
 * 2. 안전한 TCP 자동 재연결: USR-W610 전원이 꺼지거나 Wi-Fi가 일시 끊겨도 서버 크래시 없이
 *    에러를 포획하고 백오프 재연결을 수행합니다.
 * 3. 영점 복귀 락(Zero-Return Lock): 한 번 계근 처리(품목 저장·쓰레기 저장·다시 채우기)가 끝나면
 *    저울이 다시 `zeroResetKg(5kg)` 이하로 비워질 때까지 중복 팝업을 원천 차단합니다.
 */

const DATA_DIR = process.env.BALESYNC_DATA_DIR?.trim() || process.cwd();
const CONFIG_FILE_PATH = path.join(DATA_DIR, '.balesync-scale-config.json');

export const DEFAULT_WIFI_SCALE_CONFIG: WifiScaleConfig = {
  enabled: false,
  host: '',
  port: 8899,
  tareKg: 0,
  minTriggerKg: 30,
  zeroResetKg: 5,
  stableHoldMs: 1200,
  autoPopup: true,
};

type ScaleListener = (telemetry: WifiScaleTelemetry) => void;

interface GlobalWifiScaleHub {
  config: WifiScaleConfig;
  telemetry: WifiScaleTelemetry;
  listeners: Set<ScaleListener>;
  socket: net.Socket | null;
  buffer: string;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  stableTimer: ReturnType<typeof setTimeout> | null;
  stableCandidateKg: number | null;
  lockedUntilZero: boolean;
  lastBroadcastAt: number;
}

declare global {
  // Next.js 핫리로드 시 중복 TCP 소켓 생성을 막기 위한 단일 허브
  // eslint-disable-next-line no-var
  var __balesyncWifiScaleHub: GlobalWifiScaleHub | undefined;
}

function loadConfigFromDisk(): WifiScaleConfig {
  try {
    if (fs.existsSync(CONFIG_FILE_PATH)) {
      const raw = fs.readFileSync(CONFIG_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<WifiScaleConfig>;
      return {
        ...DEFAULT_WIFI_SCALE_CONFIG,
        ...parsed,
        port: Number(parsed.port) || 8899,
        tareKg: Math.max(0, Number(parsed.tareKg) || 0),
        minTriggerKg: Math.max(1, Number(parsed.minTriggerKg) || 30),
        zeroResetKg: Math.max(0, Number(parsed.zeroResetKg) || 5),
        stableHoldMs: Math.max(200, Number(parsed.stableHoldMs) || 1200),
      };
    }
  } catch {
    // 손상 시 기본 비활성 설정 사용
  }
  return { ...DEFAULT_WIFI_SCALE_CONFIG };
}

function saveConfigToDisk(config: WifiScaleConfig): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${CONFIG_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8');
    fs.renameSync(tmp, CONFIG_FILE_PATH);
  } catch {
    // 읽기 전용 환경 무시
  }
}

function createInitialTelemetry(config: WifiScaleConfig): WifiScaleTelemetry {
  return {
    config,
    connectionStatus: config.enabled ? 'CONNECTING' : 'OFF',
    lastError: null,
    rawWeightKg: 0,
    netWeightKg: 0,
    stable: true,
    weightMode: 'NT',
    phase: config.enabled ? 'IDLE' : 'DISABLED',
    weighCycleId: null,
    lastRawLine: '',
    updatedAt: new Date().toISOString(),
  };
}

function getScaleHub(): GlobalWifiScaleHub {
  if (!globalThis.__balesyncWifiScaleHub) {
    const config = loadConfigFromDisk();
    globalThis.__balesyncWifiScaleHub = {
      config,
      telemetry: createInitialTelemetry(config),
      listeners: new Set<ScaleListener>(),
      socket: null,
      buffer: '',
      reconnectTimer: null,
      stableTimer: null,
      stableCandidateKg: null,
      lockedUntilZero: false,
      lastBroadcastAt: 0,
    };

    if (config.enabled && config.host.trim()) {
      connectTcpSocket(globalThis.__balesyncWifiScaleHub);
    }
  }
  return globalThis.__balesyncWifiScaleHub;
}

function broadcastTelemetry(hub: GlobalWifiScaleHub, force = false): void {
  const now = Date.now();
  // 연속 스트림(초당 10회) 시 UI 과부하를 막기 위해 일반 무게 변화는 150ms 간격으로 스로틀
  if (!force && now - hub.lastBroadcastAt < 150) {
    return;
  }
  hub.lastBroadcastAt = now;
  const snapshot: WifiScaleTelemetry = {
    ...hub.telemetry,
    config: { ...hub.config },
    updatedAt: new Date(now).toISOString(),
  };
  hub.telemetry = snapshot;

  hub.listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // 끊어진 SSE 구독 무시
    }
  });
}

function clearTimers(hub: GlobalWifiScaleHub): void {
  if (hub.reconnectTimer) {
    clearTimeout(hub.reconnectTimer);
    hub.reconnectTimer = null;
  }
  if (hub.stableTimer) {
    clearTimeout(hub.stableTimer);
    hub.stableTimer = null;
  }
}

function disconnectTcpSocket(hub: GlobalWifiScaleHub): void {
  clearTimers(hub);
  hub.buffer = '';
  if (hub.socket) {
    try {
      hub.socket.removeAllListeners();
      hub.socket.destroy();
    } catch {
      // 소켓 종료 예외 무시
    }
    hub.socket = null;
  }
}

function scheduleReconnect(hub: GlobalWifiScaleHub): void {
  if (!hub.config.enabled || !hub.config.host.trim()) return;
  if (hub.reconnectTimer) return;
  hub.reconnectTimer = setTimeout(() => {
    hub.reconnectTimer = null;
    connectTcpSocket(hub);
  }, 4000);
}

function connectTcpSocket(hub: GlobalWifiScaleHub): void {
  disconnectTcpSocket(hub);

  if (!hub.config.enabled) {
    hub.telemetry.connectionStatus = 'OFF';
    hub.telemetry.phase = 'DISABLED';
    hub.telemetry.lastError = null;
    broadcastTelemetry(hub, true);
    return;
  }

  const host = hub.config.host.trim();
  const port = hub.config.port || 8899;

  if (!host) {
    // IP가 비어 있으면 시뮬레이터/HTTP 푸시 대기 모드로 유지
    hub.telemetry.connectionStatus = 'SIMULATED';
    hub.telemetry.phase = 'IDLE';
    hub.telemetry.lastError = null;
    broadcastTelemetry(hub, true);
    return;
  }

  hub.telemetry.connectionStatus = 'CONNECTING';
  hub.telemetry.lastError = null;
  broadcastTelemetry(hub, true);

  const socket = new net.Socket();
  hub.socket = socket;
  socket.setTimeout(12_000);

  socket.on('connect', () => {
    hub.telemetry.connectionStatus = 'CONNECTED';
    hub.telemetry.lastError = null;
    if (hub.telemetry.phase === 'DISABLED') {
      hub.telemetry.phase = 'IDLE';
    }
    broadcastTelemetry(hub, true);
  });

  socket.on('data', (chunk: Buffer) => {
    hub.buffer += chunk.toString('ascii');
    const lines = hub.buffer.split(/\r\n|\n|\r/);
    hub.buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.trim()) {
        processScaleLine(hub, line, false);
      }
    }
  });

  socket.on('timeout', () => {
    hub.telemetry.connectionStatus = 'ERROR';
    hub.telemetry.lastError = `${host}:${port} 응답 시간 초과 (재연결 대기)`;
    broadcastTelemetry(hub, true);
    try {
      socket.destroy();
    } catch {
      // 무시
    }
  });

  socket.on('error', (err: Error) => {
    hub.telemetry.connectionStatus = 'ERROR';
    hub.telemetry.lastError = `${host}:${port} 연결 실패 (${err.message})`;
    broadcastTelemetry(hub, true);
  });

  socket.on('close', () => {
    if (hub.socket === socket) {
      hub.socket = null;
    }
    if (hub.config.enabled && hub.config.host.trim()) {
      if (hub.telemetry.connectionStatus !== 'ERROR') {
        hub.telemetry.connectionStatus = 'CONNECTING';
      }
      broadcastTelemetry(hub, true);
      scheduleReconnect(hub);
    }
  });

  try {
    socket.connect(port, host);
  } catch (err) {
    hub.telemetry.connectionStatus = 'ERROR';
    hub.telemetry.lastError =
      err instanceof Error ? err.message : 'TCP 연결 시작 실패';
    broadcastTelemetry(hub, true);
    scheduleReconnect(hub);
  }
}

function processScaleLine(
  hub: GlobalWifiScaleHub,
  rawLine: string,
  fromSimulatorOrHttp: boolean
): void {
  if (!hub.config.enabled) return;

  const parsed = parseCi200aLine(rawLine);
  if (!parsed) return;

  const netKg = Number(Math.max(0, parsed.weightKg - hub.config.tareKg).toFixed(1));
  const prevPhase = hub.telemetry.phase;

  hub.telemetry.rawWeightKg = parsed.weightKg;
  hub.telemetry.netWeightKg = netKg;
  hub.telemetry.stable = parsed.stable;
  hub.telemetry.weightMode = parsed.weightMode;
  hub.telemetry.lastRawLine = parsed.raw;

  if (fromSimulatorOrHttp && hub.telemetry.connectionStatus !== 'CONNECTED') {
    hub.telemetry.connectionStatus = 'SIMULATED';
    hub.telemetry.lastError = null;
  }

  // 1) 다라이를 내려 영점 복귀 기준 이하로 떨어지면 잠금 해제 및 대기 상태 복귀
  if (netKg <= hub.config.zeroResetKg) {
    if (hub.stableTimer) {
      clearTimeout(hub.stableTimer);
      hub.stableTimer = null;
    }
    hub.stableCandidateKg = null;
    hub.lockedUntilZero = false;
    hub.telemetry.phase = 'IDLE';
    hub.telemetry.weighCycleId = null;
    broadcastTelemetry(hub, prevPhase !== 'IDLE');
    return;
  }

  // 2) 방금 계근 완료 후 아직 다라이를 내리지 않은 경우 중복 팝업 원천 차단
  if (hub.lockedUntilZero) {
    hub.telemetry.phase = 'LOCKED_WAIT_ZERO';
    broadcastTelemetry(hub, prevPhase !== 'LOCKED_WAIT_ZERO');
    return;
  }

  // 3) 최소 트리거 중량 미만(예: 빈 다라이·잠깐 밟음)이면 단순 계근 중 표시만
  if (netKg < hub.config.minTriggerKg || !parsed.stable || parsed.overload) {
    if (hub.stableTimer) {
      clearTimeout(hub.stableTimer);
      hub.stableTimer = null;
    }
    hub.stableCandidateKg = null;
    hub.telemetry.phase = 'WEIGHING';
    broadcastTelemetry(hub, prevPhase !== 'WEIGHING');
    return;
  }

  // 4) 이미 분류 대기(READY) 상태이고 무게가 거의 동일(±1.5kg)하면 유지
  if (
    hub.telemetry.phase === 'READY_TO_CLASSIFY' &&
    hub.stableCandidateKg !== null &&
    Math.abs(netKg - hub.stableCandidateKg) <= 1.5
  ) {
    broadcastTelemetry(hub, false);
    return;
  }

  // 5) 시뮬레이터 즉시 트리거 또는 stableHoldMs 유지 후 READY_TO_CLASSIFY 전환
  const holdMs = fromSimulatorOrHttp ? 250 : hub.config.stableHoldMs;
  if (
    hub.stableCandidateKg === null ||
    Math.abs(netKg - hub.stableCandidateKg) > 1.0
  ) {
    hub.stableCandidateKg = netKg;
    hub.telemetry.phase = 'WEIGHING';
    if (hub.stableTimer) {
      clearTimeout(hub.stableTimer);
    }
    hub.stableTimer = setTimeout(() => {
      hub.stableTimer = null;
      if (!hub.config.enabled || hub.lockedUntilZero) return;
      if (hub.telemetry.netWeightKg >= hub.config.minTriggerKg && hub.telemetry.stable) {
        hub.telemetry.phase = 'READY_TO_CLASSIFY';
        hub.telemetry.weighCycleId = `wc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        broadcastTelemetry(hub, true);
      }
    }, holdMs);
    broadcastTelemetry(hub, prevPhase !== 'WEIGHING');
  } else {
    broadcastTelemetry(hub, false);
  }
}

// ---------------------------------------------------------------------------
// 외부 API 라우트용 Export 함수
// ---------------------------------------------------------------------------

export function getWifiScaleTelemetry(): WifiScaleTelemetry {
  return getScaleHub().telemetry;
}

export function updateWifiScaleConfig(
  patch: Partial<WifiScaleConfig>
): WifiScaleTelemetry {
  const hub = getScaleHub();
  const prevEnabled = hub.config.enabled;
  const prevHost = hub.config.host;
  const prevPort = hub.config.port;

  hub.config = {
    ...hub.config,
    ...patch,
    port: Math.max(1, Math.min(65535, Math.floor(Number(patch.port ?? hub.config.port) || 8899))),
    tareKg: Math.max(0, Number(patch.tareKg ?? hub.config.tareKg) || 0),
    minTriggerKg: Math.max(1, Number(patch.minTriggerKg ?? hub.config.minTriggerKg) || 30),
    zeroResetKg: Math.max(0, Number(patch.zeroResetKg ?? hub.config.zeroResetKg) || 5),
    stableHoldMs: Math.max(200, Math.floor(Number(patch.stableHoldMs ?? hub.config.stableHoldMs) || 1200)),
  };

  saveConfigToDisk(hub.config);
  hub.telemetry.config = { ...hub.config };

  const connectionChanged =
    prevEnabled !== hub.config.enabled ||
    prevHost !== hub.config.host ||
    prevPort !== hub.config.port;

  if (!hub.config.enabled) {
    hub.lockedUntilZero = false;
    hub.stableCandidateKg = null;
    hub.telemetry.rawWeightKg = 0;
    hub.telemetry.netWeightKg = 0;
    hub.telemetry.weighCycleId = null;
    disconnectTcpSocket(hub);
    hub.telemetry.connectionStatus = 'OFF';
    hub.telemetry.phase = 'DISABLED';
    hub.telemetry.lastError = null;
    broadcastTelemetry(hub, true);
  } else if (connectionChanged) {
    hub.lockedUntilZero = false;
    hub.stableCandidateKg = null;
    connectTcpSocket(hub);
  } else {
    broadcastTelemetry(hub, true);
  }

  return hub.telemetry;
}

/** HTTP Push 컨버터 또는 테스트 시뮬레이터로부터 계근 데이터 수신 */
export function ingestScalePacket(params: {
  raw?: string;
  weightKg?: number;
  stable?: boolean;
}): WifiScaleTelemetry {
  const hub = getScaleHub();

  // 시뮬레이터 호출 시 옵션이 꺼져 있었다면 안내 반환 없이 상태 유지
  if (!hub.config.enabled) {
    return hub.telemetry;
  }

  if (typeof params.raw === 'string' && params.raw.trim()) {
    processScaleLine(hub, params.raw, true);
    return hub.telemetry;
  }

  if (typeof params.weightKg === 'number' && Number.isFinite(params.weightKg)) {
    const status = params.stable === false ? 'US' : 'ST';
    const formatted = `${status},NT,+${params.weightKg.toFixed(1).padStart(7, '0')} kg`;
    processScaleLine(hub, formatted, true);
  }

  return hub.telemetry;
}

/**
 * 현장 작업자가 품목 저장(+1), 쓰레기 저장, 또는 다시 채우기(스킵)를 선택하면
 * 다라이를 저울에서 내릴 때까지(<= zeroResetKg) 중복 팝업을 잠급니다.
 */
export function acknowledgeWeighCycle(cycleId?: string | null): WifiScaleTelemetry {
  const hub = getScaleHub();
  if (!hub.config.enabled) return hub.telemetry;
  if (cycleId && hub.telemetry.weighCycleId && hub.telemetry.weighCycleId !== cycleId) {
    return hub.telemetry;
  }

  if (hub.stableTimer) {
    clearTimeout(hub.stableTimer);
    hub.stableTimer = null;
  }
  hub.lockedUntilZero = true;
  hub.stableCandidateKg = null;
  hub.telemetry.weighCycleId = null;
  hub.telemetry.phase =
    hub.telemetry.netWeightKg <= hub.config.zeroResetKg
      ? 'IDLE'
      : 'LOCKED_WAIT_ZERO';

  if (hub.telemetry.phase === 'IDLE') {
    hub.lockedUntilZero = false;
  }

  broadcastTelemetry(hub, true);
  return hub.telemetry;
}

export function subscribeWifiScaleEvents(listener: ScaleListener): () => void {
  const hub = getScaleHub();
  hub.listeners.add(listener);
  return () => {
    hub.listeners.delete(listener);
  };
}
