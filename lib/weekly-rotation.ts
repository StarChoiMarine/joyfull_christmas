export const rotationRoles = [
  { id: "leader", label: "리더", instrument: "🎤" },
  { id: "singer-1", label: "싱어 1", instrument: "🎤" },
  { id: "singer-2", label: "싱어 2", instrument: "🎤" },
  { id: "singer-3", label: "싱어 3", instrument: "🎤" },
  { id: "singer-4", label: "싱어 4", instrument: "🎤" },
  { id: "piano", label: "피아노", instrument: "🎹" },
  { id: "drums", label: "드럼", instrument: "🥁" },
  { id: "bass", label: "베이스", instrument: "🎸" },
  { id: "electric", label: "일렉", instrument: "🎸" },
] as const;

export type RotationView = {
  week: string;
  roster: Record<string, string>;
};

export function mondayOf(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date.valueOf())) return null;
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

export function weekLabel(week: string) {
  const first = new Date(`${week}T00:00:00Z`);
  const last = new Date(first.valueOf() + 6 * 86_400_000);
  const format = (date: Date) => `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
  return `${format(first)} – ${format(last)}`;
}
