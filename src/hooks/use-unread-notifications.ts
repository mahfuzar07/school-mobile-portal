import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';

export function useUnreadNotifications() {
  const userType = useAuthStore((s) => s.user?.type);
  const userId = useAuthStore((s) => s.user?.id);
  const isTeacher = userType === 'TEACHER';

  return useQuery({
    queryKey: ['notifications-unread-count', isTeacher ? 'staff' : 'user', userId ?? 'anon'],
    queryFn: async () => {
      const endpoint = isTeacher
        ? apiEndpoint.employeeNotifications.unreadCount
        : apiEndpoint.notifications.unreadCount;
      const res = await apiRequest<number | { count?: number; unreadCount?: number }>(
        endpoint,
      );
      if (typeof res === 'number') return res;
      return Number(res?.count ?? res?.unreadCount ?? 0);
    },
    enabled: Boolean(userId),
    staleTime: 20_000,
    refetchInterval: 30_000,
  });
}
