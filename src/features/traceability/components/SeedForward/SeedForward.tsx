import type { SeedForwardTrace } from "@/features/traceability/models/TraceCorrection";
import { FormEvent, useState } from "react";
import { Button, Input, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import FormError from "@/components/FormError/FormError";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { traceFromSeed } from "@/features/traceability/services/traceCorrectionService";
import { ORIGIN_STATE } from "@/features/traceability/utils/lotTraceText";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { date, num } from "@/utils/format";

/** Truy từ lô giống hoặc nhà cung cấp tới các lô hàu lớn lên từ đó, hóa đơn đã bán và khách: để báo khách khi giống lỗi. */
export function SeedForward() {
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const { busy, run } = useAction();
  const [term, setTerm] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<SeedForwardTrace | null>(null);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!term.trim()) { setError("Nhập mã lô giống, mã phiếu nhập hoặc tên nhà cung cấp."); return; }
    setError("");
    const found = await run(() => traceFromSeed(term));
    if (found) setResult(found);
  };

  return <>
    <form className="form card" onSubmit={(e) => void search(e)}>
      <p className="form__intro">Xem lô giống đã thành những lô hàu nào và bán cho ai, để báo khách khi giống có vấn đề.</p>
      <Input label="Lô giống hoặc nhà cung cấp" placeholder="Ví dụ: PN000123-1" value={term} maxLength={100} disabled={busy} onChange={(e) => setTerm(e.target.value)} />
      <FormError text={error} />
      <Button htmlType="submit" fullWidth size="large" loading={busy} disabled={busy}>Tìm</Button>
    </form>
    {result && !result.lots.length && <Empty icon="zi-search" title="Không tìm thấy lô hàu nào" text="Kiểm tra lại mã, hoặc giống này chưa thu hoạch, hoặc lô thuộc vùng bạn không được xem." />}
    {result?.lots.map(({ lot, invoices }) => <Section key={lot.id} title={`Lô ${lot.lotCode}`}>
      <Rows>
        <Row title={`Bè ${lot.raftCode} · vùng ${lot.zoneCode}`} meta={`Thu ngày ${date(lot.harvestDate)}`} badge={<Badge {...ORIGIN_STATE[lot.originState]} />} onClick={() => navigate(`/manage/lot-trace/${lot.id}`)} />
        {invoices.map((inv) => <Row key={inv.invoiceId} title={`${inv.invoiceCode} · ${inv.walkIn ? "Khách lẻ" : inv.customerName ?? "Khách (bạn không được xem tên)"}`}
          meta={[date(inv.invoiceDate), inv.customerPhone].filter(Boolean).join(" · ")} value={num(inv.kg, "kg")}
          onClick={can("SALES_INVOICES", "View") && (inv.walkIn || inv.customerName) ? () => navigate(`/manage/invoices/${inv.invoiceId}`) : undefined} />)}
      </Rows>
      {!invoices.length && <p className="form__hint">Lô này chưa có trên hóa đơn bán nào.</p>}
    </Section>)}
  </>;
}
