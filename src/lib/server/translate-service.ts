import type { TranslationProvider } from '@/types/chat';

/**
 * 온누리LD무역 (Onnuri LD Trading) — 양방향 실시간 무역 자동 번역 엔진
 *
 * [설계 의도]
 * 1. 바이어가 어떤 언어(태국어·스페인어·영어·인도네시아어·베트남어·아랍어 등)로 말하든
 *    실제 메시지 문자의 언어를 자동 감지(detectedLang)해 한국어(ko)로 즉시 번역합니다.
 * 2. 사무실이 한국어로 답장하면 방금 감지된 바이어의 언어(targetLang)로 자동 번역해 전송합니다.
 * 3. 엔진 우선순위:
 *    - 1순위: GEMINI_API_KEY 설정 시 Google Gemini 3.5 Flash-Lite 무역 전문 번역 (베일·보루·FOB·40ft HQ 업계 용어 최적화)
 *    - 2순위(기본 · 추가 비용 $0 · 키 불필요): Google Translate 공개 GTX → MyMemory 2중 무료 폴백
 *    - 3순위(무중단 안전장치): 모든 외부 호출이 타임아웃/실패해도 채팅 전송 자체는 100% 성공!
 */

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TIMEOUT_MS = 6500;
const TRANSLATE_TIMEOUT_MS = 4500;
const MAX_CACHE_SIZE = 1000;

export interface TranslationResult {
  detectedLang: string;
  translatedText: string | null;
  targetLang: string;
  provider: TranslationProvider;
}

declare global {
  // eslint-disable-next-line no-var
  var __balesyncTranslateCache: Map<string, TranslationResult> | undefined;
}

function getCache(): Map<string, TranslationResult> {
  if (!globalThis.__balesyncTranslateCache) {
    globalThis.__balesyncTranslateCache = new Map<string, TranslationResult>();
  }
  return globalThis.__balesyncTranslateCache;
}

function normalizeLangCode(raw: string | null | undefined): string {
  const s = (raw || '').trim();
  if (!s || s.toLowerCase() === 'auto') return 'auto';
  const low = s.toLowerCase();
  if (low === 'zh-cn' || low === 'zh-hans') return 'zh-CN';
  if (low === 'zh-tw' || low === 'zh-hant') return 'zh-TW';
  if (low === 'fil') return 'tl';
  if (low.includes('-')) return low.split('-')[0];
  return low;
}

/**
 * 빠른 로컬 문자 스크립트 휴리스틱 언어 판별 (외부 API 응답 전/실패 시 안전 보조)
 * - 태국어/한글/아랍어/키릴/일본어/중국어/스페인어 특징 문자를 0ms로 판별합니다.
 */
