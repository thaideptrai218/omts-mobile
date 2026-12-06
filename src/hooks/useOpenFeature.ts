import type { FeatureKey } from "@/models/Navigation";
import { useNavigate } from "zmp-ui";

import { FEATURE_ROUTES } from "@/constants/features";

/** Mở màn của một chức năng. */
export function useOpenFeature() {
  const navigate = useNavigate();
  return (key: FeatureKey) => navigate(FEATURE_ROUTES[key]);
}
