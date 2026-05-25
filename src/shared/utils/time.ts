import { DateTime } from 'luxon';

export class AuraTime {
  public static isTimeInWindow(
    targetUtcDate: Date,
    timezone: string,
    startHour: number,
    startMin: number,
    endHour: number,
    endMin: number,
  ): boolean {
    const localTarget =
      DateTime.fromJSDate(targetUtcDate).setZone(timezone);

    const currentMinutesSinceMidnight =
      localTarget.hour * 60 + localTarget.minute;
    const startMinutesSinceMidnight = startHour * 60 + startMin;
    const endMinutesSinceMidnight = endHour * 60 + endMin;

    if (startMinutesSinceMidnight <= endMinutesSinceMidnight) {
      return (
        currentMinutesSinceMidnight >= startMinutesSinceMidnight &&
        currentMinutesSinceMidnight <= endMinutesSinceMidnight
      );
    } else {
      return (
        currentMinutesSinceMidnight >= startMinutesSinceMidnight ||
        currentMinutesSinceMidnight <= endMinutesSinceMidnight
      );
    }
  }
}
