import os from 'node:os';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export interface NetworkAddressOption {
  interfaceName: string;
  address: string;
  url: string;
  isVirtual: boolean;
  priority: number;
}

const VIRTUAL_ADAPTER_PATTERN =
  /vethernet|wsl|hyper-v|docker|vmware|virtualbox|vbox|loopback|teredo|isatap|hamachi|zerotier/i;

/**
 * 사내 Wi-Fi/이더넷 실물 LAN IP가 최상단에 오도록 우선순위 점수를 계산합니다.
 */
function scoreInterface(name: string, ip: string): { isVirtual: boolean; priority: number } {
  const isVirtual = VIRTUAL_ADAPTER_PATTERN.test(name);
  let score = 0;

  if (!isVirtual) score += 100;
  if (/wi-fi|wifi|wlan|무선/i.test(name)) score += 30;
  else if (/ethernet|이더넷|en0|eth0/i.test(name)) score += 25;

  if (ip.startsWith('192.168.')) score += 40;
  else if (ip.startsWith('10.')) score += 30;
  else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) score += 20;
  else if (ip.startsWith('100.')) score += 15; // Tailscale / 사설 VPN 대역

  return { isVirtual, priority: score };
}

/**
 * PC의 실제 LAN IPv4 주소 목록을 감지해 스마트폰 QR코드 접속 URL을 자동 추천합니다.
 */
export async function GET(request: NextRequest) {
  const hostHeader = request.headers.get('host') ?? 'localhost:3000';
  const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'http';
  const protocol = forwardedProto.split(',')[0].trim() || 'http';

  const hostParts = hostHeader.split(':');
  const requestHost = hostParts[0] || 'localhost';
  const port = hostParts[1] || (protocol === 'https' ? '' : '3000');
  const portSuffix = port ? `:${port}` : '';

  const isLocalhostRequest =
    requestHost === 'localhost' ||
    requestHost === '127.0.0.1' ||
    requestHost === '::1';

  const interfaces = os.networkInterfaces();
  const candidates: NetworkAddressOption[] = [];

  for (const [ifName, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const info of addrs) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('169.254.')) continue; // 링크-로컬 자동할당 IP 제외

      const { isVirtual, priority } = scoreInterface(ifName, info.address);
      candidates.push({
        interfaceName: ifName,
        address: info.address,
        url: `${protocol}://${info.address}${portSuffix}`,
        isVirtual,
        priority,
      });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);

  // 이미 외부 도메인이나 LAN IP로 접속 중이면 해당 origin을 우선 추천
  const recommendedUrl = !isLocalhostRequest
    ? `${protocol}://${hostHeader}`
    : candidates[0]?.url ?? `http://localhost${portSuffix}`;

  return NextResponse.json({
    recommendedUrl,
    isLocalhostRequest,
    port: port || '3000',
    candidates,
  });
}
