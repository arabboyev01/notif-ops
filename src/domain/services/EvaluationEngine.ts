import { EvaluationInput, EvaluationResult } from '../types';
import { AuraTime } from '../../shared/utils/time';
import { db } from '../../infrastructure/database/prisma';

export class EvaluationEngine {
  public static async evaluate(
    input: EvaluationInput,
  ): Promise<EvaluationResult> {
    if (!db) {
      throw new Error('Database connection is not available');
    }

    const { userId, notificationType, channel, region, datetime } =
      input;

    const globalPolicy = await db.globalPolicy.findFirst({
      where: {
        notificationType,
        channel,
        region: { in: [region, 'GLOBAL'] },
      },
    });

    if (globalPolicy && globalPolicy.decision === 'deny') {
      return {
        decision: 'deny',
        reason: `blocked_by_global_policy: ${globalPolicy.reason}`,
      };
    }

    if (notificationType.startsWith('marketing')) {
      const quietHours = await db.userQuietHours.findUnique({
        where: { userId },
      });
      if (quietHours) {
        const isDuringQuietHours = AuraTime.isTimeInWindow(
          datetime,
          quietHours.timezone,
          quietHours.startHour,
          quietHours.startMin,
          quietHours.endHour,
          quietHours.endMin,
        );

        if (isDuringQuietHours) {
          return {
            decision: 'deny',
            reason: 'blocked_by_user_quiet_hours',
          };
        }
      }
    }

    const userPref = await db.userPreference.findUnique({
      where: {
        userId_notificationType_channel: {
          userId,
          notificationType,
          channel,
        },
      },
    });

    if (userPref !== null) {
      return userPref.isEnabled
        ? { decision: 'allow', reason: 'allowed_by_user_preference' }
        : { decision: 'deny', reason: 'blocked_by_user_preference' };
    }

    const defaultPref = await db.defaultPreference.findUnique({
      where: {
        notificationType_channel: { notificationType, channel },
      },
    });

    if (defaultPref !== null) {
      return defaultPref.isEnabled
        ? { decision: 'allow', reason: 'allowed_by_system_default' }
        : { decision: 'deny', reason: 'blocked_by_system_default' };
    }

    return {
      decision: 'allow',
      reason: 'allowed_by_system_fallback_catchall',
    };
  }
}
