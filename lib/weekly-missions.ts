export const weeklyMissionGoals = { letters: 3, prayers: 5 } as const;

export type WeeklyMissionProgress = {
  letters: number;
  prayers: number;
  addedPrayerTopic: boolean;
};
