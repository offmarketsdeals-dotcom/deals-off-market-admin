import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { createQueryFetcher, createMutationFn } from './useApiCall';

// Query keys for consistent caching
export const adminQueryKeys = {
  users: (page, limit) => ['admin', 'users', page, limit],
  userDetails: (userId) => ['admin', 'userDetails', userId],
  properties: (page, limit) => ['admin', 'properties', page, limit],
  property: (propertyId) => ['admin', 'property', propertyId],
  propertyInsights: (propertyId) => ['admin', 'propertyInsights', propertyId],
  propertyViewers: (propertyId) => ['admin', 'propertyViewers', propertyId],
  propertySaves: (propertyId) => ['admin', 'propertySaves', propertyId],
  propertyQuestions: (propertyId) => ['admin', 'propertyQuestions', propertyId],
  propertyOffers: (propertyId) => ['admin', 'propertyOffers', propertyId],
  viewsOverview: (page, limit) => ['admin', 'views', page, limit],
  controlCenter: (range) => (range ? ['admin', 'controlCenter', range] : ['admin', 'controlCenter']),
  emailLogs: (metric, page, limit) => ['admin', 'emailLogs', metric, page, limit],
  smsStats: (days) => ['admin', 'smsStats', days],
  smsLogs: (page, limit, filters) => ['admin', 'smsLogs', page, limit, filters],
  pendingQueue: (type) => ['admin', 'pending', type],
  allChats: (page, limit) => ['admin', 'allChats', page, limit],
  userChats: (userId, page, limit) => ['admin', 'userChats', userId, page, limit],
  chatMessages: (chatId, page, limit) => ['admin', 'chatMessages', chatId, page, limit],
  chatBetweenUsers: (userA, userB) => ['admin', 'chatBetweenUsers', userA, userB],
};

