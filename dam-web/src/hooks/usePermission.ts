import { useAuthStore } from '../stores/authStore'

export function usePermission() {
  const user = useAuthStore(s => s.user)

  const isAdmin = user?.systemRole === 'SYSTEM_ADMIN'

  /**
   * Returns true if the current user can edit assets in the given group.
   * Simplified: only admins can edit. In a full implementation, group
   * membership roles (MAINTAINER / COLLABORATOR) would be checked here.
   */
  const canEdit = (_groupId?: number): boolean => {
    if (isAdmin) return true
    // TODO: check if user has MAINTAINER or COLLABORATOR role in groupId
    return false
  }

  /**
   * Returns true if the current user can delete assets in the given group.
   * Simplified: only admins can delete.
   */
  const canDelete = (_groupId?: number): boolean => {
    if (isAdmin) return true
    // TODO: check if user has MAINTAINER role in groupId
    return false
  }

  return { isAdmin, canEdit, canDelete }
}
