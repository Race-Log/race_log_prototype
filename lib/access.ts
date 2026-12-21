export const canEdit = (
  user: { id: string; role: string },
  authorId: string,
  ownerId?: string,
) => user.id === authorId || (user.role === 'coach' && user.id === ownerId)
export function valid(
  inv?: { used: boolean; revoked: boolean; expires: Date } | null,
) {
  return !!inv && !inv.used && !inv.revoked && inv.expires > new Date()
}
