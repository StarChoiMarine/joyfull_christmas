import { asc, isNull } from "drizzle-orm";
import { getDb } from "../db";
import { profiles } from "../db/schema";
import { seoulDayKey } from "../lib/mvp";
import { weeklyMissionProgress, weeklyMissionQueries } from "../lib/weekly-mission-data";
import { weeklyMissionGoals } from "../lib/weekly-missions";
import { mondayOf, weekLabel } from "../lib/weekly-rotation";

export default async function AdminMissionPanel() {
  const week = mondayOf(seoulDayKey())!;
  const db = getDb();
  const queries = weeklyMissionQueries(db, week);
  const [members, letters, topicPrayers, roomPrayers, topicOwners] = await Promise.all([
    db.select({ userId: profiles.userId, displayName: profiles.displayName }).from(profiles)
      .where(isNull(profiles.archivedAt)).orderBy(asc(profiles.displayName), asc(profiles.userId)),
    queries.letters,
    queries.topicPrayers,
    queries.roomPrayers,
    queries.topicOwners,
  ]);

  return (
    <section className="admin-panel admin-missions" aria-labelledby="admin-missions-title">
      <div className="admin-panel-heading">
        <h2 id="admin-missions-title">이번 주 미션 현황</h2>
        <span>{weekLabel(week)}</span>
      </div>
      <table className="admin-mission-table" aria-labelledby="admin-missions-title">
        <thead><tr><th scope="col">멤버</th><th scope="col">편지</th><th scope="col">기도</th><th scope="col">기도제목 추가</th></tr></thead>
        <tbody>
          {members.map(({ userId, displayName }) => {
            const progress = weeklyMissionProgress(userId, { letters, topicPrayers, roomPrayers, topicOwners });
            return (
              <tr key={userId}>
                <th scope="row">{displayName}</th>
                <td><MissionCount done={progress.letters} goal={weeklyMissionGoals.letters} label={`${displayName}의 편지`} /></td>
                <td><MissionCount done={progress.prayers} goal={weeklyMissionGoals.prayers} label={`${displayName}의 기도`} /></td>
                <td><span className="mission-status" data-complete={progress.addedPrayerTopic}>{progress.addedPrayerTopic ? "완료" : "미완료"}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function MissionCount({ done, goal, label }: { done: number; goal: number; label: string }) {
  return (
    <div className="admin-mission-count">
      <span>{done}/{goal}</span>
      <progress className="mission-progress" value={Math.min(done, goal)} max={goal} aria-label={label} aria-valuetext={`목표 ${goal}, 완료 ${done}`} />
    </div>
  );
}
