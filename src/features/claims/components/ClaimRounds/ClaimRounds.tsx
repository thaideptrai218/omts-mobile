import type { QualityClaimRound } from "@/features/claims/models/QualityClaim";

import { Section } from "@/components/Section/Section";
import { dateTime } from "@/utils/format";
import { roundText } from "@/features/claims/utils/claimText";

/** Các lượt trao đổi sau khi HTX chấp nhận (BF-05.1), cũ trước mới sau, để hai bên thấy mức giảm đã đưa qua lại. Chưa có lượt nào thì không hiện. */
export function ClaimRounds({ rounds, forTrader }: { rounds: QualityClaimRound[] | null | undefined; forTrader: boolean }) {
  if (!rounds || rounds.length === 0) return null;
  return (
    <Section title="Các lần trao đổi">
      <ol className="claim-rounds">
        {rounds.map((r) => (
          <li key={r.sortOrder} className={`card claim-round${r.byTrader ? " is-trader" : ""}`}>
            <p className="claim-round__text">{roundText(r, forTrader)}</p>
            {r.note && <p className="claim-text">“{r.note}”</p>}
            <p className="claim-card__meta">{dateTime(r.at)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
