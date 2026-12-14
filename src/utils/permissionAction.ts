import type { MyPermissions } from "@/features/auth/models/Permissions";

const GRANT_ACTION = { View: "canView", Create: "canCreate", Edit: "canEdit", Delete: "canDelete" } as const;

/** Khi đã biết vùng, kiểm đúng thao tác của vai trò trong vùng đó (FARM-05, BR-FARM-08). */
export function hasPermissionAction(
  permissions: MyPermissions | null, code: string, action: keyof typeof GRANT_ACTION, zoneId?: string | null,
): boolean {
  if (!permissions) return false;
  if (permissions.isCooperativeOwner) return true;
  if (zoneId) {
    return permissions.grants.some(g => (g.allZones || g.zoneId === zoneId)
      && g.permissions.some(p => p.functionCode === code && p[GRANT_ACTION[action]]));
  }
  return permissions.functions.some(f => f.function === code && f.actions.includes(action));
}
