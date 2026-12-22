import type { ResolvedTenantWorkspace } from '../types/saas';

export class SchoolSelectionRequiredError extends Error {
  readonly schools: ResolvedTenantWorkspace[];

  constructor(schools: ResolvedTenantWorkspace[]) {
    super('Multiple schools match this account. Choose your school to continue.');
    this.name = 'SchoolSelectionRequiredError';
    this.schools = schools;
  }
}

export interface SignInResponsePayload {
  accessToken?: string;
  refreshToken?: string;
  requiresSchoolSelection?: boolean;
  schools?: ResolvedTenantWorkspace[];
}

export function extractSessionTokens(
  payload: SignInResponsePayload,
): { accessToken: string; refreshToken: string } {
  if (payload.requiresSchoolSelection) {
    throw new SchoolSelectionRequiredError(payload.schools ?? []);
  }
  if (!payload.accessToken || !payload.refreshToken) {
    throw new Error('Unable to sign in. Please try again.');
  }
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
  };
}
