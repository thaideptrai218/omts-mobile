import type { FeatureKey } from "@/models/Navigation";
import { useNavigate } from "zmp-ui";

import { FEATURE_ROUTES } from "@/constants/features";

/** Mở một chức năng: có màn thật thì mở màn đó; chưa có thì mở trang giải thích. */
export function useOpenFeature() {
  const navigate = useNavigate();
  return (key: FeatureKey) => navigate(FEATURE_ROUTES[key] ?? `/feature/${key}`);
}
