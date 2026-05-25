# Notification Preferences Service

This is a TypeScript and Node.js service using PostgreSQL designed to manage notification preferences. It acts as a single source of truth for different product modules that send notifications to users via multiple channels (email, SMS, messenger, push).

## Features

- **Default Preferences**: New users fall back to default configurations configured in the database.
- **User Preferences**: Users can toggle specific types of notifications for different channels on or off.
- **Quiet Hours**: Users can set quiet hours in their own timezone to temporarily block marketing notifications.
- **Global Policies**: The system evaluates global rules (e.g., blocking `marketing_sms` in the `EU` region) with the highest priority.
- **Idempotency**: All preference-updating operations are designed to be idempotent.

## Architecture

The project follows a clean architecture approach, dividing the code into domain logic and infrastructure:

- **Domain (`src/domain`)**: Contains the pure business logic and types. The `EvaluationEngine` dictates the priority of rules (Global Policies -> Quiet Hours -> User Preferences -> Default Preferences).
- **Infrastructure (`src/infrastructure`)**: Interacts with the outside world. This includes the database configuration using Prisma (`src/infrastructure/database`), Express routes, and controllers handling the REST APIs (`src/infrastructure/web`).
- **Shared (`src/shared`)**: General utilities such as logging or custom timezone evaluations (`AuraTime` using `luxon`).

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL

### 1. Installation

Install dependencies:
```bash
npm install
```

### 2. Database Setup

Ensure your local PostgreSQL is running. Then copy the `.env` configuration (if not present, configure `DATABASE_URL`):

```bash
# Set your DATABASE_URL in the .env file
# e.g., DATABASE_URL="postgresql://user:password@localhost:5432/notifications?schema=public"
```

Apply the database schema:
```bash
npx prisma db push
# or
npx prisma migrate dev
```

### 3. Run the Server

Start the application using:
```bash
npm run dev
```
The server runs on port 3000 by default.

### 4. Run the Tests

Execute the Jest test suite:
```bash
npx jest
```
The test suite heavily mocks the database layer to test pure business scenarios like quiet hours, global policies, and idempotency quickly and reliably without needing a test database spun up.

## Endpoints

1. **Get User Preferences**  
   `GET /users/:id/preferences`  
   Fetches and merges the system defaults with the user's specific choices.

2. **Update User Preferences**  
   `POST /users/:id/preferences`  
   Payload example:
   ```json
   {
       "preferences": [
           { "notificationType": "marketing_email", "channel": "email", "isEnabled": false }
       ],
       "quietHours": {
           "startHour": 22, "startMin": 0, "endHour": 8, "endMin": 0, "timezone": "Europe/Berlin"
       }
   }
   ```

3. **Evaluate Notification**  
   `POST /evaluate`  
   Evaluates if a notification should be allowed based on all rules.
   Payload example:
   ```json
   {
     "userId": "user-1",
     "notificationType": "marketing_email",
     "channel": "email",
     "region": "EU",
     "datetime": "2026-05-21T21:30:00Z"
   }
   ```

## Future Improvements for Production

If this service were to be pushed to production, the following improvements should be made:

1. **Authentication & Authorization**: Currently, the routes are unprotected. We would need to implement JWT validation or an internal API Gateway token approach to protect the APIs.
2. **Database Migrations Strategy**: In a production setting, we should enforce `prisma migrate` to keep track of strict schema versions rather than `prisma db push`.
3. **Caching Strategy (Redis)**: Evaluating rules frequently requires pulling global policies and user data. A caching layer like Redis would drastically reduce database load.
4. **Metrics & Tracing**: We log outputs using `console.info`, but we should integrate tools like Prometheus (to count `allow/deny` metrics) and OpenTelemetry for deeper tracing of evaluation latencies.
5. **Robust Validation**: Enforce payload validation in controllers using a schema validation tool like `zod` or `joi` to prevent bad payloads.
6. **Integration Tests using Testcontainers**: Real DB interactions in integration tests to ensure that `upsert` and actual time window queries behave correctly directly at the Postgres level.# notif-ops
