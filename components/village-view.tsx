"use client";

import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crown,
  Disc3,
  Heart,
  Home,
  Music2,
  Plus,
  Snowflake,
  Sparkles,
  Target,
  TreePine,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DailyQt } from "../lib/mvp";
import { weeklyMissionGoals, type WeeklyMissionProgress } from "../lib/weekly-missions";
import { JukeboxDialog } from "./jukebox";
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

export type VillageActivity = { displayName: string; roomSlug: string; actions: number };

export type VillageViewProps = {
  viewer: Viewer;
  members: VillageMember[];
  dailyQts: DailyQt[];
  activity: VillageActivity[];
  missions: WeeklyMissionProgress;
  busy: boolean;
  onEnterRoom: (roomSlug: string) => void;
  onWriteQt: () => void;
  onOpenQt: (id: string) => void;
  onLikeQt: (qt: DailyQt) => void;
};

export default function VillageView({
  viewer,
  members,
  dailyQts,
  activity,
  missions,
  busy,
  onEnterRoom,
  onWriteQt,
  onOpenQt,
  onLikeQt,
}: VillageViewProps) {
  const [showRotation, setShowRotation] = useState(false);
  const [showJukebox, setShowJukebox] = useState(false);
  const [qtScroll, setQtScroll] = useState({ previous: false, next: false });
  const qtTrackRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (window.location.hash === "#qt-shares") {
      document.getElementById("qt-shares")?.scrollIntoView();
    }
  }, []);

  useEffect(() => {
    const track = qtTrackRef.current;
    if (!track) return;
    const update = () => {
      const previous = track.scrollLeft > 2;
      const next = track.scrollLeft + track.clientWidth < track.scrollWidth - 2;
      setQtScroll((current) => current.previous === previous && current.next === next ? current : { previous, next });
    };
    const observer = new ResizeObserver(update);
    observer.observe(track);
    track.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", update);
    };
  }, [dailyQts.length]);

  function scrollQt(direction: number) {
    const track = qtTrackRef.current;
    if (track) track.scrollBy({ left: track.clientWidth * 0.8 * direction });
  }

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
            <h1 id="village-title">
              {viewer.displayName}님, 오늘도 함께 걸어요
            </h1>
          </div>
          <div className="village-hero-actions">
            <button type="button" className="village-rotation-button" onClick={() => setShowRotation(true)}><Music2 size={17} aria-hidden="true" /> 이번 주 로테</button>
            <button type="button" className="secondary-button village-jukebox-button" aria-label="주크박스 열기" aria-haspopup="dialog" onClick={() => setShowJukebox(true)}>
              <Disc3 size={20} aria-hidden="true" />
            </button>
            <a className="primary-button village-room-link" href={`/?room=${encodeURIComponent(viewer.roomSlug)}`}>
              내 방으로 가기 <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </header>
        <div className="village-weekly">
          <section className="village-activity" aria-labelledby="village-activity-title">
            <div className="village-activity-heading">
              <span className="village-activity-icon"><Crown size={22} aria-hidden="true" /></span>
              <h2 id="village-activity-title">이번 주 활동 TOP 3</h2>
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
          <section className="village-missions" aria-labelledby="village-missions-title">
            <h2 id="village-missions-title"><Target size={18} aria-hidden="true" /> 이번 주 미션</h2>
            <ul className="village-mission-list">
              {[
                { name: `이웃 트리에 편지 ${weeklyMissionGoals.letters}개 달기`, done: missions.letters, goal: weeklyMissionGoals.letters, guide: "이웃 방에서 ‘트리에 편지 달기’" },
                { name: `기도 ${weeklyMissionGoals.prayers}번 완료하기`, done: missions.prayers, goal: weeklyMissionGoals.prayers, guide: "이웃 트리의 별에서 ‘기도했어요’ 누르기" },
              ].map(({ name, done, goal, guide }) => {
                const completed = Math.min(done, goal);
                return (
                  <li key={name}>
                    <div className="village-mission-label"><strong>{name}</strong><span>{completed}/{goal}</span></div>
                    <progress className="mission-progress" value={completed} max={goal} aria-label={name} aria-valuetext={`목표 ${goal}, 완료 ${completed}`} />
                    <small>{guide}</small>
                  </li>
                );
              })}
              <li className="village-mission-topic">
                <div className="village-mission-label">
                  <strong>기도제목 추가하기</strong>
                  <span className="mission-status" data-complete={missions.addedPrayerTopic}>{missions.addedPrayerTopic ? "완료" : "미완료"}</span>
                </div>
                <small>내 방에서 ‘기도제목 추가하기’</small>
              </li>
            </ul>
          </section>
        </div>
        {showRotation && <WeeklyRotationDialog onClose={() => setShowRotation(false)} />}
        <JukeboxDialog open={showJukebox} onOpen={() => setShowJukebox(true)} onClose={() => setShowJukebox(false)} />

        <section id="qt-shares" className="village-qt-section" aria-labelledby="daily-qt-title">
          <div className="village-section-heading village-qt-heading">
            <h2 id="daily-qt-title">오늘의 큐티나눔</h2>
            <button type="button" className="secondary-button village-qt-write" onClick={onWriteQt} disabled={busy}>
              <Plus size={17} aria-hidden="true" /> 큐티 올리기
            </button>
          </div>

          {dailyQts.length ? (
            <>
              <ul ref={qtTrackRef} className="village-qt-track" aria-label="오늘 올라온 큐티나눔">
                {dailyQts.map((qt) => (
                  <li className="village-qt-card" key={qt.id}>
                    <button type="button" className="village-qt-open" onClick={() => onOpenQt(qt.id)}>
                      <span className="village-qt-profile">
                        <span className="village-qt-monogram" aria-hidden="true">{Array.from(qt.authorName)[0]}</span>
                        <span>{qt.authorName}</span>
                      </span>
                      <strong>{qt.verseReference}</strong>
                      <span className="village-qt-summary">{qt.summary}</span>
                    </button>
                    <button
                      type="button"
                      className="village-qt-like"
                      onClick={() => onLikeQt(qt)}
                      disabled={busy || qt.likedByMe}
                      aria-pressed={qt.likedByMe}
                      aria-label={`${qt.authorName}님의 큐티에 아멘, 현재 ${qt.likeCount}개`}
                    >
                      <Heart size={15} fill={qt.likedByMe ? "currentColor" : "none"} aria-hidden="true" />
                      <span>아멘 · {qt.likeCount}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {(qtScroll.previous || qtScroll.next) && (
                <div className="village-qt-controls">
                  <button type="button" aria-label="이전 큐티 카드" disabled={!qtScroll.previous} onClick={() => scrollQt(-1)}><ChevronLeft size={20} /></button>
                  <button type="button" aria-label="다음 큐티 카드" disabled={!qtScroll.next} onClick={() => scrollQt(1)}><ChevronRight size={20} /></button>
                </div>
              )}
            </>
          ) : (
            <p className="village-qt-empty"><BookOpen size={22} aria-hidden="true" /> 오늘 올라온 큐티가 없어요.</p>
          )}
        </section>

        <section className="village-homes-section" aria-labelledby="village-homes-title">
          <div className="village-section-heading village-homes-heading">
            <h2 id="village-homes-title">우리 마을의 집</h2>
            <span className="village-home-count">이웃 {villageMembers.length}명</span>
          </div>

          <ul className="village-house-grid">
            {villageMembers.map((member) => {
              const ownerLabel = member.isMe ? "내 집" : `${member.displayName}님의 집`;
              const actionLabel = member.isMe ? "내 방 열기" : "방 놀러가기";

              return (
                <li className="village-house-item" key={member.roomSlug}>
                  <button
                    type="button"
                    className={`village-house-button${member.isMe ? " is-mine" : ""}${member.prayedToday ? " is-prayed" : ""}`}
                    onClick={() => onEnterRoom(member.roomSlug)}
                    disabled={busy}
                    aria-label={`${ownerLabel}, 기도제목 ${member.prayerCount}개, ${actionLabel}`}
                  >
                    <span className="village-house-name">
                      <span className="village-house-icon" aria-hidden="true">
                        <Home size={16} />
                        {member.prayedToday && <Sparkles className="village-house-glow" size={12} />}
                      </span>
                      <strong>{member.displayName}</strong>
                    </span>
                    <span className="village-house-prayers">기도제목 {member.prayerCount}개</span>
                    <span className="village-house-action">{actionLabel}</span>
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
