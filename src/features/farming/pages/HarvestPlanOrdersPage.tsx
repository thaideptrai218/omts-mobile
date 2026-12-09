import type { EligibleRaft, HarvestPlan, HarvestPlanLineDraft, HarvestPlanOrderDraft, OrderForPlan } from "@/features/farming/models/HarvestPlan";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, useLocation, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { HarvestLineEditor } from "@/features/farming/components/HarvestLineEditor/HarvestLineEditor";
import { HarvestOrderList } from "@/features/farming/components/HarvestOrderList/HarvestOrderList";
import { eligibleRafts, getHarvestPlan, PLAN_STATUS, orderForPlan, planOrderNeeds, raftFitsOrder, updateHarvestPlan, vnDayTime } from "@/features/farming/services/harvestPlanService";
import { attachRefusal, gapLabel, gapText, mergeNeeds, needText, planProvided, shortages, suggestedCages } from "@/features/farming/utils/harvestNeeds";
import { lineLabel, newHarvestLineDraft } from "@/features/farming/utils/harvestPlanText";
import { addToTripBody, lineTakesCages, plannedWith, tripChanges, tripError, tripOpenLines } from "@/features/farming/utils/harvestTrip";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num, parseNumber } from "@/utils/format";

const TITLE = "Gắn thêm đơn";

/**
 * Gắn thêm đơn vào kế hoạch thu hoạch đang mở, kể cả lúc đang đi thu (chốt 03/12/2026): cần thu tính lại theo tổng các đơn, chỉ tăng phần còn thiếu ở bè chưa ghi lô hoặc thêm bè khác;
 * kế hoạch đang dư lồng thì gắn đơn mà không thêm lồng. Không gắn được thì nói lý do và lập kế hoạch mới với người phụ trách khác. Mở từ trang kế hoạch, hoặc từ lập kế hoạch cho
 * một đơn (`?order=`). Không đổi giờ, bè hay người của kế hoạch. Chỉ Chủ HTX; backend kiểm tra lại.
 */
export default function HarvestPlanOrdersPage() {
  const { id = "" } = useParams();
  const asked = new URLSearchParams(useLocation().search).get("order") ?? "";
  const permissions = useAtomValue(permissionsAtom);
  if (!permissions) return <ManagePage title={TITLE}><PermissionsPending /></ManagePage>;
  if (!permissions.isCooperativeOwner) return <ManagePage title={TITLE}><Empty icon="zi-lock" title="Chỉ Chủ HTX gắn đơn vào kế hoạch thu hoạch" /></ManagePage>;
  return <OrdersLoader planId={id} asked={asked} />;
}

function OrdersLoader({ planId, asked }: { planId: string; asked: string }) {
  const plan = useLoad(() => getHarvestPlan(planId), [planId]);
  const start = useLoad(() => Promise.all([eligibleRafts(), Promise.all(asked.split(",").filter(Boolean).map(orderForPlan))]), [asked]);
  return (
    <ManagePage title={TITLE}>
      <Loadable data={plan.data} error={plan.error} reload={() => void plan.reload()}>
        {(p) => (
          <Loadable data={start.data} error={start.error} reload={() => void start.reload()}>
            {([{ rafts }, orders]) => <OrdersForm plan={p} reload={() => void plan.reload()} rafts={rafts} orders={orders} asked={asked} />}
          </Loadable>
        )}
      </Loadable>
    </ManagePage>
  );
}