export function guessLanguageLocal(text: string, hintLang?: string): string {
  const clean = text.trim();
  if (!clean) return normalizeLangCode(hintLang || 'en');

  // 한글
  if (/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(clean)) return 'ko';
  // 태국어
  if (/[\u0E00-\u0E7F]/.test(clean)) return 'th';
  // 크메르어(캄보디아)
  if (/[\u1780-\u17FF]/.test(clean)) return 'km';
  // 아랍어/우르두어
  if (/[\u0600-\u06FF]/.test(clean)) return 'ar';
  // 벵골어
  if (/[\u0980-\u09FF]/.test(clean)) return 'bn';
  // 일본어 히라가나/가타카나
  if (/[\u3040-\u30FF]/.test(clean)) return 'ja';
  // 한자(중국어)
  if (/[\u4E00-\u9FFF]/.test(clean)) return 'zh-CN';
  // 키릴(러시아어)
  if (/[\u0400-\u04FF]/.test(clean)) return 'ru';
  // 베트남어 특유 성조 문자
  if (/[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(clean)) {
    return 'vi';
  }
  // 스페인어 특유 문자 또는 핵심 무역 단어
  if (
    /[ñÑ¿¡áéíóúÁÉÍÓÚ]/.test(clean) ||
    /\b(hola|precio|cotizacion|cotización|fardo|fardos|contenedor|ropa|buenos|gracias|envio|envío|quiero|necesito|cuanto|cuánto)\b/i.test(
      clean
    )
  ) {
    return 'es';
  }
  // 인도네시아/말레이어 핵심 단어
  if (/\b(harga|baju|bekas|kirim|kontainer|bal|terima kasih|berapa|selamat)\b/i.test(clean)) {
    return 'id';
  }

  const normalizedHint = normalizeLangCode(hintLang);
  if (normalizedHint && normalizedHint !== 'auto' && normalizedHint !== 'ko') {
    return normalizedHint;
  }
  return 'en';
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
}

/** 환경변수에서 Gemini 모델 ID를 안전하게 읽어옵니다 (따옴표/공백 제거 + 최신 기본값 적용). */
export function resolveGeminiModel(): string {
  const raw = (process.env.GEMINI_TRANSLATE_MODEL || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^models\//i, '');
  return raw || DEFAULT_GEMINI_MODEL;
}

/**
 * 세대별 Gemini 추론(Thinking) 최소화 설정 생성
 * - 채팅 번역은 깊은 추론보다 초저지연·정확한 JSON 출력이 중요하므로 모델 세대에 맞춰 추론을 최소화합니다.
 * - 구버전 모델에 thinkingConfig를 보내면 HTTP 400(INVALID_ARGUMENT)이 발생하므로 지원 모델만 조건부 적용합니다.
 */
export function buildGeminiThinkingConfig(
  model: string
): Record<string, unknown> | undefined {
  const lower = model.trim().toLowerCase();
  if (lower.startsWith('gemini-3')) {
    return { thinkingLevel: 'minimal' };
  }
  if (lower.startsWith('gemini-2.5')) {
    return { thinkingBudget: 0 };
  }
  return undefined;
}

/** Gemini 응답 parts 중 내부 추론(thought: true)을 제외하고 실제 출력 텍스트만 안전하게 추출합니다. */
export function extractGeminiResponseText(data: GeminiResponsePayload): string {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return '';
  return parts
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text as string)
    .join('')
    .trim();
}

async function requestGeminiGenerateContent(params: {
  apiKey: string;
  model: string;
  text: string;
  systemInstruction: string;
  thinkingConfig?: Record<string, unknown>;
}): Promise<Response> {
  const generationConfig: Record<string, unknown> = {
    temperature: 0.1,
    maxOutputTokens: 1024,
    responseMimeType: 'application/json',
  };
  if (params.thinkingConfig) {
    generationConfig.thinkingConfig = params.thinkingConfig;
  }

  // 공식 권장 헤더(x-goog-api-key)를 사용해 URL/프록시 로그에 API 키가 남지 않도록 보호합니다.
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: params.text }] }],
        systemInstruction: { parts: [{ text: params.systemInstruction }] },
        generationConfig,
      }),
    }
  );
}