// Admin Users Hooks
export const useAdminUsers = (page = 1, limit = 10) => {
  return useQuery({
    queryKey: adminQueryKeys.users(page, limit),
    queryFn: createQueryFetcher(`/admin/users?page=${page}&limit=${limit}`),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
};

// Admin Properties Hooks
export const useAdminProperties = (page = 1, limit = 10) => {
  return useQuery({
    queryKey: adminQueryKeys.properties(page, limit),
    queryFn: createQueryFetcher(`/admin/properties?page=${page}&limit=${limit}`),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
};

// Admin Single Property Hook
export const useAdminProperty = (propertyId) => {
  return useQuery({
    queryKey: adminQueryKeys.property(propertyId),
    queryFn: createQueryFetcher(`/property/get/${propertyId}`),
    enabled: !!propertyId, // Only run query if propertyId exists
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
};

export const useAdminUserDetails = (userId) => {
  return useQuery({
    queryKey: adminQueryKeys.userDetails(userId),
    queryFn: createQueryFetcher(`/admin/users/${userId}`),
    enabled: !!userId,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

export const useAdminViewsOverview = (page = 1, limit = 25) => {
  return useQuery({
    queryKey: adminQueryKeys.viewsOverview(page, limit),
    queryFn: createQueryFetcher(`/admin/views?page=${page}&limit=${limit}`),
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

export const useAdminPropertyInsights = (propertyId) => {
  return useQuery({
    queryKey: adminQueryKeys.propertyInsights(propertyId),
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/insights`),
    enabled: !!propertyId,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

export const useAdminPropertyViewers = (propertyId, enabled = true) => {
  return useQuery({
    queryKey: adminQueryKeys.propertyViewers(propertyId),
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/viewers`),
    enabled: !!propertyId && enabled,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

export const useAdminPropertySaves = (propertyId, enabled = true) => {
  return useQuery({
    queryKey: adminQueryKeys.propertySaves(propertyId),
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/saves`),
    enabled: !!propertyId && enabled,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

export const useAdminPropertyQuestions = (propertyId, enabled = true) => {
  return useQuery({
    queryKey: adminQueryKeys.propertyQuestions(propertyId),
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/questions`),
    enabled: !!propertyId && enabled,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

export const useAdminPropertyOffers = (propertyId, enabled = true) => {
  return useQuery({
    queryKey: adminQueryKeys.propertyOffers(propertyId),
    queryFn: createQueryFetcher(`/admin/properties/${propertyId}/offers`),
    enabled: !!propertyId && enabled,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
};

// range: { key: '7d'|'30d'|'90d'|'mtd'|'qtd'|'ytd'|'custom', from?, to? } (from/to = YYYY-MM-DD for custom).
// Omit for the backend default (last 7 days).
export const useAdminControlCenter = (range) => {
  const params = new URLSearchParams();
  if (range?.key) params.set('range', range.key);
  if (range?.key === 'custom') {
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
  }
  const qs = params.toString();
  return useQuery({
    queryKey: adminQueryKeys.controlCenter(qs || null),
    queryFn: createQueryFetcher(`/admin/control-center${qs ? `?${qs}` : ''}`),
    staleTime: 60 * 1000,
    retry: 1,
    placeholderData: (prev) => prev,
  });
};

export const useAdminEmailLogs = (metric = 'sent', page = 1, limit = 40) => {
  return useQuery({
    queryKey: adminQueryKeys.emailLogs(metric, page, limit),
    queryFn: createQueryFetcher(`/admin/email-logs?metric=${metric}&page=${page}&limit=${limit}`),
    staleTime: 60 * 1000,
    retry: 1,
  });
};

export const useAdminSmsStats = (days = 14) => {
  return useQuery({
    queryKey: adminQueryKeys.smsStats(days),
    queryFn: createQueryFetcher(`/admin/sms/stats?days=${days}`),
    staleTime: 30 * 1000,
    retry: 1,
  });
};

export const useAdminSmsLogs = (page = 1, limit = 50, filters = {}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (filters.direction) params.set('direction', filters.direction);
  if (filters.campaignKey) params.set('campaignKey', filters.campaignKey);
  if (filters.status) params.set('status', filters.status);
  return useQuery({
    queryKey: adminQueryKeys.smsLogs(page, limit, filters),
    queryFn: createQueryFetcher(`/admin/sms/logs?${params.toString()}`),
    staleTime: 30 * 1000,
    retry: 1,
  });
};

export const useSyncSmsFromGhl = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload = {}) =>
      createMutationFn('/admin/sms/sync', 'POST')(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smsStats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'smsLogs'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] });
    },
  });
};

export const useTestGhlConnection = () => {
  return useMutation({
    mutationFn: () => createMutationFn('/admin/sms/ghl/test', 'GET')({}),
  });
};

export const useSendAdminSms = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      createMutationFn('/admin/sms/send', 'POST')(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smsStats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'smsLogs'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] });
    },
  });
};

export const useAdminPendingQueue = (type = 'approval') => {
  return useQuery({
    queryKey: adminQueryKeys.pendingQueue(type),
    queryFn: createQueryFetcher(`/admin/pending?type=${type}`),
    staleTime: 60 * 1000,
    retry: 1,
  });
};

// Infinite-scroll chat list: each page is fetched on demand (default 40 per page).
export const useAdminChatsInfinite = (limit = 40) => {
  return useInfiniteQuery({
    queryKey: ['admin', 'allChats', 'infinite', limit],
    queryFn: ({ pageParam = 1 }) => createQueryFetcher(`/admin/chats?page=${pageParam}&limit=${limit}`)(),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const pages = lastPage?.meta?.pages || 1;
      return allPages.length < pages ? allPages.length + 1 : undefined;
    },
    staleTime: 60 * 1000,
    retry: 1,
  });
};

export const useAdminAllChats = (page = 1, limit = 50) => {
  return useQuery({
    queryKey: adminQueryKeys.allChats(page, limit),
    queryFn: createQueryFetcher(`/admin/chats?page=${page}&limit=${limit}`),
    staleTime: 60 * 1000,
    retry: 1,
  });
};

// Admin User Chats Hooks
export const useAdminUserChats = (userId, page = 1, limit = 20) => {
  return useQuery({
    queryKey: adminQueryKeys.userChats(userId, page, limit),
    queryFn: createQueryFetcher(`/admin/chats/user/${userId}?page=${page}&limit=${limit}`),
    enabled: !!userId, // Only run query if userId exists
    staleTime: 2 * 60 * 1000, // 2 minutes
    retry: 1,
  });
};

// Admin Chat Messages Hooks
export const useAdminChatMessages = (chatId, page = 1, limit = 50) => {
  return useQuery({
    queryKey: adminQueryKeys.chatMessages(chatId, page, limit),
    queryFn: createQueryFetcher(`/admin/chats/${chatId}/messages?page=${page}&limit=${limit}`),
    enabled: !!chatId, // Only run query if chatId exists
    staleTime: 1 * 60 * 1000, // 1 minute for messages
    retry: 1,
  });
};

// Admin Chat Between Users Hooks
export const useAdminChatBetweenUsers = (userA, userB) => {
  return useQuery({
    queryKey: adminQueryKeys.chatBetweenUsers(userA, userB),
    queryFn: createQueryFetcher(`/admin/chats/between?userA=${userA}&userB=${userB}`),
    enabled: !!userA && !!userB, // Only run query if both users exist
    staleTime: 2 * 60 * 1000, // 2 minutes
    retry: 1,
  });
};

// Mutations for admin actions
export const useCreateAdminUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) =>
      createMutationFn('/admin/users', 'POST')(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] });
    },
  });
};

