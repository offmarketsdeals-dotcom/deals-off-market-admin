import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createQueryFetcher, createMutationFn } from './useApiCall'

// Hooks for the All Properties drawer and the Sold Properties flow.
// Kept separate from useAdminQueries.js (shared with other pages).

export const useDrawerAnalytics = (propertyId, days = 7, enabled = true) =>
  useQuery({
    queryKey: ['admin', 'propertyDrawerAnalytics', propertyId, days],
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/analytics?days=${days}`),
    enabled: !!propertyId && enabled,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  })

export const useDrawerActivity = (propertyId, enabled = true) =>
  useQuery({
    queryKey: ['admin', 'propertyDrawerActivity', propertyId],
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/activity`),
    enabled: !!propertyId && enabled,
    staleTime: 60 * 1000,
    retry: 1,
  })

// Records a closed deal (status -> sold, closing price, sold date). Also edits an existing sale.
export const useRecordPropertySale = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ propertyId, ...payload }) =>
      createMutationFn(`/admin/properties/${propertyId}/sale`, 'POST')(payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'views'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] })
      if (vars?.propertyId) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'propertyDrawerActivity', vars.propertyId] })
      }
    },
  })
}

// One-to-few email / SMS from the drawer. Uses the existing admin messaging endpoints
// (anyUser lets admins reach any active account, not only buyers with a Buy Box).
export const useAdminOutreach = () =>
  useMutation({
    mutationFn: ({ channel, userIds, subject, message }) =>
      createMutationFn(channel === 'sms' ? '/admin/buyboxes/sms' : '/admin/buyboxes/email', 'POST')({
        userIds,
        subject,
        message,
        anyUser: true,
      }),
  })