/** 1순위: Google Gemini 3.5 Flash-Lite 무역 전문 번역 (GEMINI_API_KEY 설정 시 자동 활성) */
async function translateWithGemini(params: {
  text: string;
  targetLang: string;
  sourceHint?: string;
}): Promise<TranslationResult | null> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  if (!apiKey) return null;

  const model = resolveGeminiModel();
  const target = normalizeLangCode(params.targetLang);

  const systemInstruction = [
    'You are a professional bilingual trade interpreter for Onnuri LD Trading Co., Ltd., a Korean used clothing, vintage apparel, shoes/bags, and industrial wiping rags (HS 6309/6310) exporter.',
    'Translate accurately using real second-hand garment export industry terminology (e.g., 베일/마대 = compressed bale / fardo prensado / กระสอบอัด, 보루 = wiping rags / trapos industriales / ผ้าวนเช็ดเครื่องจักร, 선적/상차 = container loading, 40ft HQ, FOB/CIF).',
    'Detect the actual language of the input text as a 2-letter ISO 639-1 code (e.g. ko, en, th, es, id, vi, ar, fr, ja, zh-CN).',
    `Translate the input text naturally and politely into target language "${target}".`,
    'If the input is already in the target language, set translatedText to null.',
    'Respond ONLY with raw JSON: {"detectedLang":"<code>","translatedText":"<translation or null>"}',
  ].join(' ');

  try {
    const thinkingConfig = buildGeminiThinkingConfig(model);
    let res = await requestGeminiGenerateContent({
      apiKey,
      model,
      text: params.text,
      systemInstruction,
      thinkingConfig,
    });

    // 특정 모델/버전에서 thinkingConfig가 HTTP 400을 유발할 경우 1회 안전 재시도합니다.
    if (res.status === 400 && thinkingConfig) {
      res = await requestGeminiGenerateContent({
        apiKey,
        model,
        text: params.text,
        systemInstruction,
      });
    }

    if (!res.ok) return null;
    const data = (await res.json()) as GeminiResponsePayload;
    const rawText = extractGeminiResponseText(data);
    if (!rawText) return null;

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      detectedLang?: string;
      translatedText?: string | null;
    };

    const detected = normalizeLangCode(
      parsed.detectedLang || guessLanguageLocal(params.text, params.sourceHint)
    );
    if (detected === target) {
      return {
        detectedLang: detected,
        translatedText: null,
        targetLang: target,
        provider: 'same-lang',
      };
    }

    const translated =
      typeof parsed.translatedText === 'string' && parsed.translatedText.trim()
        ? parsed.translatedText.trim()
        : null;
    if (!translated) return null;

    return {
      detectedLang: detected,
      translatedText: translated,
      targetLang: target,
      provider: 'gemini',
    };
  } catch {
    return null;
  }
}

/** 2순위-A: 무료 Google Translate 공개 GTX 엔드포인트 (API 키 불필요, 언어 자동 감지 포함) */
async function translateWithGoogleGtx(params: {
  text: string;
  targetLang: string;
  sourceLang?: string;
}): Promise<TranslationResult | null> {
  const sl = normalizeLangCode(params.sourceLang || 'auto');
  const tl = normalizeLangCode(params.targetLang);

  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx` +
    `&sl=${encodeURIComponent(sl)}` +
    `&tl=${encodeURIComponent(tl)}` +
    `&dt=t&q=${encodeURIComponent(params.text)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; OnnuriLDChat/1.0)',
      },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as unknown;
    if (!Array.isArray(json) || !Array.isArray(json[0])) return null;

    const chunks = (json[0] as unknown[])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();

    const apiDetected = typeof json[2] === 'string' ? normalizeLangCode(json[2]) : '';
    const detected =
      apiDetected && apiDetected !== 'auto'
        ? apiDetected
        : sl !== 'auto'
          ? sl
          : guessLanguageLocal(params.text);

    if (detected === tl) {
      return {
        detectedLang: detected,
        translatedText: null,
        targetLang: tl,
        provider: 'same-lang',
      };
    }

    if (!chunks || chunks === params.text.trim()) {
      return {
        detectedLang: detected,
        translatedText: chunks || null,
        targetLang: tl,
        provider: chunks ? 'google-gtx' : 'none',
      };
    }

    return {
      detectedLang: detected,
      translatedText: chunks,
      targetLang: tl,
      provider: 'google-gtx',
    };
  } catch {
    return null;
  }
}

/** 2순위-B: 무료 MyMemory 공개 번역 API 폴백 */
async function translateWithMyMemory(params: {
  text: string;
  targetLang: string;
  sourceLang: string;
}): Promise<TranslationResult | null> {
  const sl = normalizeLangCode(params.sourceLang);
  const tl = normalizeLangCode(params.targetLang);
  if (!sl || sl === 'auto' || sl === tl) return null;

  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    params.text.slice(0, 480)
  )}&langpair=${encodeURIComponent(`${sl}|${tl}`)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    const translated = data.responseData?.translatedText?.trim();
    if (!translated || data.responseStatus === 403 || data.responseStatus === 429) {
      return null;
    }
    return {
      detectedLang: sl,
      translatedText: translated,
      targetLang: tl,
      provider: 'mymemory',
    };
  } catch {
    return null;
  }
}