export const useDeleteAdminUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId) =>
      createMutationFn(`/admin/users/${userId}`, 'DELETE')({}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] });
    },
  });
};

const invalidateUserQueries = (queryClient, userId) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] });
  if (userId) {
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.userDetails(userId) });
  }
};

export const useUpdateAdminUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, ...payload }) =>
      createMutationFn(`/admin/users/${userId}`, 'PATCH')(payload),
    onSuccess: (_data, vars) => invalidateUserQueries(queryClient, vars?.userId),
  });
};

export const useUpdateAdminUserSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, plan }) =>
      createMutationFn(`/admin/users/${userId}/subscription`, 'PATCH')({ plan }),
    onSuccess: (_data, vars) => invalidateUserQueries(queryClient, vars?.userId),
  });
};

export const useResetAdminUserPassword = () => {
  return useMutation({
    mutationFn: ({ userId, password }) =>
      createMutationFn(`/admin/users/${userId}/reset-password`, 'POST')(
        password ? { password } : {}
      ),
  });
};

export const useImpersonateAdminUser = () => {
  return useMutation({
    mutationFn: (userId) =>
      createMutationFn(`/admin/users/${userId}/impersonate`, 'POST')({}),
  });
};

const invalidatePropertyQueries = (queryClient, propertyId) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'views'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'pending'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'controlCenter'] });
  if (propertyId) {
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.propertyInsights(propertyId) });
    queryClient.invalidateQueries({ queryKey: adminQueryKeys.property(propertyId) });
  }
};

export const useUpdateAdminProperty = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ propertyId, ...payload }) =>
      createMutationFn(`/admin/properties/${propertyId}`, 'PATCH')(payload),
    onSuccess: (_data, vars) => invalidatePropertyQueries(queryClient, vars?.propertyId),
  });
};

export const useDeleteAdminProperty = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (propertyId) =>
      createMutationFn(`/admin/properties/${propertyId}`, 'DELETE')({}),
    onSuccess: (_data, propertyId) => invalidatePropertyQueries(queryClient, propertyId),
  });
};

export const useDuplicateAdminProperty = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (propertyId) =>
      createMutationFn(`/admin/properties/${propertyId}/duplicate`, 'POST')({}),
    onSuccess: () => invalidatePropertyQueries(queryClient),
  });
};

export const useSendAdminChatMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ chatId, message, tmpId }) =>
      createMutationFn(`/admin/chats/${chatId}/messages`, 'POST')({ message, tmpId }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'allChats'] });
      if (vars?.chatId) {
        queryClient.invalidateQueries({
          queryKey: ['admin', 'chatMessages', vars.chatId],
        });
      }
    },
  });
};

export const useMarkPropertyAsSold = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (propertyId) => 
      createMutationFn(`/property/mark-sold/${propertyId}`, 'PUT')({}),
    onSuccess: () => {
      // Invalidate and refetch properties queries
      queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'userProperties'] });
    },
  });
};

export const useUpdateAllPropertiesToActive = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: createMutationFn('/property/update-all-to-active', 'PATCH'),
    onSuccess: () => {
      // Invalidate and refetch all properties queries
      queryClient.invalidateQueries({ queryKey: ['admin', 'properties'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'userProperties'] });
    },
  });
};

// Authentication hooks
export const useAdminAuth = () => {
  return useQuery({
    queryKey: ['admin', 'auth'],
    queryFn: createQueryFetcher('/auth'),
    staleTime: 10 * 60 * 1000, // 10 minutes
    retry: false, // Don't retry auth failures
  });
};

export const useAdminLogin = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (credentials) => 
      createMutationFn('/auth/login', 'POST')(credentials).then((data) => {
        if (data.data?.token) {
          localStorage.setItem('token', data.data.token);
        }
        return data;
      }),
    onSuccess: () => {
      // Invalidate auth query to refetch user data
      queryClient.invalidateQueries({ queryKey: ['admin', 'auth'] });
    },
  });
};

export const useAdminGoogleLogin = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (googleIdToken) => 
      createMutationFn('/auth/google', 'POST')({ token: googleIdToken }).then((data) => {
        if (data.data?.token) {
          localStorage.setItem('token', data.data.token);
        }
        return data;
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'auth'] });
    },
  });
};

export const useAdminLogout = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: () => {
      localStorage.removeItem('token');
      return Promise.resolve();
    },
    onSuccess: () => {
      // Clear all queries and reset to login state
      queryClient.clear();
    },
  });
};

// Admin User Buy Box Hook
export const useAdminUserBuybox = (userId) => {
  return useQuery({
    queryKey: ['admin', 'userBuybox', userId],
    queryFn: createQueryFetcher(`/admin/buybox/${userId}`),
    enabled: !!userId, // Only run query if userId exists
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
};
