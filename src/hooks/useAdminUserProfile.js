import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createQueryFetcher, createMutationFn } from './useApiCall'

// Data hooks for the Users page profile slide-over (one hook per tab).
// Backend: controllers/admin-userprofile.controller.js

const base = (userId) => ['admin', 'userProfile', String(userId)]

const q = (userId, name, path, extra = [], opts = {}) => ({
  queryKey: [...base(userId), name, ...extra],
  queryFn: createQueryFetcher(path),
  enabled: !!userId && opts.enabled !== false,
  staleTime: 30 * 1000,
  retry: 1,
})

export const useUserSummary = (userId, enabled = true) =>
  useQuery(q(userId, 'summary', `/admin/users/${userId}/profile-summary`, [], { enabled }))

export const useUserActivity = (userId, { category = 'all', days = '', limit = 40 } = {}, enabled = true) =>
  useQuery(q(
    userId,
    'activity',
    `/admin/users/${userId}/activity?category=${category}&days=${days || ''}&limit=${limit}`,
    [category, days, limit],
    { enabled },
  ))

export const useUserProperties = (userId, enabled = true) =>
  useQuery(q(userId, 'properties', `/admin/users/${userId}/properties`, [], { enabled }))

export const useUserSubscription = (userId, enabled = true) =>
  useQuery(q(userId, 'subscription', `/admin/users/${userId}/subscription`, [], { enabled }))

export const useUserConversations = (userId, enabled = true) =>
  useQuery({ ...q(userId, 'conversations', `/admin/users/${userId}/conversations`, [], { enabled }), refetchInterval: enabled ? 20000 : false })

export const useConversationMessages = (userId, chatId) =>
  useQuery({
    ...q(userId, 'thread', `/admin/chats/${chatId}/messages?page=1&limit=100`, [chatId], { enabled: !!chatId }),
    refetchInterval: chatId ? 10000 : false,
  })

export const useUserSecurity = (userId, enabled = true) =>
  useQuery(q(userId, 'security', `/admin/users/${userId}/security`, [], { enabled }))

export const useUserNotes = (userId, enabled = true) =>
  useQuery(q(userId, 'notes', `/admin/users/${userId}/notes`, [], { enabled }))

const useProfileMutation = (fn) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (_d, vars) => {
      const id = vars?.userId
      qc.invalidateQueries({ queryKey: id ? base(id) : ['admin', 'userProfile'] })
    },
  })
}

export const useAddUserNote = () =>
  useProfileMutation(({ userId, ...body }) => createMutationFn(`/admin/users/${userId}/notes`, 'POST')(body))

export const useUpdateUserNote = () =>
  useProfileMutation(({ userId, noteId, ...body }) => createMutationFn(`/admin/users/${userId}/notes/${noteId}`, 'PATCH')(body))

export const useDeleteUserNote = () =>
  useProfileMutation(({ userId, noteId }) => createMutationFn(`/admin/users/${userId}/notes/${noteId}`, 'DELETE')({}))

export const useClearLegacyNote = () =>
  useProfileMutation(({ userId }) => createMutationFn(`/admin/users/${userId}/legacy-note`, 'DELETE')({}))

export const useSendDirectMessage = () =>
  useProfileMutation(({ userId, message }) => createMutationFn(`/admin/users/${userId}/messages`, 'POST')({ message }))

export const useReplyInChat = () =>
  useProfileMutation(({ chatId, message }) => createMutationFn(`/admin/chats/${chatId}/messages`, 'POST')({ message }))

// One-recipient wrappers around the existing bulk endpoints (anyUser skips the Buy Box requirement).
export const useEmailUser = () =>
  useMutation({
    mutationFn: ({ userId, subject, message }) =>
      createMutationFn('/admin/buyboxes/email', 'POST')({ userIds: [userId], subject, message, anyUser: true }),
  })

export const useSmsUser = () =>
  useMutation({
    mutationFn: ({ userId, message }) =>
      createMutationFn('/admin/buyboxes/sms', 'POST')({ userIds: [userId], message, anyUser: true }),
  })
