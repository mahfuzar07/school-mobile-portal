import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import {
  ApiRequestError,
  apiRequest,
  beginSession,
  clearTokens,
  getAccessToken,
  getAuthScope,
  getRefreshToken,
  getSessionStartedAt,
  refreshSession,
  saveTokens,
  setOnSessionExpired,
} from '../lib/apiClient';
import { apiEndpoint } from '../lib/constants/apiEndpoint';
import { registerPushToken, unregisterPushToken } from '../lib/pushRegistration';
import { clearOfflineDrafts } from '../lib/offlineDraftQueue';
import { disconnectSchoolChatSocket } from '../lib/socketClient';
import { resetCommunicationClient } from '../lib/communicationRealtime';
import { canAccessAdminMobile } from '../lib/advanced-helpers';
import { doesSessionMatchTenant } from '../lib/tenant-helpers';
import {
  extractSessionTokens,
  type SignInResponsePayload,
} from '../lib/school-selection';
import { clearMobileQueryCache } from '../providers/QueryProvider';
import { useMobileNavigationStore } from './useMobileNavigationStore';
import { useTenantStore } from './useTenantStore';
import type { MobileUser } from '../types/portal';
import type { ResolvedTenantWorkspace } from '../types/saas';

async function rememberTenantForSession(userTenantId?: string | null) {
  if (!userTenantId) return;
  const tenantStore = useTenantStore.getState();
  const refresh = async () => {
    try {
      const workspace = await apiRequest<ResolvedTenantWorkspace>(
        apiEndpoint.saas.currentTenant,
        { method: 'GET' },
      );
      if (workspace?.id) {
        await tenantStore.setTenant(workspace);
      }
    } catch {
      // School branding is helpful context, never a reason to fail a valid login.
    }
  };
  if (tenantStore.tenant?.id === userTenantId) {
    // Refresh branding/default theme & language in the background.
    void refresh();
    return;
  }
  await refresh();
}

const CACHED_SESSION_KEY = 'educore_cached_session';

interface CachedSession {
  user: MobileUser;
  selectedStudentId: string | null;
}

function resetClientSessionState() {
  disconnectSchoolChatSocket();
  resetCommunicationClient();
  clearMobileQueryCache();
  useMobileNavigationStore.getState().setActiveTab('home');
  void SecureStore.deleteItemAsync(CACHED_SESSION_KEY).catch(() => {});
}

async function saveCachedSession(user: MobileUser, selectedStudentId: string | null) {
  try {
    await SecureStore.setItemAsync(
      CACHED_SESSION_KEY,
      JSON.stringify({ user, selectedStudentId } satisfies CachedSession),
    );
  } catch {
    // The cached copy only supports offline/transient-failure restores.
  }
}

function parseCachedSession(raw: string | null): CachedSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CachedSession>;
    const user = parsed.user;
    if (
      !user ||
      typeof user !== 'object' ||
      typeof user.id !== 'string' ||
      (user.type !== 'STUDENT' &&
        user.type !== 'PARENT' &&
        user.type !== 'TEACHER' &&
        user.type !== 'ADMIN')
    ) {
      return null;
    }
    return {
      user,
      selectedStudentId:
        typeof parsed.selectedStudentId === 'string' ? parsed.selectedStudentId : null,
    };
  } catch {
    return null;
  }
}

async function loadCachedSession(): Promise<CachedSession | null> {
  try {
    return parseCachedSession(await SecureStore.getItemAsync(CACHED_SESSION_KEY));
  } catch {
    return null;
  }
}

async function clearCachedSession() {
  await SecureStore.deleteItemAsync(CACHED_SESSION_KEY).catch(() => {});
}

