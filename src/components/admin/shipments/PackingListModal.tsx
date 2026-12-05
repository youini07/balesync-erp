'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, FileSpreadsheet, Printer, Save, X } from 'lucide-react';
import type { BaleItem, PackingListMeta, Shipment } from '@/types/balesync';

export interface PackingListModalProps {
  shipment: Shipment | null;
  sellerName: string;
  sellerAddress: string;
  itemById: Map<string, BaleItem>;
  onClose: () => void;
  onSaveMeta: (shipmentId: string, meta: PackingListMeta) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEnDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function buildDefaultPackingMeta(
  shipment: Shipment,
  sellerName: string
): PackingListMeta {
  if (shipment.packing_meta) {
    return { ...shipment.packing_meta };
  }

  const compactDate = shipment.ship_date.replace(/-/g, '');
  const buyer = shipment.buyer_name?.trim() || 'Overseas Buyer Co., Ltd.';
  const totalBales = shipment.lines.reduce((s, l) => s + l.qty, 0);

  return {
    invoice_no: `ONN-${compactDate}-${shipment.container_no ? shipment.container_no.slice(-4) : '001'}`,
    invoice_date: formatEnDate(shipment.ship_date),
    consignee_name: buyer,
    consignee_address: '',
    notify_party: 'Same as above.',
    buyer_address: '',
    departure_date: formatEnDate(shipment.ship_date),
    vessel_flight: shipment.container_no
      ? `CONTAINER: ${shipment.container_no}`
      : 'TBA',
    port_of_loading: 'BUSAN, KOREA',
    final_destination: '',
    other_references: `Country of Origin:\nRepublic of Korea${
      shipment.container_no ? `\nContainer No.: ${shipment.container_no}` : ''
    }`,
    shipping_marks: `ONNURI LD\n${buyer.split(' ')[0]?.toUpperCase() || 'BUYER'}\nBALES NO. 1-${totalBales}\nMADE IN KOREA`,
    tare_per_bale_kg: 0.5,
    measurement_cbm: '68.0 CBM (40ft HQ)',
    signed_by: sellerName,
  };
}

/**
 * KITA(한국무역협회) 공식 표준 18개 항목 영문 PACKING LIST 미리보기 · 편집 · A4 인쇄(PDF) · 엑셀 출력 모달
 * - UN Layout Key 공식 KITA 양식의 ① Seller ~ ⑱ Signed by 18개 박스 구조를 1:1 재현합니다.
 */
export function PackingListModal({
  shipment,
  sellerName,
  sellerAddress,
  itemById,
  onClose,
  onSaveMeta,
}: PackingListModalProps) {
  const [meta, setMeta] = useState<PackingListMeta | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (!shipment) {
      setMeta(null);
      return;
    }
    setMeta(buildDefaultPackingMeta(shipment, sellerName));
    setSavedFlash(false);
  }, [sellerName, shipment]);

  useEffect(() => {
    if (!shipment) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, shipment]);

  const computedLines = useMemo(() => {
    if (!shipment || !meta) {
      return {
        rows: [] as Array<{
          code: string;
          qty: number;
          desc: string;
          netKg: number;
          grossKg: number;
        }>,
        totalBales: 0,
        totalNetKg: 0,
        totalGrossKg: 0,
      };
    }

    let totalBales = 0;
    let totalNetKg = 0;
    let totalGrossKg = 0;
    const tare = Math.max(0, Number(meta.tare_per_bale_kg) || 0);

    const rows = shipment.lines.map((line) => {
      const item = itemById.get(line.item_id);
      const unitKg = item?.weight_kg ?? 0;
      const netKg = Number((line.qty * unitKg).toFixed(2));
      const grossKg = Number((netKg + line.qty * tare).toFixed(2));
      totalBales += line.qty;
      totalNetKg += netKg;
      totalGrossKg += grossKg;
      return {
        code: item?.code ?? line.item_id,
        qty: line.qty,
        desc: item
          ? `${item.name_en} [${item.code}] (${unitKg}kg/Bale)`
          : line.item_id,
        netKg,
        grossKg,
      };
    });

    return {
      rows,
      totalBales,
      totalNetKg: Number(totalNetKg.toFixed(2)),
      totalGrossKg: Number(totalGrossKg.toFixed(2)),
    };
  }, [itemById, meta, shipment]);

  if (!shipment || !meta) return null;

  const updateField = <K extends keyof PackingListMeta>(
    key: K,
    value: PackingListMeta[K]
  ) => {
    setMeta((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = () => {
    onSaveMeta(shipment.id, meta);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleExportExcel = async () => {
    onSaveMeta(shipment.id, meta);
    const { exportKitaPackingListExcel } = await import(
      '@/lib/utils/excel-export'
    );
    await exportKitaPackingListExcel({
      shipment,
      meta,
      sellerName,
      sellerAddress,
      itemById,
    });
  };

  /**
   * 순수 A4 KITA 공식 서식만 깔끔하게 인쇄 / PDF 저장되도록 전용 인쇄 창을 엽니다.
   */
  const handlePrintKitaPdf = () => {
    onSaveMeta(shipment.id, meta);
    const win = window.open('', 'KitaPackingListPrint', 'width=900,height=1150');
    if (!win) return;

    const lineRowsHtml = computedLines.rows
      .map(
        (r, idx) => `
      <tr>
        <td class="marks-col">${idx === 0 ? escapeHtml(meta.shipping_marks).replace(/\n/g, '<br/>') : ''}</td>
        <td class="pkg-col">${r.qty.toLocaleString('en-US')} Bales</td>
        <td class="desc-col">${escapeHtml(r.desc)}</td>
        <td class="num-col">${r.netKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} kgs</td>
        <td class="num-col">${r.grossKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} kgs</td>
        <td class="cbm-col">${idx === 0 ? escapeHtml(meta.measurement_cbm) : ''}</td>
      </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>PACKING LIST - ${escapeHtml(meta.invoice_no)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 14mm 14mm 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Times New Roman", Georgia, "Malgun Gothic", serif;
      color: #111;
      background: #fff;
      font-size: 11px;
      line-height: 1.4;
    }
    .sheet {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
    }
    .doc-title {
      text-align: center;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 1.5px;
      margin: 0 0 10px 0;
    }
    table.outer {
      width: 100%;
      border-collapse: collapse;
      border: 1.5px solid #000;
      table-layout: fixed;
    }
    table.outer td {
      border: 1px solid #000;
      vertical-align: top;
      padding: 6px 8px;
      word-break: break-word;
    }
    .label {
      font-size: 10px;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .val {
      font-size: 11px;
      white-space: pre-line;
    }
    .items-wrap {
      padding: 0 !important;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    table.items th {
      border-bottom: 1px solid #000;
      border-right: 1px dotted #444;
      padding: 5px 6px;
      font-size: 10px;
      font-weight: 700;
      text-align: left;
      vertical-align: top;
    }
    table.items th:last-child,
    table.items td:last-child { border-right: none; }
    table.items td {
      border: none;
      border-right: 1px dotted #666;
      padding: 4px 6px;
      font-size: 10.5px;
      vertical-align: top;
    }
    .marks-col { width: 17%; }
    .pkg-col { width: 14%; }
    .desc-col { width: 32%; }
    .num-col { width: 13%; text-align: right; font-variant-numeric: tabular-nums; }
    .cbm-col { width: 11%; text-align: right; }
    .total-row td {
      border-top: 1px solid #000 !important;
      font-weight: 700;
      padding-top: 6px;
      padding-bottom: 6px;
    }
    .slash-line {
      padding: 6px 8px;
      font-family: monospace;
      font-size: 10px;
      letter-spacing: 1px;
      overflow: hidden;
      white-space: nowrap;
    }
    .sig-row td {
      height: 76px;
    }
    .sig-box {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
    }
    .sig-name {
      font-size: 12px;
      font-weight: 700;
      margin-top: 22px;
      border-top: 1px solid #333;
      padding-top: 4px;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <h1 class="doc-title">PACKING LIST</h1>
    <table class="outer">
      <colgroup>
        <col style="width: 25%;" />
        <col style="width: 25%;" />
        <col style="width: 50%;" />
      </colgroup>
      <tr>
        <td colspan="2">
          <div class="label">① Seller</div>
          <div class="val"><strong>${escapeHtml(sellerName)}</strong>\n${escapeHtml(sellerAddress)}</div>
        </td>
        <td>
          <div class="label">⑧ Invoice No. and date</div>
          <div class="val">${escapeHtml(meta.invoice_no)} &nbsp;&nbsp; ${escapeHtml(meta.invoice_date)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2" rowspan="2">
          <div class="label">② Consignee (or For account &amp; risk of Messrs.)</div>
          <div class="val"><strong>${escapeHtml(meta.consignee_name)}</strong>${meta.consignee_address ? '\n' + escapeHtml(meta.consignee_address) : ''}</div>
          <div class="label" style="margin-top: 10px;">③ Notify Party</div>
          <div class="val">${escapeHtml(meta.notify_party || 'Same as above.')}</div>
        </td>
        <td>
          <div class="label">⑨ Buyer (if other than consignee)</div>
          <div class="val">${escapeHtml(shipment.buyer_name || meta.consignee_name)}${meta.buyer_address ? '\n' + escapeHtml(meta.buyer_address) : ''}</div>
        </td>
      </tr>
      <tr>
        <td rowspan="3">
          <div class="label">⑩ Other references</div>
          <div class="val">${escapeHtml(meta.other_references)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <div class="label">④ Departure date</div>
          <div class="val">${escapeHtml(meta.departure_date)}</div>
        </td>
      </tr>
      <tr>
        <td>
          <div class="label">⑤ Vessel/flight</div>
          <div class="val">${escapeHtml(meta.vessel_flight)}</div>
        </td>
        <td>
          <div class="label">⑥ From</div>
          <div class="val">${escapeHtml(meta.port_of_loading)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <div class="label">⑦ To</div>
          <div class="val">${escapeHtml(meta.final_destination || '-')}</div>
        </td>
        <td>
          <div class="label">Container / Shipment Ref.</div>
          <div class="val">${escapeHtml(shipment.container_no || '-')}</div>
        </td>
      </tr>
      <tr>
        <td colspan="3" class="items-wrap">
          <table class="items">
            <thead>
              <tr>
                <th class="marks-col">⑪ Shipping Marks</th>
                <th class="pkg-col">⑫ No.&amp;kind of packages</th>
                <th class="desc-col">⑬ Goods description</th>
                <th class="num-col">⑭ Quantity or net weight</th>
                <th class="num-col">⑮ Gross Weight</th>
                <th class="cbm-col">⑰ Measurement</th>
              </tr>
            </thead>
            <tbody>
              ${lineRowsHtml}
              <tr class="total-row">
                <td>TOTAL</td>
                <td>${computedLines.totalBales.toLocaleString('en-US')} Bales</td>
                <td>USED CLOTHING (${computedLines.rows.length} ITEMS)</td>
                <td class="num-col">${computedLines.totalNetKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} kgs</td>
                <td class="num-col">${computedLines.totalGrossKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} kgs</td>
                <td class="cbm-col">${escapeHtml(meta.measurement_cbm)}</td>
              </tr>
            </tbody>
          </table>
          <div class="slash-line">////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////</div>
        </td>
      </tr>
      <tr class="sig-row">
        <td colspan="2" style="border-right: 1px solid #000;"></td>
        <td>
          <div class="sig-box">
            <div class="label">Signed by ⑱</div>
            <div class="sig-name">${escapeHtml(meta.signed_by || sellerName)}</div>
          </div>
        </td>
      </tr>
    </table>
  </div>
  <script>
    window.onload = function() {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="packing-list-modal-title"
      onClick={onClose}
    >
      <div
        className="lx-card w-full max-w-[96vw] xl:max-w-7xl h-[93vh] flex flex-col overflow-hidden"
        style={{
          color: 'var(--ux-ink)',
          boxShadow: '0 28px 70px -18px var(--ux-shadow-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 헤더 */}
        <div
          className="px-4 sm:px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            borderColor: 'var(--ux-line)',
            background: 'var(--ux-surface-2)',
          }}
        >
          <div className="min-w-0">
            <h2
              id="packing-list-modal-title"
              className="text-sm sm:text-base font-extrabold truncate"
            >
              KITA 공식 표준 영문 PACKING LIST — {shipment.title}
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
              한국무역협회(UN Layout Key) 18개 표준 항목 · 왼쪽에서 무역 정보를 보완하고 우측 미리보기 그대로 A4 PDF 인쇄 또는 엑셀 출력
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSave}
              className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              {savedFlash ? (
                <>
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
                  <span>저장됨</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>서류 정보 저장</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              className="lx-btn-ghost h-8 px-3 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: 'var(--ux-mint)' }} />
              <span>영문 엑셀 (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintKitaPdf}
              className="lx-btn-primary h-8 px-3.5 inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>KITA A4 인쇄 / PDF 저장</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="lx-btn-ghost p-1.5 rounded-lg cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 본문 2컬럼: 좌측 서류 필드 입력 / 우측 KITA 원본 A4 미리보기 */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* 좌측 편집 폼 (4컬럼) */}
          <aside
            className="lg:col-span-4 border-b lg:border-b-0 lg:border-r overflow-y-auto p-4 space-y-3 text-xs"
            style={{
              borderColor: 'var(--ux-line)',
              background: 'var(--ux-surface)',
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ⑧ Invoice No.
                </label>
                <input
                  value={meta.invoice_no}
                  onChange={(e) => updateField('invoice_no', e.target.value)}
                  className="lx-input w-full h-8 px-2.5 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ⑧ Invoice Date
                </label>
                <input
                  value={meta.invoice_date}
                  onChange={(e) => updateField('invoice_date', e.target.value)}
                  className="lx-input w-full h-8 px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                ② Consignee (수하인 상호)
              </label>
              <input
                value={meta.consignee_name}
                onChange={(e) => updateField('consignee_name', e.target.value)}
                className="lx-input w-full h-8 px-2.5 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                ② Consignee 영문 주소
              </label>
              <textarea
                rows={2}
                value={meta.consignee_address}
                onChange={(e) => updateField('consignee_address', e.target.value)}
                placeholder="P.O.Box / Street, City, Country"
                className="lx-input w-full px-2.5 py-1.5 text-xs resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                ③ Notify Party (착하통지처)
              </label>
              <input
                value={meta.notify_party}
                onChange={(e) => updateField('notify_party', e.target.value)}
                placeholder="Same as above."
                className="lx-input w-full h-8 px-2.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ④ Departure Date
                </label>
                <input
                  value={meta.departure_date}
                  onChange={(e) => updateField('departure_date', e.target.value)}
                  className="lx-input w-full h-8 px-2.5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ⑤ Vessel / Flight
                </label>
                <input
                  value={meta.vessel_flight}
                  onChange={(e) => updateField('vessel_flight', e.target.value)}
                  className="lx-input w-full h-8 px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ⑥ From (선적항)
                </label>
                <input
                  value={meta.port_of_loading}
                  onChange={(e) => updateField('port_of_loading', e.target.value)}
                  className="lx-input w-full h-8 px-2.5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ⑦ To (목적항)
                </label>
                <input
                  value={meta.final_destination}
                  onChange={(e) => updateField('final_destination', e.target.value)}
                  placeholder="예: MANILA, PHILIPPINES"
                  className="lx-input w-full h-8 px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                ⑪ Shipping Marks (화인)
              </label>
              <textarea
                rows={3}
                value={meta.shipping_marks}
                onChange={(e) => updateField('shipping_marks', e.target.value)}
                className="lx-input w-full px-2.5 py-1.5 text-xs font-mono resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  베일당 포장재 중량 (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={meta.tare_per_bale_kg}
                  onChange={(e) =>
                    updateField('tare_per_bale_kg', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="lx-input w-full h-8 px-2.5 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                  ⑰ Measurement (CBM)
                </label>
                <input
                  value={meta.measurement_cbm}
                  onChange={(e) => updateField('measurement_cbm', e.target.value)}
                  placeholder="68.0 CBM"
                  className="lx-input w-full h-8 px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                ⑩ Other References (원산지/비고)
              </label>
              <textarea
                rows={2}
                value={meta.other_references}
                onChange={(e) => updateField('other_references', e.target.value)}
                className="lx-input w-full px-2.5 py-1.5 text-xs resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold" style={{ color: 'var(--ux-ink-2)' }}>
                ⑱ Signed by (서명란)
              </label>
              <input
                value={meta.signed_by}
                onChange={(e) => updateField('signed_by', e.target.value)}
                className="lx-input w-full h-8 px-2.5 text-xs"
              />
            </div>
          </aside>

          {/* 우측 KITA 공식 A4 문서 실시간 미리보기 (8컬럼 — 실제 인쇄 용지 느낌의 순백색 A4) */}
          <div
            className="lg:col-span-8 overflow-y-auto p-4 sm:p-6 flex justify-center"
            style={{ background: 'var(--ux-surface-3)' }}
          >
            <div
              className="w-full max-w-[760px] bg-white text-black p-6 sm:p-8 shadow-xl h-fit"
              style={{
                fontFamily: '"Times New Roman", Georgia, "Malgun Gothic", serif',
              }}
            >
              <h3 className="text-center text-xl font-bold tracking-widest mb-3">
                PACKING LIST
              </h3>

              <table className="w-full border-collapse border-2 border-black text-[11px] leading-snug table-fixed">
                <colgroup>
                  <col style={{ width: '25%' }} />
                  <col style={{ width: '25%' }} />
                  <col style={{ width: '50%' }} />
                </colgroup>
                <tbody>
                  <tr>
                    <td colSpan={2} className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">① Seller</div>
                      <div className="font-bold">{sellerName}</div>
                      <div className="whitespace-pre-line">{sellerAddress}</div>
                    </td>
                    <td className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">
                        ⑧ Invoice No. and date
                      </div>
                      <div>
                        {meta.invoice_no} &nbsp;&nbsp; {meta.invoice_date}
                      </div>
                    </td>
                  </tr>

                  <tr>
                    <td
                      colSpan={2}
                      rowSpan={2}
                      className="border border-black p-2 align-top"
                    >
                      <div className="font-bold text-[10px] mb-0.5">
                        ② Consignee (or For account &amp; risk of Messrs.)
                      </div>
                      <div className="font-bold">{meta.consignee_name}</div>
                      {meta.consignee_address && (
                        <div className="whitespace-pre-line">
                          {meta.consignee_address}
                        </div>
                      )}
                      <div className="font-bold text-[10px] mt-3 mb-0.5">
                        ③ Notify Party
                      </div>
                      <div className="whitespace-pre-line">
                        {meta.notify_party || 'Same as above.'}
                      </div>
                    </td>
                    <td className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">
                        ⑨ Buyer (if other than consignee)
                      </div>
                      <div>{shipment.buyer_name || meta.consignee_name}</div>
                      {meta.buyer_address && (
                        <div className="whitespace-pre-line">
                          {meta.buyer_address}
                        </div>
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td rowSpan={3} className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">
                        ⑩ Other references
                      </div>
                      <div className="whitespace-pre-line">
                        {meta.other_references}
                      </div>
                    </td>
                  </tr>

                  <tr>
                    <td colSpan={2} className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">
                        ④ Departure date
                      </div>
                      <div>{meta.departure_date}</div>
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">
                        ⑤ Vessel/flight
                      </div>
                      <div>{meta.vessel_flight}</div>
                    </td>
                    <td className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">⑥ From</div>
                      <div>{meta.port_of_loading}</div>
                    </td>
                  </tr>

                  <tr>
                    <td colSpan={2} className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">⑦ To</div>
                      <div>{meta.final_destination || '-'}</div>
                    </td>
                    <td className="border border-black p-2 align-top">
                      <div className="font-bold text-[10px] mb-0.5">
                        Container No.
                      </div>
                      <div>{shipment.container_no || '-'}</div>
                    </td>
                  </tr>

                  {/* 품목 내역 6컬럼 (⑪ ~ ⑰) */}
                  <tr>
                    <td colSpan={3} className="border border-black p-0">
                      <table className="w-full border-collapse text-[10.5px] table-fixed">
                        <thead>
                          <tr className="border-b border-black">
                            <th className="w-[17%] p-1.5 text-left border-r border-dotted border-neutral-500">
                              ⑪ Shipping Marks
                            </th>
                            <th className="w-[14%] p-1.5 text-left border-r border-dotted border-neutral-500">
                              ⑫ No.&amp;kind of packages
                            </th>
                            <th className="w-[33%] p-1.5 text-left border-r border-dotted border-neutral-500">
                              ⑬ Goods description
                            </th>
                            <th className="w-[13%] p-1.5 text-right border-r border-dotted border-neutral-500">
                              ⑭ Quantity / Net Wt
                            </th>
                            <th className="w-[12%] p-1.5 text-right border-r border-dotted border-neutral-500">
                              ⑮ Gross Weight
                            </th>
                            <th className="w-[11%] p-1.5 text-right">
                              ⑰ Measurement
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {computedLines.rows.map((r, idx) => (
                            <tr key={`${r.code}-${idx}`}>
                              <td className="p-1.5 align-top whitespace-pre-line border-r border-dotted border-neutral-400">
                                {idx === 0 ? meta.shipping_marks : ''}
                              </td>
                              <td className="p-1.5 align-top border-r border-dotted border-neutral-400">
                                {r.qty.toLocaleString('en-US')} Bales
                              </td>
                              <td className="p-1.5 align-top border-r border-dotted border-neutral-400">
                                {r.desc}
                              </td>
                              <td className="p-1.5 align-top text-right tabular-nums border-r border-dotted border-neutral-400">
                                {r.netKg.toLocaleString('en-US', {
                                  maximumFractionDigits: 2,
                                })}{' '}
                                kgs
                              </td>
                              <td className="p-1.5 align-top text-right tabular-nums border-r border-dotted border-neutral-400">
                                {r.grossKg.toLocaleString('en-US', {
                                  maximumFractionDigits: 2,
                                })}{' '}
                                kgs
                              </td>
                              <td className="p-1.5 align-top text-right">
                                {idx === 0 ? meta.measurement_cbm : ''}
                              </td>
                            </tr>
                          ))}
                          <tr className="border-t border-black font-bold">
                            <td className="p-1.5 border-r border-dotted border-neutral-400">
                              TOTAL
                            </td>
                            <td className="p-1.5 border-r border-dotted border-neutral-400">
                              {computedLines.totalBales.toLocaleString('en-US')} Bales
                            </td>
                            <td className="p-1.5 border-r border-dotted border-neutral-400">
                              USED CLOTHING ({computedLines.rows.length} ITEMS)
                            </td>
                            <td className="p-1.5 text-right tabular-nums border-r border-dotted border-neutral-400">
                              {computedLines.totalNetKg.toLocaleString('en-US', {
                                maximumFractionDigits: 2,
                              })}{' '}
                              kgs
                            </td>
                            <td className="p-1.5 text-right tabular-nums border-r border-dotted border-neutral-400">
                              {computedLines.totalGrossKg.toLocaleString('en-US', {
                                maximumFractionDigits: 2,
                              })}{' '}
                              kgs
                            </td>
                            <td className="p-1.5 text-right">
                              {meta.measurement_cbm}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <div className="px-2 py-1.5 font-mono text-[10px] tracking-widest overflow-hidden whitespace-nowrap">
                        ////////////////////////////////////////////////////////////////////////////////////////////
                      </div>
                    </td>
                  </tr>

                  {/* 서명란 ⑱ */}
                  <tr>
                    <td colSpan={2} className="border border-black h-20" />
                    <td className="border border-black p-2 align-top h-20">
                      <div className="font-bold text-[10px]">Signed by ⑱</div>
                      <div className="mt-8 pt-1 border-t border-black font-bold text-xs">
                        {meta.signed_by || sellerName}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
