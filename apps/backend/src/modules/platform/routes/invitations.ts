import { Router } from 'express';
import { withPublicDb } from '../db';
import { ApiError, asyncHandler } from '../errors';
import { InvitationAcceptSchema } from '../schemas';
import { hashPassword, sha256 } from '../security';

export const invitationsRouter = Router();

interface PreviewRow {
  school_id: string;
  school_name: string;
  school_code: string;
  email: string;
  full_name: string;
  expires_at: Date;
  status: string;
}

invitationsRouter.get(
  '/:token/preview',
  asyncHandler(async (req, res) => {
    const token = String(req.params.token || '');
    if (token.length < 10) throw new ApiError(404, 'Invitation link is invalid', 'INVITATION_NOT_FOUND');

    const preview = await withPublicDb(async (client) => {
      const result = await client.query<PreviewRow>(
        `select * from platform_invitation_preview($1)`,
        [sha256(token)]
      );
      return result.rows[0] ?? null;
    });

    if (!preview) {
      throw new ApiError(
        410,
        'This invitation is invalid, already used, or has expired. Ask XyraTech to issue a new one.',
        'INVITATION_UNAVAILABLE'
      );
    }

    res.json({
      success: true,
      data: {
        schoolId: preview.school_id,
        schoolName: preview.school_name,
        schoolCode: preview.school_code,
        email: preview.email,
        fullName: preview.full_name,
        expiresAt: preview.expires_at,
      },
    });
  })
);

invitationsRouter.post(
  '/:token/accept',
  asyncHandler(async (req, res) => {
    const token = String(req.params.token || '');
    const parsed = InvitationAcceptSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(422, parsed.error.issues[0]?.message || 'Invalid activation details', 'VALIDATION_ERROR');
    }

    try {
      const schoolId = await withPublicDb(async (client) => {
        const result = await client.query<{ school_id: string }>(
          `select platform_accept_invitation($1, $2, $3) as school_id`,
          [sha256(token), parsed.data.fullName, hashPassword(parsed.data.password)]
        );
        return result.rows[0].school_id;
      });

      res.status(201).json({
        success: true,
        message: 'School Administrator account activated. You can now sign in to your school workspace.',
        data: { schoolId },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('INVALID_INVITATION')) {
        throw new ApiError(410, 'This invitation is invalid or has already been used.', 'INVITATION_UNAVAILABLE');
      }
      if (message.includes('INVITATION_EXPIRED')) {
        throw new ApiError(410, 'This invitation has expired. Ask XyraTech to reissue it.', 'INVITATION_EXPIRED');
      }
      if (message.includes('SCHOOL_INACTIVE')) {
        throw new ApiError(409, 'This school is suspended or archived. Contact XyraTech support.', 'SCHOOL_INACTIVE');
      }
      throw error;
    }
  })
);