/**
 * 통합 양방향 자동 번역 실행 함수
 * - 숫자·기호만 있는 짧은 메시지나 동일 언어 메시지는 불필요한 외부 API 호출을 건너뜁니다.
 * - `DISABLE_EXTERNAL_TRANSLATE=1` 환경변수 시 외부 요청 없이 로컬 휴리스틱만 반환(오프라인 테스트용).
 */
export async function translateChatText(params: {
  text: string;
  targetLang: string;
  sourceLang?: string;
  hintLang?: string;
}): Promise<TranslationResult> {
  const trimmed = params.text.trim();
  const target = normalizeLangCode(params.targetLang || 'ko');
  const explicitSource = params.sourceLang ? normalizeLangCode(params.sourceLang) : 'auto';
  const localGuess =
    explicitSource !== 'auto' ? explicitSource : guessLanguageLocal(trimmed, params.hintLang);

  // 빈 문자열 또는 숫자·이모지·기호만 있는 경우 번역 불필요
  if (!trimmed || /^[\d\s.,!?;:()\-+/#@$%^&*~`'"<>=\[\]{}|\\]+$/.test(trimmed)) {
    return {
      detectedLang: localGuess,
      translatedText: null,
      targetLang: target,
      provider: 'same-lang',
    };
  }

  // 명확히 동일 언어인 경우 (한글→ko, 태국어→th 등) 0ms 즉시 반환
  if (
    (target === 'ko' && /[\uAC00-\uD7A3]/.test(trimmed) && !/[\u0E00-\u0E7F]/.test(trimmed)) ||
    (explicitSource !== 'auto' && explicitSource === target)
  ) {
    return {
      detectedLang: target,
      translatedText: null,
      targetLang: target,
      provider: 'same-lang',
    };
  }

  const cacheKey = `${explicitSource}:${target}:${trimmed}`;
  const cache = getCache();
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  if (process.env.DISABLE_EXTERNAL_TRANSLATE === '1') {
    return {
      detectedLang: localGuess,
      translatedText: null,
      targetLang: target,
      provider: 'none',
    };
  }

  // 1순위: Gemini Flash (GEMINI_API_KEY 설정 시)
  let result = await translateWithGemini({
    text: trimmed,
    targetLang: target,
    sourceHint: params.hintLang,
  });

  // 2순위-A: 무료 Google Translate GTX
  if (!result) {
    result = await translateWithGoogleGtx({
      text: trimmed,
      targetLang: target,
      sourceLang: explicitSource,
    });
  }

  // 2순위-B: 무료 MyMemory 폴백
  if (!result) {
    result = await translateWithMyMemory({
      text: trimmed,
      targetLang: target,
      sourceLang: localGuess,
    });
  }

  // 모든 외부 엔진 실패 시 원문 전송 보장을 위한 안전 폴백
  if (!result) {
    return {
      detectedLang: localGuess,
      translatedText: null,
      targetLang: target,
      provider: 'none',
    };
  }

  // 캐시 저장 (성공 결과만)
  if (result.provider !== 'none') {
    if (cache.size >= MAX_CACHE_SIZE) {
      const oldest = cache.keys().next().value;
      if (typeof oldest === 'string') cache.delete(oldest);
    }
    cache.set(cacheKey, result);
  }

  return result;
}

/** 현재 활성화된 주 번역 엔진 상태 (관리자 화면 표시용, 비밀값 비노출) */
export function getTranslationEngineInfo(): {
  primaryEngine: 'gemini' | 'free-auto';
  geminiConfigured: boolean;
  geminiModel: string | null;
} {
  const hasGemini = Boolean((process.env.GEMINI_API_KEY || '').trim());
  return {
    primaryEngine: hasGemini ? 'gemini' : 'free-auto',
    geminiConfigured: hasGemini,
    geminiModel: hasGemini ? resolveGeminiModel() : null,
  };
}
