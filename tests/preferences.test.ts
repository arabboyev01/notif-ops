import request from 'supertest';
import { app } from '../src/app';
import { db } from '../src/infrastructure/database/prisma';

jest.mock('../src/infrastructure/database/prisma', () => ({
    db: {
        defaultPreference: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
        },
        userPreference: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            upsert: jest.fn(),
        },
        userQuietHours: {
            findUnique: jest.fn(),
            upsert: jest.fn(),
        },
        globalPolicy: {
            findFirst: jest.fn(),
        },
        $transaction: jest.fn((callback) => callback(db)),
    }
}));

describe('Preferences Service Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /users/:id/preferences', () => {
        it('should return default preferences if user has no overrides', async () => {
            (db.defaultPreference.findMany as jest.Mock).mockResolvedValue([
                { notificationType: 'transactional_email', channel: 'email', isEnabled: true },
                { notificationType: 'marketing_email', channel: 'email', isEnabled: false }
            ]);
            (db.userPreference.findMany as jest.Mock).mockResolvedValue([]);
            (db.userQuietHours.findUnique as jest.Mock).mockResolvedValue(null);

            const response = await request(app).get('/users/user-1/preferences');

            expect(response.status).toBe(200);
            expect(response.body.effectivePreferences).toHaveLength(2);
            expect(response.body.effectivePreferences[0]).toEqual({
                notificationType: 'transactional_email',
                channel: 'email',
                isEnabled: true,
                isDefault: true
            });
            expect(response.body.effectivePreferences[1]).toEqual({
                notificationType: 'marketing_email',
                channel: 'email',
                isEnabled: false,
                isDefault: true
            });
        });

        it('should return overridden user preferences', async () => {
            (db.defaultPreference.findMany as jest.Mock).mockResolvedValue([
                { notificationType: 'marketing_email', channel: 'email', isEnabled: true }
            ]);
            (db.userPreference.findMany as jest.Mock).mockResolvedValue([
                { notificationType: 'marketing_email', channel: 'email', isEnabled: false }
            ]);
            (db.userQuietHours.findUnique as jest.Mock).mockResolvedValue(null);

            const response = await request(app).get('/users/user-1/preferences');

            expect(response.status).toBe(200);
            expect(response.body.effectivePreferences[0]).toEqual({
                notificationType: 'marketing_email',
                channel: 'email',
                isEnabled: false,
                isDefault: false
            });
        });
    });

    describe('POST /users/:id/preferences', () => {
        it('should idempotently save user preferences', async () => {
            const body = {
                preferences: [
                    { notificationType: 'marketing_email', channel: 'email', isEnabled: false }
                ]
            };

            const response = await request(app)
                .post('/users/user-1/preferences')
                .send(body);

            expect(response.status).toBe(200);
            expect(db.userPreference.upsert).toHaveBeenCalledTimes(1);
        });

        it('should save quiet hours', async () => {
            const body = {
                quietHours: {
                    startHour: 22,
                    startMin: 0,
                    endHour: 8,
                    endMin: 0,
                    timezone: 'Europe/Berlin'
                }
            };

            const response = await request(app)
                .post('/users/user-1/preferences')
                .send(body);

            expect(response.status).toBe(200);
            expect(db.userQuietHours.upsert).toHaveBeenCalledTimes(1);
        });
    });

    describe('POST /evaluate', () => {
        it('should allow transactional_email based on default preference if no user preference', async () => {
            (db.globalPolicy.findFirst as jest.Mock).mockResolvedValue(null);
            (db.userQuietHours.findUnique as jest.Mock).mockResolvedValue(null);
            (db.userPreference.findUnique as jest.Mock).mockResolvedValue(null);
            (db.defaultPreference.findUnique as jest.Mock).mockResolvedValue({
                isEnabled: true
            });

            const body = {
                userId: 'user-1',
                notificationType: 'transactional_email',
                channel: 'email',
                region: 'US',
                datetime: '2026-05-21T12:00:00Z'
            };

            const response = await request(app).post('/evaluate').send(body);

            expect(response.status).toBe(200);
            expect(response.body.decision).toBe('allow');
            expect(response.body.reason).toBe('allowed_by_system_default');
        });

        it('should deny marketing_email if blocked by user preference', async () => {
            (db.globalPolicy.findFirst as jest.Mock).mockResolvedValue(null);
            (db.userQuietHours.findUnique as jest.Mock).mockResolvedValue(null);
            (db.userPreference.findUnique as jest.Mock).mockResolvedValue({
                isEnabled: false
            });

            const body = {
                userId: 'user-1',
                notificationType: 'marketing_email',
                channel: 'email',
                region: 'US',
                datetime: '2026-05-21T12:00:00Z'
            };

            const response = await request(app).post('/evaluate').send(body);

            expect(response.status).toBe(200);
            expect(response.body.decision).toBe('deny');
            expect(response.body.reason).toBe('blocked_by_user_preference');
        });

        it('should deny marketing notification during quiet hours', async () => {
            (db.globalPolicy.findFirst as jest.Mock).mockResolvedValue(null);
            (db.userQuietHours.findUnique as jest.Mock).mockResolvedValue({
                timezone: 'UTC',
                startHour: 22,
                startMin: 0,
                endHour: 8,
                endMin: 0
            });
            (db.userPreference.findUnique as jest.Mock).mockResolvedValue({
                isEnabled: true
            });

            const body = {
                userId: 'user-1',
                notificationType: 'marketing_push',
                channel: 'push',
                region: 'US',
                datetime: '2026-05-21T23:30:00Z'
            };

            const response = await request(app).post('/evaluate').send(body);

            expect(response.status).toBe(200);
            expect(response.body.decision).toBe('deny');
            expect(response.body.reason).toBe('blocked_by_user_quiet_hours');
        });

        it('should allow transactional notification during quiet hours', async () => {
            (db.globalPolicy.findFirst as jest.Mock).mockResolvedValue(null);
            (db.userPreference.findUnique as jest.Mock).mockResolvedValue({
                isEnabled: true
            });

            const body = {
                userId: 'user-1',
                notificationType: 'transactional_sms',
                channel: 'sms',
                region: 'US',
                datetime: '2026-05-21T23:30:00Z'
            };

            const response = await request(app).post('/evaluate').send(body);

            expect(response.status).toBe(200);
            expect(response.body.decision).toBe('allow');
            expect(db.userQuietHours.findUnique).not.toHaveBeenCalled();
        });

        it('should deny if blocked by global policy', async () => {
            (db.globalPolicy.findFirst as jest.Mock).mockResolvedValue({
                decision: 'deny',
                reason: 'EU regulation'
            });

            const body = {
                userId: 'user-1',
                notificationType: 'marketing_sms',
                channel: 'sms',
                region: 'EU',
                datetime: '2026-05-21T12:00:00Z'
            };

            const response = await request(app).post('/evaluate').send(body);

            expect(response.status).toBe(200);
            expect(response.body.decision).toBe('deny');
            expect(response.body.reason).toBe('blocked_by_global_policy: EU regulation');
        });
    });
});
