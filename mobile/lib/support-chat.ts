import type { SupportChatStatus, SupportChatThreadSummary, User } from './types'

const STAFF_ROLES = new Set(['manager', 'super_admin', 'admin', 'website_manager'])

export function isSupportStaff(user?: User | null) {
  return Boolean(user?.role && STAFF_ROLES.has(user.role))
}

export function formatSupportChatStatus(status: SupportChatStatus) {
  if (status === 'waiting_for_staff') return 'Waiting For Support'
  if (status === 'waiting_for_customer') return 'Support Replied'
  return 'Closed'
}

export function formatSupportChatTimestamp(value?: string | null) {
  if (!value) return 'Just now'
  const date = new Date(value)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function sortSupportThreads(threads: SupportChatThreadSummary[]) {
  return [...threads].sort((left, right) => {
    const statusRank = (status: SupportChatStatus) => {
      if (status === 'waiting_for_staff') return 0
      if (status === 'waiting_for_customer') return 1
      return 2
    }

    const rankDiff = statusRank(left.status) - statusRank(right.status)
    if (rankDiff !== 0) return rankDiff

    return new Date(right.lastMessageAt).getTime() - new Date(left.lastMessageAt).getTime()
  })
}
