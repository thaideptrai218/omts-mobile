import type { ProvenanceProduct } from "@/features/traceability/models/PublicOrigin";

import { ProvenancePhotos } from "@/features/traceability/components/ProvenancePhotos/ProvenancePhotos";
import { shellSize } from "@/features/traceability/utils/provenanceText";

/** "Về sản phẩm": các sản phẩm của hóa đơn như danh mục giới thiệu (tên, mô tả, cỡ vỏ, ảnh), như trang web. Không có giá hay tồn kho. */
export function ProvenanceProducts({ products }: { products: ProvenanceProduct[] | null | undefined }) {
  if (!products || products.length === 0) return null;
  return (
    <section aria-labelledby="provenance-products">
      <h3 id="provenance-products" className="provenance-heading">Về sản phẩm</h3>
      <div className="provenance-list">
        {products.map((p) => {
          const size = shellSize(p);
          return (
            <article key={p.name} className="card provenance-product">
              <h4 className="provenance-lot__title">{p.name}</h4>
              {p.description && <p className="provenance-coop__text">{p.description}</p>}
              {size && (
                <dl className="lot__facts">
                  <div>
                    <dt>Cỡ vỏ</dt>
                    <dd>{size}</dd>
                  </div>
                </dl>
              )}
              <ProvenancePhotos title="Ảnh sản phẩm" photos={p.photoUrls.slice(0, 6)} alt={(i) => `Ảnh ${p.name}, ảnh ${i}`} />
            </article>
          );
        })}
      </div>
    </section>
  );
}
