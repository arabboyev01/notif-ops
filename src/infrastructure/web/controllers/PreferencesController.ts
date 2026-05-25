import { Request, Response } from 'express';
import { EvaluationEngine } from '../../../domain/services/EvaluationEngine';
import { db } from '../../database/prisma';

export class PreferencesController {
  public async getPreferences(
    req: Request,
    res: Response,
  ): Promise<void> {
    try {
      const userId = req.params.id as string;

      const defaultPrefs = await db.defaultPreference.findMany();
      const userPrefs = await db.userPreference.findMany({
        where: { userId },
      });
      const quietHours = await db.userQuietHours.findUnique({
        where: { userId },
      });

      const effectivePreferences = defaultPrefs.map((dp: any) => {
        const up = userPrefs.find(
          (p: any) =>
            p.notificationType === dp.notificationType &&
            p.channel === dp.channel,
        );
        return {
          notificationType: dp.notificationType,
          channel: dp.channel,
          isEnabled: up ? up.isEnabled : dp.isEnabled,
          isDefault: !up,
        };
      });

      userPrefs.forEach((up: any) => {
        if (
          !effectivePreferences.find(
            (ep: any) =>
              ep.notificationType === up.notificationType &&
              ep.channel === up.channel,
          )
        ) {
          effectivePreferences.push({
            notificationType: up.notificationType,
            channel: up.channel,
            isEnabled: up.isEnabled,
            isDefault: false,
          });
        }
      });

      res.status(200).json({
        userId,
        effectivePreferences,
        explicitUserPreferences: userPrefs,
        quietHours,
      });
    } catch (error) {
      console.error('Error fetching preferences', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  public async updatePreferences(
    req: Request,
    res: Response,
  ): Promise<void> {
    try {
      const userId = req.params.id as string;
      const { preferences, quietHours } = req.body;

      await db.$transaction(async (tx: any) => {
        // Handle explicit Toggles Idempotently
        if (preferences && Array.isArray(preferences)) {
          for (const pref of preferences) {
            await tx.userPreference.upsert({
              where: {
                userId_notificationType_channel: {
                  userId,
                  notificationType: pref.notificationType,
                  channel: pref.channel,
                },
              },
              update: { isEnabled: pref.isEnabled },
              create: {
                userId,
                notificationType: pref.notificationType,
                channel: pref.channel,
                isEnabled: pref.isEnabled,
              },
            });
          }
        }

        if (quietHours) {
          await tx.userQuietHours.upsert({
            where: { userId },
            update: {
              startHour: quietHours.startHour,
              startMin: quietHours.startMin,
              endHour: quietHours.endHour,
              endMin: quietHours.endMin,
              timezone: quietHours.timezone,
            },
            create: {
              userId,
              startHour: quietHours.startHour,
              startMin: quietHours.startMin,
              endHour: quietHours.endHour,
              endMin: quietHours.endMin,
              timezone: quietHours.timezone,
            },
          });
        }
      });

      console.info(
        `Preferences updated idempotently for user: ${userId}`,
      );
      res
        .status(200)
        .json({ status: 'success', message: 'Preferences updated.' });
    } catch (error) {
      console.error('Error updating preferences', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  public async evaluate(req: Request, res: Response): Promise<void> {
    try {
      const {
        userId,
        notificationType,
        channel,
        region,
        datetime
      } = req.body;

      if (
        !userId ||
        !notificationType ||
        !channel ||
        !region ||
        !datetime
      ) {
        res
          .status(400)
          .json({ error: 'Missing required evaluation parameters' });
        return;
      }

      const evaluationInput = {
        userId,
        notificationType,
        channel,
        region,
        datetime: new Date(datetime),
      };

      const result = await EvaluationEngine.evaluate(evaluationInput);

      console.info(`Evaluation request processed`, {
        input: req.body,
        result,
      });
      res.status(200).json(result);
    } catch (error) {
      console.error('Error during evaluation handling', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  }
}
