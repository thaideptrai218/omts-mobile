import type { ProvenancePage } from "@/features/traceability/models/PublicOrigin";
import { useState } from "react";
import { Button, Icon, useSnackbar } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import { absoluteUrl } from "@/services/httpClient";
import { callPhone } from "@/services/zaloService";
import { date } from "@/utils/format";
import { ProvenanceCooperativeBlock } from "@/features/traceability/components/ProvenanceCooperativeBlock/ProvenanceCooperativeBlock";
import { ProvenanceLotCard } from "@/features/traceability/components/ProvenanceLotCard/ProvenanceLotCard";
import { ProvenanceProducts } from "@/features/traceability/components/ProvenanceProducts/ProvenanceProducts";
import { publishedProducts } from "@/features/traceability/utils/provenanceText";
import "@/features/traceability/styles/provenance.scss";

type Tab = "product" | "cooperative";

const TABS: [Tab, string][] = [
  ["product", "Sản phẩm"],
  ["cooperative", "Hợp tác xã"],
];

/**
 * Trang truy xuất nguồn gốc của một hóa đơn trên điện thoại (SCR-ORIGIN-01), cùng nội dung trang web:
 * - Đầu trang: ảnh bìa và logo HTX, tên sản phẩm, hóa đơn và ngày, dấu "Nguồn gốc đã được công bố".
 * - Thẻ "Sản phẩm": các lô của hóa đơn với hành trình, vị trí, ảnh; rồi phần giới thiệu sản phẩm. Hóa đơn hủy hoặc chưa có lô thì có lời nhắn và nút gọi HTX.
 * - Thẻ "Hợp tác xã": giới thiệu, liên hệ, chứng nhận.
 * Không có giá, số lượng hay người mua: máy chủ chỉ gửi những gì được công khai (BR-ORIGIN-01).
 */
export function ProvenanceView({ page }: { page: ProvenancePage }) {
  const [tab, setTab] = useState<Tab>("product");
  const { openSnackbar } = useSnackbar();
  const products = publishedProducts(page);
  const coop = page.cooperative;
  const cover = absoluteUrl(coop.coverPhotoUrl);
  const phone = coop.phoneNumber;

  const call = async () => {
    if (!phone) return;
    try {
      await callPhone(phone);
    } catch (err) {
      openSnackbar({ type: "error", text: err instanceof Error ? err.message : `Gọi số ${phone} nhé.` });
    }
  };

  return (
    <div className="provenance" aria-live="polite">
      <section className="card provenance-hero" aria-labelledby="provenance-title">
        {cover && <img className="provenance-hero__cover" src={cover} alt="" decoding="async" referrerPolicy="no-referrer" />}
        <div className="provenance-hero__body">
          {products.length > 0 ? (
            <p className="provenance-hero__chip">
              <Icon icon="zi-check-circle-solid" size={20} />
              Nguồn gốc đã được công bố
            </p>
          ) : (
            <p className="provenance-eyebrow">Truy xuất nguồn gốc</p>
          )}
          <h2 id="provenance-title" className="provenance-hero__title">{products.length > 0 ? products.join(", ") : coop.fullName}</h2>
          {products.length > 0 && <p className="provenance-hero__coop">{coop.fullName}</p>}
          {page.invoice && (
            <p className="provenance-muted">
              Hóa đơn {page.invoice.code} · ngày {date(page.invoice.date)}
            </p>
          )}
          <p className="provenance-muted">Trang này chỉ cho biết nguồn gốc của hàu trong hóa đơn; không có giá, số lượng hay thông tin người mua.</p>
        </div>
      </section>

      <Chips options={TABS} value={tab} onChange={setTab} />

      {tab === "cooperative" ? (
        <ProvenanceCooperativeBlock cooperative={coop} />
      ) : page.status === "Ok" ? (
        <>
          <section aria-labelledby="provenance-lots">
            <h3 id="provenance-lots" className="provenance-heading">
              Lô thu hoạch của hóa đơn <span className="provenance-muted">({page.lots.length})</span>
            </h3>
            <div className="provenance-list">
              {page.lots.map((lot) => <ProvenanceLotCard key={lot.lotCode} lot={lot} />)}
            </div>
          </section>
          <ProvenanceProducts products={page.productDetails} />
        </>
      ) : (
        <section className="card provenance-notice" aria-labelledby="provenance-notice">
          <h3 id="provenance-notice" className="provenance-lot__title">
            {page.status === "Cancelled" ? "Hóa đơn đã hủy" : "Chưa có thông tin nguồn gốc để hiển thị"}
          </h3>
          {page.message && <p>{page.message}</p>}
          {phone && (
            <Button fullWidth size="large" variant="secondary" prefixIcon={<Icon icon="zi-call" />} onClick={() => void call()}>
              Gọi hợp tác xã
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
