import type { ProvenanceCooperative } from "@/features/traceability/models/PublicOrigin";
import { Button, Icon, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import { absoluteUrl } from "@/services/httpClient";
import { callPhone } from "@/services/zaloService";
import { date } from "@/utils/format";
import { certificationState } from "@/features/traceability/utils/provenanceText";

/**
 * Thẻ "Hợp tác xã" của trang truy xuất (BR-FARM-09): tên, năm thành lập, giới thiệu, liên hệ và chứng nhận còn hiệu lực. Trang web, thư điện tử và mạng xã hội
 * hiện bằng chữ vì Mini App không được mở trang ngoài (CLAUDE.md mục 4); số điện thoại gọi được qua Zalo.
 */
export function ProvenanceCooperativeBlock({ cooperative: c }: { cooperative: ProvenanceCooperative }) {
  const { openSnackbar } = useSnackbar();
  const call = async (phone: string) => {
    try {
      await callPhone(phone);
    } catch (err) {
      openSnackbar({ type: "error", text: err instanceof Error ? err.message : `Gọi số ${phone} nhé.` });
    }
  };
  const subtitle = [c.shortName, c.yearEstablished ? `Thành lập năm ${c.yearEstablished}` : null].filter(Boolean).join(" · ");
  const logo = absoluteUrl(c.logoUrl);

  return (
    <section className="provenance-coop" aria-labelledby="provenance-coop-name">
      <div className="card provenance-coop__intro">
        <p className="provenance-eyebrow">Đơn vị nuôi trồng</p>
        <div className="provenance-coop__name-row">
          {logo && <img className="provenance-coop__logo" src={logo} alt={`Logo ${c.fullName}`} referrerPolicy="no-referrer" />}
          <h3 id="provenance-coop-name" className="provenance-coop__name">{c.fullName}</h3>
        </div>
        {subtitle && <p className="provenance-muted">{subtitle}</p>}
        {c.introduction && <p className="provenance-coop__text">{c.introduction}</p>}
      </div>

      <Facts
        items={[
          ["Địa chỉ", c.officeAddress],
          ["Điện thoại", c.phoneNumber],
          ["Thư điện tử", c.email],
          ["Trang web", c.website],
          ["Mạng xã hội", c.socialLink],
        ]}
      />
      {c.phoneNumber && (
        <Button fullWidth size="large" variant="secondary" prefixIcon={<Icon icon="zi-call" />} onClick={() => void call(c.phoneNumber!)}>
          Gọi hợp tác xã
        </Button>
      )}

      {c.certifications.length > 0 && (
        <div className="card provenance-certs">
          <h4 className="provenance-block-title">Chứng nhận</h4>
          <ul className="provenance-certs__list">
            {c.certifications.map((cert, i) => {
              const state = certificationState(cert);
              return (
                <li key={`${cert.name}-${i}`} className="provenance-cert">
                  <div className="provenance-cert__head">
                    <strong>{cert.name}</strong>
                    <Badge text={state.text} tone={state.tone} />
                  </div>
                  <p className="provenance-muted">
                    {[cert.number ? `Số ${cert.number}` : null, cert.issuer, cert.expiryDate ? `Hết hạn ${date(cert.expiryDate)}` : null].filter(Boolean).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
