"use client";

import {
  BookOpen,
  Crown,
  Heart,
  Home,
  Music2,
  Snowflake,
  Sparkles,
  TreePine,
  Users,
} from "lucide-react";
import { useState } from "react";
import { WeeklyRotationDialog } from "./weekly-rotation";

type Viewer = {
  displayName: string;
  roomSlug: string;
};

type VillageMember = {
  displayName: string;
  roomSlug: string;
  isMe: boolean;
  prayedToday: boolean;
  prayerCount: number;
};

type DailyQt = {
  id: string;
  dayKey: string;
  authorName: string;
  verseReference: string;
  summary: string;
  likeCount: number;
  likedByMe: boolean;
};

export type VillageActivity = { displayName: string; roomSlug: string; actions: number };

export type VillageViewProps = {
  viewer: Viewer;
  members: VillageMember[];
  dailyQt: DailyQt | null;
  activity: VillageActivity[];
  busy: boolean;
  onEnterRoom: (roomSlug: string) => void;
  onOpenQt: () => void;
  onLikeQt: () => void;
};

function formatDayKey(dayKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return dayKey;
  return `${Number(match[2])}월 ${Number(match[3])}일`;
}

export default function VillageView({
  viewer,
  members,
  dailyQt,
  activity,
  busy,
  onEnterRoom,
  onOpenQt,
  onLikeQt,
}: VillageViewProps) {
  const [showRotation, setShowRotation] = useState(false);
  const viewerIndex = members.findIndex(
    (member) => member.isMe || member.roomSlug === viewer.roomSlug,
  );
  const normalizedMembers = members.map((member, index) => ({
    ...member,
    isMe: index === viewerIndex,
  }));

  if (viewerIndex < 0) {
    normalizedMembers.unshift({
      displayName: viewer.displayName,
      roomSlug: viewer.roomSlug,
      isMe: true,
      prayedToday: false,
      prayerCount: 0,
    });
  }

  const villageMembers = normalizedMembers.sort(
    (left, right) => Number(right.isMe) - Number(left.isMe),
  );

  return (
    <main className="village-view" aria-labelledby="village-title">
      <div className="village-winter-scene" aria-hidden="true">
        <Snowflake className="village-snowflake snowflake-one" />
        <Snowflake className="village-snowflake snowflake-two" />
        <Snowflake className="village-snowflake snowflake-three" />
        <span className="village-winter-hill hill-back" />
        <span className="village-winter-hill hill-front" />
      </div>

      <div className="village-content">
        <header className="village-hero">
          <div>
            <p className="village-eyebrow">
              <Sparkles size={14} aria-hidden="true" /> 기쁜소리 마을
            </p>
            <h1 id="village-title">
              {viewer.displayName}님, 오늘도 함께 걸어요
            </h1>
            <p>
              이웃의 집에 들러 기도하고, 따뜻한 마음으로 마을을 밝혀주세요.
            </p>
          </div>
          <div className="village-hero-actions">
            <div className="village-member-count" aria-label={`마을 이웃 ${villageMembers.length}명`}>
              <Users size={18} aria-hidden="true" />
              <span>이웃 <strong>{villageMembers.length}</strong>명</span>
            </div>
            <button type="button" className="village-rotation-button" onClick={() => setShowRotation(true)}><Music2 size={17} aria-hidden="true" /> 이번 주 로테</button>
          </div>
        </header>
        <section className="village-activity" aria-labelledby="village-activity-title">
          <div className="village-activity-heading">
            <span className="village-activity-icon"><Crown size={22} aria-hidden="true" /></span>
            <div><h2 id="village-activity-title">이번 주 활동 TOP 3</h2><p>보낸 편지 · 나눈 QT · 아멘</p></div>
          </div>
          {activity.length > 0 ? (
            <ol className="village-activity-ranks">
              {activity.map(({ displayName, roomSlug, actions }, rank) => (
                <li key={roomSlug}>
                  <button type="button" onClick={() => onEnterRoom(roomSlug)}>
                    <span className="activity-rank" aria-label={`${rank + 1}위`}>{rank === 0 ? <Crown size={16} aria-hidden="true" /> : rank + 1}</span>
                    <span><strong>{displayName}</strong><small>{actions}회</small></span>
                  </button>
                </li>
              ))}
            </ol>
          ) : <p className="village-activity-empty">이번 주 첫 활동을 기다리고 있어요.</p>}
        </section>
        {showRotation && <WeeklyRotationDialog onClose={() => setShowRotation(false)} />}

        <section className="village-qt-section" aria-labelledby="daily-qt-title">
          <div className="village-section-heading">
            <div>
              <p className="village-section-kicker">TODAY&apos;S QT</p>
              <h2 id="daily-qt-title">오늘의 공동 QT</h2>
            </div>
            <BookOpen size={22} aria-hidden="true" />
          </div>

          {dailyQt ? (
            <article className="village-qt-card">
              <button
                type="button"
                className="village-qt-open"
                onClick={onOpenQt}
                disabled={busy}
                aria-label={`${dailyQt.authorName}님의 오늘의 공동 QT 열기`}
              >
                <span className="village-qt-meta">
                  <time dateTime={dailyQt.dayKey}>
                    {formatDayKey(dailyQt.dayKey)}
                  </time>
                  <span>{dailyQt.authorName}님의 나눔</span>
                </span>
                <strong>{dailyQt.verseReference}</strong>
                <span className="village-qt-summary">{dailyQt.summary}</span>
                <span className="village-qt-more" aria-hidden="true">함께 묵상하기</span>
              </button>

              <button
                type="button"
                className={`village-qt-like${dailyQt.likedByMe ? " is-liked" : ""}`}
                onClick={onLikeQt}
                disabled={busy || dailyQt.likedByMe}
                aria-pressed={dailyQt.likedByMe}
                aria-label={
                  dailyQt.likedByMe
                    ? `이미 아멘으로 공감함, 현재 ${dailyQt.likeCount}개`
                    : `아멘으로 공감하기, 현재 ${dailyQt.likeCount}개`
                }
              >
                <Heart
                  size={18}
                  fill={dailyQt.likedByMe ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                <span>아멘</span>
                <strong>{dailyQt.likeCount}</strong>
              </button>
            </article>
          ) : (
            <div className="village-qt-card village-qt-empty">
              <div className="village-qt-empty-icon" aria-hidden="true">
                <BookOpen size={24} />
              </div>
              <div>
                <strong>오늘의 첫 묵상을 기다리고 있어요</strong>
                <p>같은 말씀을 읽고 한 줄의 마음을 나눠보세요.</p>
              </div>
              <button type="button" onClick={onOpenQt} disabled={busy}>
                오늘 QT 나누기
              </button>
            </div>
          )}
        </section>

        <section className="village-homes-section" aria-labelledby="village-homes-title">
          <div className="village-section-heading village-homes-heading">
            <div>
              <p className="village-section-kicker">OUR VILLAGE</p>
              <h2 id="village-homes-title">우리 마을의 집</h2>
            </div>
            <p>집을 눌러 트리와 기도제목을 만나보세요.</p>
          </div>

          <ul className="village-house-grid">
            {villageMembers.map((member) => {
              const ownerLabel = member.isMe ? "내 집" : `${member.displayName}님의 집`;
              const statusLabel = member.isMe
                ? "나의 트리 돌보기"
                : member.prayedToday
                  ? "오늘 기도했어요"
                  : "기도하러 가기";

              return (
                <li
                  key={member.roomSlug}
                  className={`village-house-item${member.isMe ? " is-mine" : ""}`}
                >
                  <button
                    type="button"
                    className={`village-house-button${member.isMe ? " is-mine" : ""}${member.prayedToday ? " is-prayed" : ""}`}
                    onClick={() => onEnterRoom(member.roomSlug)}
                    disabled={busy}
                    aria-label={`${ownerLabel} 열기, 기도의 빛 ${member.prayerCount}개${member.prayedToday ? ", 오늘 기도함" : ""}`}
                  >
                    {member.isMe && <span className="village-my-home-badge">내 집</span>}

                    <span className="village-house-scene" aria-hidden="true">
                      <span className="village-house-snow" />
                      <Home className="village-house-icon" />
                      <TreePine className="village-house-tree" />
                      {member.prayedToday && (
                        <Sparkles className="village-house-glow" />
                      )}
                    </span>

                    <span className="village-house-copy">
                      <strong>{member.displayName}</strong>
                      <span className="village-house-prayers">
                        <Sparkles size={13} aria-hidden="true" />
                        기도의 빛 {member.prayerCount}개
                      </span>
                      <span className="village-house-action">{statusLabel}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
