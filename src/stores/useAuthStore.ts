import { create } from 'zustand';
import {
  apiRequest,
  clearTokens,
  getAccessToken,
  getAuthScope,
  getRefreshToken,
  saveTokens,
  setOnSessionExpired,
} from '../lib/apiClient';
import { apiEndpoint } from '../lib/constants/apiEndpoint';
import { registerPushToken } from '../lib/pushRegistration';
import { disconnectSchoolChatSocket } from '../lib/socketClient';
import { doesSessionMatchTenant } from '../lib/tenant-helpers';
import { clearMobileQueryCache } from '../providers/QueryProvider';
import { useMobileNavigationStore } from './useMobileNavigationStore';
import { useTenantStore } from './useTenantStore';
import type { MobileUser } from '../types/portal';

function resetClientSessionState() {
  disconnectSchoolChatSocket();
  clearMobileQueryCache();
  useMobileNavigationStore.getState().setActiveTab('home');
}

interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
}

interface AuthState {
  status: 'loading' | 'unauthenticated' | 'authenticated';
  user: MobileUser | null;
  selectedStudentId: string | null;
  bootstrap: () => Promise<void>;
  signIn: (identifier: string, password: string, expectedType?: 'STUDENT' | 'PARENT') => Promise<void>;
  signInTeacher: (identifier: string, password: string) => Promise<void>;
  requestOtp: (phone: string) => Promise<void>;
  signInWithOtp: (phone: string, code: string) => Promise<void>;
  requestRegisterOtp: (phone: string, password: string) => Promise<void>;
  resendRegisterOtp: (phone: string) => Promise<void>;
  verifyRegisterOtp: (phone: string, code: string) => Promise<void>;
  forgotPassword: (phone: string) => Promise<void>;
  resetPassword: (phone: string, code: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  forgotEmployeePassword: (officialEmail: string) => Promise<void>;
  resetEmployeePassword: (officialEmail: string, code: string, newPassword: string) => Promise<void>;
  selectStudent: (studentId: string) => void;
  signOut: () => Promise<void>;
  switchSchool: () => Promise<void>;
}

function defaultStudentId(user: MobileUser): string | null {
  if (user.type === 'STUDENT') return user.studentProfile?.id ?? null;
  return user.parentProfile?.students?.[0]?.student.id ?? null;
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
      const token = await getAccessToken();
      if (!token) {
        set({ status: 'unauthenticated', user: null, selectedStudentId: null });
        return;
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
        }>(apiEndpoint.employeeAuth.me, { method: 'GET' });
        const selectedTenant = useTenantStore.getState().tenant;
        if (selectedTenant && !doesSessionMatchTenant(emp.tenantId, selectedTenant.id)) {
          void useTenantStore.getState().clearTenant();
        }
        set({
          status: 'authenticated',
          user: {
            id: emp.id,
            tenantId: emp.tenantId,
            email: emp.officialEmail,
            phone: emp.officialPhone,
            firstName: emp.firstName,
            lastName: emp.lastName,
            employeeIDCard: emp.employeeIDCard,
            type: 'TEACHER',
            isVerified: true,
          },
          selectedStudentId: null,
        });
        return;
      }
      const user = await apiRequest<MobileUser>(apiEndpoint.auth.me, {
        method: 'GET',
      });
      const selectedTenant = useTenantStore.getState().tenant;
      if (selectedTenant && !doesSessionMatchTenant(user.tenantId, selectedTenant.id)) {
        void useTenantStore.getState().clearTenant();
      }
      set({
        status: 'authenticated',
        user,
        selectedStudentId: defaultStudentId(user),
      });
    } catch {
      try {
        await clearTokens();
      } catch {
        // A storage failure must not leave the app stuck on the boot skeleton.
      }
      set({ status: 'unauthenticated', user: null, selectedStudentId: null });
    }
  },

  signIn: async (identifier, password, expectedType) => {
    const tenantSlug = useTenantStore.getState().tenant?.slug;
    const res = await apiRequest<AuthTokensResponse>(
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
    await saveTokens(res.accessToken, res.refreshToken, 'portal');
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
    clearMobileQueryCache();
    set({
      status: 'authenticated',
      user,
      selectedStudentId: defaultStudentId(user),
    });
    void registerPushToken();
  },

  signInTeacher: async (identifier, password) => {
    const tenantSlug = useTenantStore.getState().tenant?.slug;
    const res = await apiRequest<AuthTokensResponse>(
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
    await saveTokens(res.accessToken, res.refreshToken, 'staff');
    let emp: {
      id: string;
      tenantId?: string;
      officialEmail: string;
      officialPhone: string;
      firstName: string;
      lastName?: string | null;
      employeeIDCard: string;
      isTeacher?: boolean;
      teacherProfile?: { id: string; status: string } | null;
    };
    try {
      emp = await apiRequest(apiEndpoint.employeeAuth.me, { method: 'GET' });
    } catch (err) {
      await clearTokens();
      throw err;
    }
    // Only employees with an active teacher profile may enter the teacher
    // workspace; other staff (accountant, librarian, ...) must use the portal.
    const isTeacherAccount =
      emp.teacherProfile?.status === 'ACTIVE' || emp.isTeacher === true;
    if (!isTeacherAccount) {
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
      throw new Error('This staff account has no active teacher profile. Please sign in on the web portal.');
    }
    clearMobileQueryCache();
    set({
      status: 'authenticated',
      user: {
        id: emp.id,
        tenantId: emp.tenantId,
        email: emp.officialEmail,
        phone: emp.officialPhone,
        firstName: emp.firstName,
        lastName: emp.lastName,
        employeeIDCard: emp.employeeIDCard,
        type: 'TEACHER',
        isVerified: true,
      },
      selectedStudentId: null,
    });
    void registerPushToken();
  },

  requestOtp: async (phone) => {
    await apiRequest(
      apiEndpoint.auth.otp.request,
      { method: 'POST', body: JSON.stringify({ phone }) },
      false,
    );
  },

  signInWithOtp: async (phone, code) => {
    const res = await apiRequest<AuthTokensResponse>(
      apiEndpoint.auth.otp.verify,
      { method: 'POST', body: JSON.stringify({ phone, code }) },
      false,
    );
    await saveTokens(res.accessToken, res.refreshToken);
    const user = await apiRequest<MobileUser>(apiEndpoint.auth.me, {
      method: 'GET',
    });
    set({
      status: 'authenticated',
      user,
      selectedStudentId: defaultStudentId(user),
    });
    void registerPushToken();
  },

  requestRegisterOtp: async (phone, password) => {
    await apiRequest(
      apiEndpoint.auth.register.requestOtp,
      { method: 'POST', body: JSON.stringify({ phone, password }) },
      false,
    );
  },

  resendRegisterOtp: async (phone) => {
    await apiRequest(
      apiEndpoint.auth.register.resendOtp,
      { method: 'POST', body: JSON.stringify({ phone }) },
      false,
    );
  },

  verifyRegisterOtp: async (phone, code) => {
    const res = await apiRequest<AuthTokensResponse>(
      apiEndpoint.auth.register.verifyOtp,
      { method: 'POST', body: JSON.stringify({ phone, code }) },
      false,
    );
    await saveTokens(res.accessToken, res.refreshToken);
    const user = await apiRequest<MobileUser>(apiEndpoint.auth.me, {
      method: 'GET',
    });
    set({
      status: 'authenticated',
      user,
      selectedStudentId: defaultStudentId(user),
    });
    void registerPushToken();
  },

  selectStudent: (studentId) => set({ selectedStudentId: studentId }),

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
      resetClientSessionState();
      set({
        status: 'unauthenticated',
        user: null,
        selectedStudentId: null,
      });
    }
  },

  switchSchool: async () => {
    if (get().status === 'authenticated') {
      await get().signOut();
    } else {
      await clearTokens();
      resetClientSessionState();
      set({
        status: 'unauthenticated',
        user: null,
        selectedStudentId: null,
      });
    }
    await useTenantStore.getState().clearTenant();
  },
};
});