interface AuthState {
  status: 'loading' | 'unauthenticated' | 'authenticated';
  user: MobileUser | null;
  selectedStudentId: string | null;
  bootstrap: () => Promise<void>;
  signIn: (
    identifier: string,
    password: string,
    expectedType?: 'STUDENT' | 'PARENT',
    tenantSlug?: string,
  ) => Promise<void>;
  signInTeacher: (
    identifier: string,
    password: string,
    tenantSlug?: string,
    expectedRole?: 'TEACHER' | 'ADMIN',
  ) => Promise<void>;
  forgotPassword: (phone: string) => Promise<void>;
  resetPassword: (phone: string, code: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  forgotEmployeePassword: (officialEmail: string) => Promise<void>;
  resetEmployeePassword: (officialEmail: string, code: string, newPassword: string) => Promise<void>;
  selectStudent: (studentId: string) => void;
  signOut: () => Promise<void>;
}

function defaultStudentId(user: MobileUser): string | null {
  if (user.type === 'STUDENT') return user.studentProfile?.id ?? null;
  return user.parentProfile?.students?.[0]?.student.id ?? null;
}

async function ensureSessionStarted() {
  const existing = await getSessionStartedAt();
  if (!existing) await beginSession();
}

export const useAuthStore = create<AuthState>((set, get) => {
  setOnSessionExpired(() => {
    resetClientSessionState();
    set({
      status: 'unauthenticated',
      user: null,
      selectedStudentId: null,
    });
  });

  return {
  status: 'loading',
  user: null,
  selectedStudentId: null,

  bootstrap: async () => {
    try {
      const [accessToken, refreshToken] = await Promise.all([
        getAccessToken(),
        getRefreshToken(),
      ]);
      if (!accessToken && !refreshToken) {
        set({ status: 'unauthenticated', user: null, selectedStudentId: null });
        return;
      }

      if (!accessToken && refreshToken) {
        const nextToken = await refreshSession();
        if (!nextToken) {
          // A rejected refresh token was cleared by the API client. If it is
          // still stored, the failure was transient (offline/5xx) so a cached
          // session can stay open instead of forcing a fresh login.
          const stillHasRefresh = await getRefreshToken();
          if (!stillHasRefresh) {
            await clearCachedSession();
            set({ status: 'unauthenticated', user: null, selectedStudentId: null });
            return;
          }
          const cached = await loadCachedSession();
          if (cached) {
            set({
              status: 'authenticated',
              user: cached.user,
              selectedStudentId:
                cached.selectedStudentId ?? defaultStudentId(cached.user),
            });
            return;
          }
          set({ status: 'unauthenticated', user: null, selectedStudentId: null });
          return;
        }
      }

      const scope = await getAuthScope();
      if (scope === 'staff') {
        const emp = await apiRequest<{
          id: string;
          tenantId?: string;
          officialEmail: string;
          officialPhone: string;
          firstName: string;
          lastName?: string | null;
          employeeIDCard: string;
          teacherProfile?: {
            id: string;
            teacherCode?: string;
            department?: string | null;
            status: string;
          } | null;
          permissions?: string[];
          isSchoolOwner?: boolean;
        }>(apiEndpoint.employeeAuth.me, { method: 'GET' });
        const selectedTenant = useTenantStore.getState().tenant;
        if (selectedTenant && !doesSessionMatchTenant(emp.tenantId, selectedTenant.id)) {
          await useTenantStore.getState().clearTenant();
        }
        await rememberTenantForSession(emp.tenantId);
        const cached = await loadCachedSession();
        const isTeacher = emp.teacherProfile?.status === 'ACTIVE';
        const isAdmin = canAccessAdminMobile(emp.permissions, emp.isSchoolOwner);
        const resolvedType =
          cached?.user.type === 'ADMIN' && isAdmin
            ? 'ADMIN'
            : isTeacher
              ? 'TEACHER'
              : isAdmin
                ? 'ADMIN'
                : 'TEACHER';
        const staffUser: MobileUser = {
          id: emp.id,
          tenantId: emp.tenantId,
          email: emp.officialEmail,
          phone: emp.officialPhone,
          firstName: emp.firstName,
          lastName: emp.lastName,
          employeeIDCard: emp.employeeIDCard,
          teacherProfile: emp.teacherProfile ?? null,
          permissions: Array.isArray(emp.permissions) ? emp.permissions : [],
          isSchoolOwner: Boolean(emp.isSchoolOwner),
          type: resolvedType,
          isVerified: true,
        };
        await saveCachedSession(staffUser, null);
        await ensureSessionStarted();
        set({
          status: 'authenticated',
          user: staffUser,
          selectedStudentId: null,
        });
        void registerPushToken();
        return;
      }
      const user = await apiRequest<MobileUser>(apiEndpoint.auth.me, {
        method: 'GET',
      });
      const selectedTenant = useTenantStore.getState().tenant;
      if (selectedTenant && !doesSessionMatchTenant(user.tenantId, selectedTenant.id)) {
        await useTenantStore.getState().clearTenant();
      }
      await rememberTenantForSession(user.tenantId);
      const studentId = defaultStudentId(user);
      await saveCachedSession(user, studentId);
      await ensureSessionStarted();
      set({
        status: 'authenticated',
        user,
        selectedStudentId: studentId,
      });
      void registerPushToken();
    } catch (err) {
      const status = err instanceof ApiRequestError ? err.status : null;
      if (status === 403) {
        try {
          await clearTokens();
        } catch {
          // Storage cleanup is best-effort; still leave the signed-out state.
        }
        await clearCachedSession();
        set({ status: 'unauthenticated', user: null, selectedStudentId: null });
        return;
      }
      if (status === 401) {
        // refreshSession() clears tokens when the server rejects a refresh. If a
        // refresh token survives, the 401 came from a transient refresh failure
        // (or an unreachable server) rather than a revoked session.
        const refreshStillStored = await getRefreshToken();
        const cached = refreshStillStored ? await loadCachedSession() : null;
        if (cached) {
          set({
            status: 'authenticated',
            user: cached.user,
            selectedStudentId:
              cached.selectedStudentId ?? defaultStudentId(cached.user),
          });
          return;
        }
        try {
          await clearTokens();
        } catch {
          // See above.
        }
        await clearCachedSession();
        set({ status: 'unauthenticated', user: null, selectedStudentId: null });
        return;
      }
      // Offline or server unavailable: keep the stored tokens and restore the
      // last signed-in user so closing/reopening the app never forces a login.
      const cached = await loadCachedSession();
      if (cached) {
        set({
          status: 'authenticated',
          user: cached.user,
          selectedStudentId:
            cached.selectedStudentId ?? defaultStudentId(cached.user),
        });
        return;
      }
      set({ status: 'unauthenticated', user: null, selectedStudentId: null });
    }
  },

  signIn: async (identifier, password, expectedType, selectedTenantSlug) => {
    // Only send a school slug the user explicitly chose for this sign-in. A
    // previously remembered school must never block another student/guardian
    // account from signing in with valid credentials.
    const tenantSlug = selectedTenantSlug?.trim() || undefined;
    const response = await apiRequest<SignInResponsePayload>(
      apiEndpoint.auth.signIn,
      {
        method: 'POST',
        body: JSON.stringify({
          identifier,
          password,
          ...(tenantSlug ? { tenantSlug } : {}),
        }),
      },
      false,
    );
    const res = extractSessionTokens(response);
    await saveTokens(res.accessToken, res.refreshToken, 'portal');
    await beginSession();
    let user: MobileUser;
    try {
      user = await apiRequest<MobileUser>(apiEndpoint.auth.me, {
        method: 'GET',
      });
    } catch (err) {
      await clearTokens();
      throw err;
    }
    if (expectedType && user.type !== expectedType) {
      try {
        await apiRequest(apiEndpoint.auth.logout, {
          method: 'POST',
          body: JSON.stringify({ refreshToken: res.refreshToken }),
        }, false);
      } catch {
        // Clear the local session even if the logout request cannot complete.
      } finally {
        await clearTokens();
      }
      throw new Error(`This account is registered as ${user.type.toLowerCase()}. Please choose the matching role.`);
    }
    await rememberTenantForSession(user.tenantId);
    clearMobileQueryCache();
    const studentId = defaultStudentId(user);
    await saveCachedSession(user, studentId);
    set({
      status: 'authenticated',
      user,
      selectedStudentId: studentId,
    });
    void registerPushToken();
  },

  signInTeacher: async (identifier, password, selectedTenantSlug, expectedRole) => {
    // Official staff emails are unique; do not constrain sign-in by a school
    // remembered from an earlier session on this device.
    const tenantSlug = selectedTenantSlug?.trim() || undefined;
    const response = await apiRequest<SignInResponsePayload>(
      apiEndpoint.employeeAuth.signIn,
      {
        method: 'POST',
        body: JSON.stringify({
          officialEmail: identifier,
          password,
          ...(tenantSlug ? { tenantSlug } : {}),
        }),
      },
      false,
    );
    const res = extractSessionTokens(response);
    await saveTokens(res.accessToken, res.refreshToken, 'staff');
    await beginSession();
    let emp: {
      id: string;
      tenantId?: string;
      officialEmail: string;
      officialPhone: string;
      firstName: string;
      lastName?: string | null;
      employeeIDCard: string;
      isTeacher?: boolean;
      isSchoolOwner?: boolean;
      teacherProfile?: {
        id: string;
        teacherCode?: string;
        department?: string | null;
        status: string;
      } | null;
      permissions?: string[];
    };
    try {
      emp = await apiRequest(apiEndpoint.employeeAuth.me, { method: 'GET' });
    } catch (err) {
      await clearTokens();
      throw err;
    }
    const isTeacherAccount =
      emp.teacherProfile?.status === 'ACTIVE' || emp.isTeacher === true;
    const isAdminAccount = canAccessAdminMobile(emp.permissions, emp.isSchoolOwner);
    const wantAdmin = expectedRole === 'ADMIN';
    const allowed = wantAdmin ? isAdminAccount : isTeacherAccount || isAdminAccount;
    if (!allowed) {
      try {
        await apiRequest(
          apiEndpoint.employeeAuth.logout,
          { method: 'POST', body: JSON.stringify({ refreshToken: res.refreshToken }) },
          false,
        );
      } catch {
        // Clear the local session even if the logout request cannot complete.
      } finally {
        await clearTokens();
      }
      throw new Error(
        wantAdmin
          ? 'This account does not have Principal/Admin access permissions.'
          : 'This staff account has no active teacher profile. Please sign in as Principal / Admin or use the web portal.',
      );
    }
    await rememberTenantForSession(emp.tenantId);
    clearMobileQueryCache();
    const resolvedType =
      wantAdmin || (!isTeacherAccount && isAdminAccount) ? 'ADMIN' : 'TEACHER';
    const staffUser: MobileUser = {
      id: emp.id,
      tenantId: emp.tenantId,
      email: emp.officialEmail,
      phone: emp.officialPhone,
      firstName: emp.firstName,
      lastName: emp.lastName,
      employeeIDCard: emp.employeeIDCard,
      teacherProfile: emp.teacherProfile ?? null,
      permissions: Array.isArray(emp.permissions) ? emp.permissions : [],
      isSchoolOwner: Boolean(emp.isSchoolOwner),
      type: resolvedType,
      isVerified: true,
    };
    await saveCachedSession(staffUser, null);
    set({
      status: 'authenticated',
      user: staffUser,
      selectedStudentId: null,
    });
    void registerPushToken();
  },

  selectStudent: (studentId) => {
    set({ selectedStudentId: studentId });
    const user = get().user;
    if (user) void saveCachedSession(user, studentId);
  },

  forgotPassword: async (phone) => {
    await apiRequest(
      apiEndpoint.auth.forgotPassword,
      { method: 'POST', body: JSON.stringify({ phone }) },
      false,
    );
  },

  resetPassword: async (phone, code, newPassword) => {
    await apiRequest(
      apiEndpoint.auth.resetPassword,
      { method: 'POST', body: JSON.stringify({ phone, code, newPassword }) },
      false,
    );
  },

  changePassword: async (currentPassword, newPassword) => {
    const scope = await getAuthScope();
    await apiRequest(scope === 'staff' ? apiEndpoint.employeeAuth.changePassword : apiEndpoint.auth.changePassword, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  forgotEmployeePassword: async (officialEmail) => {
    await apiRequest(
      apiEndpoint.employeeAuth.forgotPassword,
      { method: 'POST', body: JSON.stringify({ officialEmail }) },
      false,
    );
  },

  resetEmployeePassword: async (officialEmail, code, newPassword) => {
    await apiRequest(
      apiEndpoint.employeeAuth.resetPassword,
      { method: 'POST', body: JSON.stringify({ officialEmail, code, newPassword }) },
      false,
    );
  },

  signOut: async () => {
    const [refreshToken, scope] = await Promise.all([getRefreshToken(), getAuthScope()]);
    await unregisterPushToken().catch(() => undefined);
    try {
      await apiRequest(
        scope === 'staff' ? apiEndpoint.employeeAuth.logout : apiEndpoint.auth.logout,
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        false,
      );
    } catch {
      // Proceed with full local cleanup even if server logout fails offline.
    } finally {
      await clearTokens();
      await clearOfflineDrafts();
      resetClientSessionState();
      set({
        status: 'unauthenticated',
        user: null,
        selectedStudentId: null,
      });
    }
  },
};
});