function OrdersForm({ plan, reload, rafts, orders, asked }: { plan: HarvestPlan; reload: () => void; rafts: EligibleRaft[]; orders: OrderForPlan[]; asked: string }) {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const needs = useLoad(() => planOrderNeeds(plan), [plan.id, plan.rowVersion]);
  // Đơn vừa được gắn vào kế hoạch khác ở máy khác thì không gắn vào đây được nữa.
  const elsewhere = orders.filter((o) => o.planId !== null && o.planId !== plan.id);
  const [drafts, setDrafts] = useState<HarvestPlanOrderDraft[]>(() => orders.filter((o) => !elsewhere.includes(o)).map((o) => o.draft));
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<HarvestPlanLineDraft[]>([]);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);

  const orderIds = drafts.map((d) => d.salesOrder.id);
  const codes = drafts.map((d) => d.salesOrder.code).join(", ");
  const newNeeds = mergeNeeds(drafts);
  // Có đơn đã hoàn thành thì không biết tổng cần của kế hoạch: chỉ tính phần của đơn mới.
  const total = needs.data && needs.data.closed.length === 0 ? mergeNeeds([...needs.data.drafts, ...drafts]) : null;
  const shown = total ?? newNeeds;
  const short = needs.data ? shortages(plan, total, newNeeds) : new Map<string, number>();
  const productIds = shown.map((n) => n.productId);
  const open = tripOpenLines(plan, productIds);
  const closed = plan.lines.filter((l) => !open.includes(l));
  // Bè đã có trong kế hoạch thì tăng lồng ở dòng của bè; hai dòng cùng một bè chưa được thử ở backend nên chỉ thêm bè khác.
  const options = rafts.filter((r) => raftFitsOrder(r, productIds) && !plan.lines.some((l) => l.raftId === r.raftId));
  const raftOf = (raftId: string) => rafts.find((r) => r.raftId === raftId);
  const rows = [
    ...open.map((l) => ({ key: l.id, productId: l.expectedProduct?.id ?? null, typed: typed[l.id] ?? null, suggest: l.expectedCageCount !== null })),
    ...added.map((l) => ({ key: l.key, productId: raftOf(l.raftId)?.product?.id ?? null, typed: l.typed ? l.cages : null, suggest: true })),
  ];
  const cages = suggestedCages(rows, short);
  const newLines = added.map((l) => ({ ...l, cages: cages[l.key] }));
  const addedOf = (productId: string) => rows.filter((r) => r.productId === productId).reduce((sum, r) => sum + (parseNumber(cages[r.key]) ?? 0), 0);
  const leftOf = (productId: string) => (short.has(productId) ? short.get(productId)! - addedOf(productId) : null);
  const refusal = attachRefusal(plan, needs.data ? newNeeds : [], short, options.map((r) => r.product?.id ?? null));
  const leads = [...new Set(plan.lines.flatMap((l) => (l.workPlan?.responsible && l.state === "Open" ? [l.workPlan.responsible.name] : [])))];

  const changeLine = (key: string, patch: Partial<HarvestPlanLineDraft>) => {
    setAdded((current) => current.map((l) => (l.key === key ? { ...l, ...patch, typed: l.typed || patch.cages !== undefined } : l)));
    setError("");
  };
  const newPlan = () => navigate(`/manage/harvest-plans/new?order=${orderIds.join(",")}&from=${plan.id}`, { replace: true });
  const openPlan = () => (asked ? navigate(`/manage/harvest-plans/${plan.id}`, { replace: true }) : navigate(-1));

  const ask = () => {
    const problem = tripError(plan, orderIds, open, cages, newLines);
    setError(problem);
    if (!problem) setAsking(true);
  };

  const save = async () => {
    const saved = await run(
      () => updateHarvestPlan(plan.id, addToTripBody(plan, drafts.map((d) => d.salesOrder), open, cages, newLines)),
      `Đã gắn đơn ${codes} vào kế hoạch ${plan.code}.${newLines.length > 0 ? " Mời người và chốt người cho bè mới." : ""}`,
    );
    setAsking(false);
    if (saved) openPlan();
    // Lỗi thường là kế hoạch vừa được sửa hoặc bè vừa ghi lô: đọc lại, số đã gõ còn nguyên.
    else reload();
  };

  // Mạng đứt sau khi server đã lưu, hoặc đơn được gắn ở máy khác: không gửi lần nữa, kẻo cộng lồng hai lần.
  if (orderIds.length > 0 && orderIds.every((orderId) => plan.orders.some((o) => o.id === orderId))) {
    return (
      <div className="form block">
        <p className="form__intro">Đơn {codes} đã ở trong kế hoạch {plan.code}. Mở kế hoạch để xem số lồng và mời người.</p>
        <Button fullWidth size="large" onClick={openPlan}>
          Mở kế hoạch {plan.code}
        </Button>
      </div>
    );
  }

  const changes = tripChanges(open, cages, newLines, (raftId) => raftOf(raftId)?.raftCode ?? "");
  const lacking = shown.filter((n) => (leftOf(n.productId) ?? 0) > 0).map((n) => `${n.productName} ${gapText(leftOf(n.productId)!)}`);

  return (
    <>
      <Facts
        items={[
          ["Kế hoạch", plan.code],
          ["Thu lúc", dateTime(plan.plannedAt)],
          ["Đơn đang có", plan.orders.map((o) => (o.customer ? `${o.code} · ${o.customer.name}` : o.code)).join(", ") || null],
          ["Người phụ trách", leads.join(", ") || null],
        ]}
      />

      <Section title="Đơn gắn thêm">
        {elsewhere.map((o) => (
          <p key={o.draft.salesOrder.id} className="form__hint">Đơn {o.draft.salesOrder.code} đã có kế hoạch {o.planCode}.</p>
        ))}
        <HarvestOrderList
          drafts={drafts}
          exceptIds={plan.orders.map((o) => o.id)}
          busy={busy}
          onAdd={(draft) => {
            setDrafts((current) => [...current, draft]);
            setError("");
          }}
          onRemove={(orderId) => {
            setDrafts((current) => current.filter((d) => d.salesOrder.id !== orderId));
            setError("");
          }}
        />
      </Section>

      {refusal && (
        <div className="card form" role="status">
          <div><Badge text="Không gắn được" tone="warning" /></div>
          <p>{refusal}</p>
          <p className="form__hint">Lập kế hoạch mới cho đơn và chọn người phụ trách khác.</p>
        </div>
      )}

      {drafts.length > 0 && !refusal && (
        <Loadable data={needs.data} error={needs.error} reload={() => void needs.reload()}>
          {({ closed: closedOrders }) => (
            <>
              <Section title="Số lồng cần thu">
                <div className="card form" role="status">
                  {shown.map((need) => {
                    const provided = planProvided(plan, need.productId);
                    const left = leftOf(need.productId);
                    const gap = left !== null ? gapLabel(left) : null;
                    return (
                      <div key={need.productId}>
                        <p className="block__title">{total ? "Tổng các đơn: " : "Đơn mới: "}{needText(need)}</p>
                        <p>
                          {total && `Kế hoạch đang có ${num(provided.total, "lồng")}${provided.harvested > 0 ? ` (đã thu ${num(provided.harvested)})` : ""} · `}
                          Thu thêm {num(addedOf(need.productId), "lồng")}
                        </p>
                        {gap && <Badge text={gap.text} tone={gap.tone} />}
                        {provided.unknown && <p className="form__hint">Có bè chưa ghi số lồng dự kiến nên chưa biết còn thiếu bao nhiêu.</p>}
                      </div>
                    );
                  })}
                  {closedOrders.length > 0 && <p className="form__hint">Đơn {closedOrders.join(", ")} đã hoàn thành nên không tính được tổng: gợi ý theo đủ số lồng của đơn mới.</p>}
                </div>
              </Section>

              <Section title="Thu thêm ở bè của kế hoạch">
                <div className="form">
                  <p className="form__hint">
                    Số lồng của lô bị khóa ngay khi ghi nhận thu. {plan.statusId === PLAN_STATUS.draft
                      ? "Kế hoạch còn là phiếu tạm nên người phụ trách chưa được báo; chốt kế hoạch thì mới báo."
                      : `Gắn xong, ${leads.length > 0 ? leads.join(", ") : "người phụ trách"} được báo để thu đủ.`}
                  </p>
                  {open.map((line) => {
                    const text = cages[line.id];
                    const next = plannedWith(line, text);
                    return (
                      <div key={line.id} className="card form">
                        <p className="block__title">Bè {line.raftCode} · vùng {line.zone.code}</p>
                        <p className="form__hint">
                          {[line.expectedProduct?.name, line.expectedCageCount !== null ? `đang dự kiến ${num(line.expectedCageCount, "lồng")}` : "chưa ghi số lồng dự kiến"].filter(Boolean).join(" · ")}
                        </p>
                        <NumberInput
                          label={line.expectedCageCount === null ? "Tổng số lồng dự kiến (mọi đơn)" : "Số lồng thu thêm"}
                          decimal
                          value={text}
                          disabled={busy}
                          onChange={(value) => {
                            setTyped((current) => ({ ...current, [line.id]: value }));
                            setError("");
                          }}
                          helperText={text.trim() && next !== null ? `Bè sẽ dự kiến thu ${num(next, "lồng")}.` : "Để trống nếu không thu thêm ở bè này. 0,5 là nửa lồng."}
                        />
                      </div>
                    );
                  })}
                  {closed.map((line) => (
                    <div key={line.id} className="card form">
                      <p className="block__title">Bè {line.raftCode} · vùng {line.zone.code}</p>
                      <div><Badge text={line.locked || line.state !== "Open" ? lineLabel(line).text : lineTakesCages(line) ? "Không nuôi sản phẩm các đơn cần" : "Đã xong lịch làm"} tone="neutral" /></div>
                      {line.locked && <p className="form__hint">Bè đã ghi lô hoặc đã bỏ luống nên không sửa số lồng được.</p>}
                    </div>
                  ))}
                </div>
              </Section>

              <Section title="Thêm bè khác">
                <div className="form">
                  <p className="form__hint">Bè mới có lịch riêng: mời đủ người rồi chốt người trước khi ghi nhận thu. Người đã có việc ở bè khác cùng giờ có thể không xếp vào được.</p>
                  {newLines.map((line, i) => (
                    <HarvestLineEditor
                      key={line.key}
                      title={`Bè thêm ${i + 1}`}
                      line={line}
                      raft={raftOf(line.raftId)}
                      day={vnDayTime(plan.plannedAt).day}
                      busy={busy}
                      options={options}
                      taken={added.filter((l) => l.key !== line.key).map((l) => l.raftId)}
                      onPick={(raftId) => changeLine(line.key, { raftId, responsible: raftOf(raftId)?.zone.id === raftOf(line.raftId)?.zone.id ? line.responsible : "" })}
                      onChange={(patch) => changeLine(line.key, patch)}
                      onRemove={() => {
                        setAdded((current) => current.filter((l) => l.key !== line.key));
                        setError("");
                      }}
                    />
                  ))}
                  {options.length === 0 ? (
                    <p className="form__hint">Không còn bè nào khác nuôi sản phẩm các đơn cần mà thu được.</p>
                  ) : (
                    <Button fullWidth size="large" variant="secondary" disabled={busy || options.length <= added.length} onClick={() => setAdded((current) => [...current, newHarvestLineDraft()])}>
                      Thêm bè
                    </Button>
                  )}
                </div>
              </Section>
              <p className="form__hint">Đơn từ yêu cầu mua: gắn vào kế hoạch xong mới nhận đơn, và cần mọi bè của kế hoạch đủ người. Thu xong, tạo phiếu cân cho đơn trên lô ở "Cân tại cảng".</p>
            </>
          )}
        </Loadable>
      )}

      <div className="form block">
        <FormError text={error} />
        {!refusal && (
          <Button fullWidth size="large" disabled={busy || needs.data === null} onClick={ask}>
            Gắn vào kế hoạch
          </Button>
        )}
        {drafts.length > 0 && (
          <Button fullWidth size="large" variant={refusal ? "primary" : "secondary"} disabled={busy} onClick={newPlan}>
            Lập kế hoạch mới, chọn người phụ trách khác
          </Button>
        )}
        {asked && (
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/harvest-plans/new?order=${asked}`, { replace: true })}>
            Chọn chuyến khác
          </Button>
        )}
      </div>

      <ConfirmSheet
        visible={asking}
        title={`Gắn đơn vào kế hoạch ${plan.code}?`}
        message={[
          `Gắn đơn ${codes}.`,
          changes.length > 0 ? `${changes.join("; ")}. Phần thêm được ghi vào ghi chú của bè.` : "Số lồng của các bè không đổi.",
          lacking.length > 0 ? `Vẫn còn ${lacking.join(", ")}.` : "",
        ].filter(Boolean).join(" ")}
        confirmText="Gắn đơn"
        busy={busy}
        onClose={() => setAsking(false)}
        onConfirm={() => void save()}
      />
    </>
  );
}
