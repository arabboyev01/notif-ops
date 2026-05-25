import 'dotenv/config';
import { EvaluationEngine } from './src/domain/services/EvaluationEngine';
async function run() {
  try {
    const res = await EvaluationEngine.evaluate({
      userId: "user-1",
      notificationType: "marketing_push",
      channel: "push",
      region: "US",
      datetime: new Date("2026-05-21T23:30:00Z")
    } as any);
    console.log("SUCCESS", res);
  } catch (e) {
    console.error("ERROR", e);
  }
}
run();
