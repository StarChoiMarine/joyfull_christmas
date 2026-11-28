"use client";

import { Bell, Mail, Star } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from "react";

type NotificationKind = "mail" | "prayer";
type NotificationItem = { id: number; kind: NotificationKind; createdAt: string };
type NotificationsData = { items: NotificationItem[]; unreadCount: number; roomSlug: string };

const notificationText = {
  mail: "새 편지가 내 트리에 달렸어요.",
  prayer: "누군가 내 기도제목을 위해 기도했어요.",
};
const notificationTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit",
});

export default function NotificationsMenu({ onRoomActivity }: { onRoomActivity?: () => void }) {
  const panelId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const requestVersion = useRef(0);
  const latestId = useRef<number | null>(null);
  const [data, setData] = useState<NotificationsData | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const [preview, setPreview] = useState<{ id: number; text: string } | null>(null);

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) throw new Error("Notifications unavailable");
      const next = await response.json() as NotificationsData;
      if (version !== requestVersion.current) return;

      const previous = latestId.current ?? 0;
      const newest = next.items[0];
      if (newest && newest.id > previous) {
        latestId.current = newest.id;
        setPreview({ id: newest.id, text: notificationText[newest.kind] });
        onRoomActivity?.();
      }
      setData(next);
      setError(false);
    } catch {
      if (version === requestVersion.current) setError(true);
    }
  }, [onRoomActivity]);

  useEffect(() => {
    function refreshWhenVisible() {
      if (!document.hidden) void refresh();
    }
    refreshWhenVisible();
    const timer = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      requestVersion.current++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!preview) return;
    const timer = window.setTimeout(() => setPreview(null), 4500);
    return () => window.clearTimeout(timer);
  }, [preview]);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      bell.current?.focus();
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function markRead(selection: { id: number } | { through: number }) {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selection),
        keepalive: true,
      });
      if (!response.ok) throw new Error("Unread count unavailable");
      return true;
    } catch {
      setError(true);
      return false;
    }
  }

  async function followNotification(event: MouseEvent<HTMLAnchorElement>, id: number) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const href = event.currentTarget.href;
    if (await markRead({ id })) window.location.assign(href);
  }

  async function markAllRead(through: number) {
    if (await markRead({ through })) {
      setPreview(null);
      await refresh();
    }
  }

  const unreadCount = data?.unreadCount ?? 0;
  const newestId = data?.items[0]?.id;
  function toggleMenu() {
    setOpen(!open);
    if (open) return;
    setPreview(null);
    void refresh();
  }

  return (
    <div ref={menu} className="notifications-menu">
      <button
        ref={bell}
        type="button"
        className="notification-bell"
        aria-label={unreadCount ? `알림 ${unreadCount}개` : "알림"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggleMenu}
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && <span className="notification-count" aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && (
        <section id={panelId} className="notification-panel" aria-label="알림">
          <header><h2>알림</h2>{unreadCount > 0 && newestId && <button type="button" onClick={() => void markAllRead(newestId)}>모두 읽음</button>}</header>
          {error && <p role="status">알림을 불러오지 못했어요. <button type="button" onClick={() => void refresh()}>다시 시도</button></p>}
          {!data && !error && <p role="status">알림을 불러오는 중이에요.</p>}
          {data && (data.items.length ? (
            <ul>
              {data.items.map((item) => {
                const roomUrl = `/?room=${encodeURIComponent(data.roomSlug)}`;
                return (
                  <li key={item.id}>
                    <a href={item.kind === "mail" ? roomUrl : `${roomUrl}&open=prayerList`} className="notification-item"
                      onClick={(event) => void followNotification(event, item.id)}>
                      <span className={`notification-symbol ${item.kind}`} aria-hidden="true">{item.kind === "mail" ? <Mail size={17} /> : <Star size={17} />}</span>
                      <span><strong>{notificationText[item.kind]}</strong><time dateTime={item.createdAt}>{notificationTime.format(new Date(item.createdAt))}</time></span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : <p>아직 도착한 알림이 없어요.</p>)}
        </section>
      )}
      {preview && !open && <p role="status" className="notification-preview">{preview.text}</p>}
    </div>
  );
}
