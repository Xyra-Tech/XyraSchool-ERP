// ==============================================================================
// XyraTech School ERP — Multi-Tenant School & Platform Repository Layer
// Operates on Supabase PostgreSQL (Permanent Store) + Upstash Redis (Cache-Aside)
// ==============================================================================

import crypto from 'node:crypto';
import { getSupabaseAdminClient } from './supabase';
import { CacheService } from '../cache/cache-service';
import { CacheKeys, CacheTTL } from '../cache/cache-keys';

export interface SchoolRecord {
  id: string;
  code: string;
  name: string;
  status: 'ACTIVE' | 'PENDING_ACTIVATION' | 'SUSPENDED' | 'ARCHIVED';
  school_type?: string;
  board_affiliation?: string;
  contact_email: string;
  contact_phone?: string;
  address_line?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  website?: string;
  principal_name?: string;
  principal_email?: string;
  logo_url?: string;
  created_at: string;
  updated_at: string;
}

export interface AdminInvitationRecord {
  id: string;
  school_id: string;
  email: string;
  token_hash: string;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  expires_at: string;
  accepted_at?: string;
  created_at: string;
}

export class TenantRepository {
  /**
   * Retrieves a school by its UUID primary key, utilizing Redis cache-aside.
   */
  static async getSchoolById(schoolId: string): Promise<SchoolRecord | null> {
    const cacheKey = CacheKeys.schoolProfile(schoolId);

    return CacheService.getOrSet(
      cacheKey,
      async () => {
        const supabase = getSupabaseAdminClient();
        const { data, error } = await supabase
          .from('schools')
          .select('*')
          .eq('id', schoolId)
          .maybeSingle();

        if (error) {
          console.error(`[TenantRepo:getSchoolById] Supabase error for ${schoolId}:`, error.message);
          return null;
        }
        return data as SchoolRecord | null;
      },
      CacheTTL.LONG_1H
    );
  }

  /**
   * Retrieves a school by unique school code (e.g. 'XYRA-BLR-01').
   */
  static async getSchoolByCode(code: string): Promise<SchoolRecord | null> {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('schools')
      .select('*')
      .ilike('code', code.trim())
      .maybeSingle();

    if (error) {
      console.error(`[TenantRepo:getSchoolByCode] Supabase error for ${code}:`, error.message);
      return null;
    }
    return data as SchoolRecord | null;
  }

  /**
   * Lists all schools for the Super Admin platform view.
   */
  static async listSchools(limit: number = 50): Promise<SchoolRecord[]> {
    const cacheKey = CacheKeys.platformSchoolsList();

    return CacheService.getOrSet(
      cacheKey,
      async () => {
        const supabase = getSupabaseAdminClient();
        const { data, error } = await supabase
          .from('schools')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(limit);

        if (error) {
          console.error('[TenantRepo:listSchools] Supabase error:', error.message);
          return [];
        }
        return (data || []) as SchoolRecord[];
      },
      CacheTTL.SHORT_5M
    );
  }

  /**
   * Updates school operational status (ACTIVE vs SUSPENDED) and invalidates cache.
   */
  static async updateSchoolStatus(
    schoolId: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'
  ): Promise<boolean> {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from('schools')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', schoolId);

    if (error) {
      console.error(`[TenantRepo:updateStatus] Error for ${schoolId}:`, error.message);
      return false;
    }

    // Invalidate tenant and list cache
    await CacheService.invalidateSchool(schoolId);
    await CacheService.delete(CacheKeys.platformSchoolsList());
    return true;
  }

  /**
   * Generates a secure raw token and stores its SHA-256 hash for initial School Admin invitation.
   */
  static async createAdminInvitation(params: {
    schoolId: string;
    email: string;
    expiresInHours?: number;
  }): Promise<{ token: string; expiresAt: Date; invitationId: string }> {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const hours = params.expiresInHours ?? 72;
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000);

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('school_admin_invitations')
      .insert({
        school_id: params.schoolId,
        email: params.email.toLowerCase().trim(),
        token_hash: tokenHash,
        status: 'PENDING',
        expires_at: expiresAt.toISOString(),
      })
      .select('id')
      .single();

    if (error) {
      throw new Error(`Failed to create school admin invitation: ${error.message}`);
    }

    return {
      token: rawToken,
      expiresAt,
      invitationId: data.id,
    };
  }

  /**
   * Validates an invitation raw token.
   */
  static async validateInvitationToken(rawToken: string): Promise<AdminInvitationRecord | null> {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const supabase = getSupabaseAdminClient();

    const { data, error } = await supabase
      .from('school_admin_invitations')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error || !data) return null;
    if (new Date(data.expires_at) < new Date() || data.status !== 'PENDING') {
      return null;
    }

    return data as AdminInvitationRecord;
  }
}
