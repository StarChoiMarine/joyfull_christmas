"use client";

import {
  BookOpen,
  Check,
  ChevronRight,
  Expand,
  Heart,
  Home,
  LoaderCircle,
  Lock,
  Mail,
  Plus,
  Share2,
  Sparkles,
  Star,
  ThumbsUp,
  TreePine,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import AccountActions from "./account-actions";
import { PrayerStar, TreeArt } from "./room-tree-art";
import RoomWindow from "./room-window";
import VerseCardPicker from "./verse-card-picker";
import { projectTreePoint, treePlacement } from "../lib/tree-surface";
import type { DailyQt } from "../lib/mvp";
import {
  defaultLetterOrnament, letterOrnamentFor, letterOrnamentKinds, letterOrnamentNames,
  moveRoomProp, roomItemImage, roomItemKinds, roomItemLimit, roomItemNames, roomPropBounds, startingRoomProp,
  type LetterOrnament, type RoomItem, type RoomProp,
} from "../lib/room-items";

type Prayer = {
  id: string;
  body: string;
  createdAt: string;
  reactedToday: boolean;
};

type MailItem = {
  id: string;
  senderName: string;
  kind: "letter" | "verse" | null;
  isLocked?: boolean;
  createdAt: string;
};

type TreeMailItem = {
  id: string;
  ornamentKind: string;
  x: number;
  y: number;
  rotation: number;
  openAt: string | null;
  isLocked: boolean;
  isUnread: boolean;
};

type TreeLetter = { isLocked: true; openAt: string } | {
  isLocked: false;
  senderName: string;
  body: string;
  verseReference: string | null;
  createdAt: string;
};

type RoomData = {
  viewer: { displayName: string; roomSlug: string };
  myGinito: { displayName: string; roomSlug: string } | null;
  room: { displayName: string; roomSlug: string; isOwner: boolean };
  roomItems: RoomProp[];
  prayers: Prayer[];
  completedPrayers: Prayer[];
  mail: MailItem[];
  treeMail: TreeMailItem[];
  prayedToday: boolean;
  roomPrayedByMe: boolean;
  glowUntil: string | null;
  roomQts: DailyQt[];
};

type ModalName = "qt" | "prayerList" | "prayerAdd" | "mail" | "inbox" | "treeLetter" | "ginito" | null;

function clampPropScale(scale: number) {
  return Math.min(roomPropBounds.scaleMax, Math.max(roomPropBounds.scaleMin, Math.round(scale * 100) / 100));
}

export default function RoomApp({
  initialRoom,
  initialPanel = null,
  isTeamAccount = false,
}: {
  initialRoom?: string;
  initialPanel?: "inbox" | "prayerList" | null;
  isTeamAccount?: boolean;
}) {
  const [data, setData] = useState<RoomData | null>(null);
  const openedMailIds = useRef(new Set<string>());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [angle, setAngle] = useState(0);
  const [roomDraft, setRoomDraft] = useState<RoomProp[] | null>(null);
  const [savingRoom, setSavingRoom] = useState(false);
  const [selectedRoomItem, setSelectedRoomItem] = useState<RoomItem | null>(null);
  const [modal, setModal] = useState<ModalName>(initialPanel);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [prayerBody, setPrayerBody] = useState("");
  const [confirmPrayerDelete, setConfirmPrayerDelete] = useState<string | null>(null);
  const [mailKind, setMailKind] = useState<"letter" | "verse">("letter");
  const [mailBody, setMailBody] = useState("");
  const [verseReference, setVerseReference] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [mailOrnament, setMailOrnament] = useState<LetterOrnament>(defaultLetterOrnament);
  const [openOnChristmas, setOpenOnChristmas] = useState(false);
  const [pendingMail, setPendingMail] = useState(false);
  const [mailDrag, setMailDrag] = useState<{ x: number; y: number; valid: boolean } | null>(null);
  const [newMailId, setNewMailId] = useState<string | null>(null);
  const [selectedTreeMail, setSelectedTreeMail] = useState<{ id: string; fromInbox: boolean } | null>(null);
  const [qtReference, setQtReference] = useState("");
  const [qtSummary, setQtSummary] = useState("");
  const stageRef = useRef<HTMLElement>(null);
  const roomSaving = useRef(false);
  const roomPickerRef = useRef<HTMLDivElement>(null);
  const propDrag = useRef<{
    id: number; item: RoomProp; mode: "move" | "resize"; startX: number; startY: number;
    anchorX: number; anchorY: number; stageWidth: number; stageHeight: number; width: number; height: number;
  } | null>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const ginitoNoteRef = useRef<HTMLButtonElement>(null);
  const mailDragPointer = useRef<number | null>(null);
  const mailSaving = useRef(false);
  const pointer = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    moved: boolean;
  } | null>(null);

  const loadRoom = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
      setError(null);
    }
    try {
      const query = initialRoom ? `?room=${encodeURIComponent(initialRoom)}` : "";
      const response = await fetch(`/api/bootstrap${query}`, { cache: "no-store" });
      const payload = (await response.json()) as RoomData & { error?: string };
      if (!response.ok) throw new Error(payload.error || "방을 불러오지 못했어요.");
      setData({
        ...payload,
        treeMail: payload.treeMail.map((item) => openedMailIds.current.has(item.id) ? { ...item, isUnread: false } : item),
      });
    } catch (roomError) {
      if (!quiet) setError(roomError instanceof Error ? roomError.message : "방을 불러오지 못했어요.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [initialRoom]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  const refreshRoomActivity = useCallback(() => {
    void loadRoom(true);
  }, [loadRoom]);

  const markTreeMailRead = useCallback((id: string) => {
    openedMailIds.current.add(id);
    setData((current) => current ? {
      ...current,
      treeMail: current.treeMail.map((item) => item.id === id ? { ...item, isUnread: false } : item),
    } : current);
  }, []);

  const glowUntil = data?.glowUntil;
  useEffect(() => {
    if (!glowUntil) return;
    const timer = window.setTimeout(() => {
      setData((current) => current?.glowUntil === glowUntil ? { ...current, prayedToday: false, glowUntil: null } : current);
    }, Math.max(0, Date.parse(glowUntil) - Date.now() + 1));
    return () => window.clearTimeout(timer);
  }, [glowUntil]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3_200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!modal) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setModal(null);
        if (modal === "ginito") ginitoNoteRef.current?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [modal]);

  const glowing = Boolean(data?.prayedToday);

  const roomTitle = data
    ? data.room.isOwner
      ? "나의 기쁜트리"
      : `${data.room.displayName}님의 기쁜트리`
    : "기쁜트리";

  const handleShare = async () => {
    if (!data) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(data.room.roomSlug)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: roomTitle,
          text: "내 나무에 마음과 기도를 달아주세요.",
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setToast("방 링크를 복사했어요.");
      }
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name === "AbortError") return;
      setToast("공유 링크를 복사하지 못했어요.");
    }
  };

  const rotate = (amount: number) => {
    setAngle((current) => normalizeAngle(current + amount));
  };

  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      rotate(-18);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      rotate(18);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.lastX;
    const totalX = event.clientX - active.startX;
    const totalY = event.clientY - active.startY;
    if (Math.abs(totalX) > 6 || Math.abs(totalY) > 6) active.moved = true;
    if (Math.abs(dx) > 0.5 && Math.abs(totalX) >= Math.abs(totalY)) {
      rotate(dx * 0.62);
      active.lastX = event.clientX;
    }
  };

  const handlePointerUp = async (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = pointer.current;
    pointer.current = null;
    if (!active || active.id !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (active.moved || !pendingMail || !data || busy) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const point = treePlacement((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height, angle);
    if (!point) {
      setToast("초록 가지 위에 편지 장식을 달아주세요.");
      return;
    }
    await placePendingMail(point.x, point.y);
  };

  const startRoomEdit = () => {
    if (!data?.room.isOwner) return;
    setRoomDraft(data.roomItems);
    setSelectedRoomItem(null);
  };

  const completeRoomEdit = async () => {
    if (!data?.room.isOwner || !roomDraft || roomSaving.current || propDrag.current) return;
    if (roomDraft === data.roomItems) {
      setRoomDraft(null);
      setSelectedRoomItem(null);
      return;
    }
    roomSaving.current = true;
    setSavingRoom(true);
    try {
      const response = await fetch("/api/room-customization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: roomDraft }),
      });
      const payload = await response.json() as { items?: RoomProp[]; error?: string };
      if (!response.ok || !payload.items) throw new Error(payload.error || "방꾸미기를 저장하지 못했어요.");
      const saved = payload.items;
      setData((current) => current && { ...current, roomItems: saved });
      setRoomDraft(null);
      setSelectedRoomItem(null);
      setToast("방꾸미기를 저장했어요.");
    } catch (roomError) {
      setToast(roomError instanceof Error ? roomError.message : "방꾸미기를 저장하지 못했어요.");
    } finally {
      roomSaving.current = false;
      setSavingRoom(false);
    }
  };

  const selectRoomProp = (kind: RoomItem) => {
    if (!roomDraft || roomSaving.current || propDrag.current) return;
    if (roomDraft.some((item) => item.kind === kind)) {
      setSelectedRoomItem(kind);
      return;
    }
    if (roomDraft.length >= roomItemLimit) return;
    const spots = Array.from({ length: roomItemLimit }, (_, index) => startingRoomProp(kind, index));
    const spot = spots.find((next) => roomDraft.every((item) => Math.hypot(next.x - item.x, next.y - item.y) > .09))
      ?? spots[roomDraft.length];
    setSelectedRoomItem(kind);
    setRoomDraft([...roomDraft, spot]);
  };

  const changeRoomProp = (item: RoomProp) => {
    if (roomSaving.current) return;
    setRoomDraft((current) => {
      if (!current) return null;
      const previous = current.find((placed) => placed.kind === item.kind);
      if (!previous || (previous.x === item.x && previous.y === item.y && previous.scale === item.scale)) return current;
      return current.map((placed) => placed.kind === item.kind ? item : placed);
    });
  };

  const finishPropSelection = (kind: RoomItem, remove = false) => {
    if (roomSaving.current || propDrag.current) return;
    if (remove) setRoomDraft((current) => current?.filter((item) => item.kind !== kind) ?? null);
    setSelectedRoomItem(null);
    roomPickerRef.current?.querySelector<HTMLButtonElement>(`[data-room-prop="${kind}"]`)?.focus({ preventScroll: true });
  };

  const startPropDrag = (event: ReactPointerEvent<HTMLButtonElement>, item: RoomProp, mode: "move" | "resize") => {
    if (!roomDraft || !event.isPrimary || event.button !== 0 || roomSaving.current || propDrag.current || !stageRef.current) return;
    const stage = stageRef.current.getBoundingClientRect();
    const prop = event.currentTarget.closest(".room-scene-prop")?.getBoundingClientRect();
    if (!prop) return;
    setSelectedRoomItem(item.kind);
    propDrag.current = {
      id: event.pointerId, item, mode, startX: event.clientX, startY: event.clientY,
      anchorX: (prop.left + prop.width / 2 - stage.left) / stage.width,
      anchorY: (prop.bottom - stage.top) / stage.height,
      stageWidth: stage.width, stageHeight: stage.height, width: prop.width, height: prop.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const dragRoomProp = (event: ReactPointerEvent<HTMLButtonElement>, finished: boolean) => {
    const active = propDrag.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (finished) propDrag.current = null;
    if (Math.hypot(dx, dy) < 3) {
      changeRoomProp(active.item);
    } else if (active.mode === "move") {
      changeRoomProp(moveRoomProp(active.item, active.anchorX + dx / active.stageWidth, active.anchorY + dy / active.stageHeight));
    } else {
      const stretch = 1 + (dx * active.width + dy * active.height) / (active.width ** 2 + active.height ** 2);
      const scale = clampPropScale(active.item.scale * stretch);
      const growth = scale / active.item.scale - 1;
      changeRoomProp(moveRoomProp(
        { ...active.item, scale },
        active.anchorX + growth * active.width / (2 * active.stageWidth),
        active.anchorY + growth * active.height / active.stageHeight,
      ));
    }
  };

  const cancelPropDrag = () => {
    const active = propDrag.current;
    if (!active) return;
    propDrag.current = null;
    changeRoomProp(active.item);
  };

  const resizePropWithKeyboard = (event: KeyboardEvent<HTMLButtonElement>, item: RoomProp) => {
    const directions: Record<string, number> = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 };
    const amount = directions[event.key];
    if (!amount) return;
    event.preventDefault();
    changeRoomProp({ ...item, scale: clampPropScale(item.scale + amount) });
  };

  const propKeyboard = (event: KeyboardEvent<HTMLButtonElement>, item: RoomProp) => {
    if (event.key === "Escape") {
      finishPropSelection(item.kind);
      return;
    }
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-.025, 0], ArrowRight: [.025, 0], ArrowUp: [0, -.025], ArrowDown: [0, .025],
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    setSelectedRoomItem(item.kind);
    changeRoomProp(moveRoomProp(item, item.x + offset[0], item.y + offset[1]));
  };

  const submitPrayer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!prayerBody.trim() || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/prayers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: prayerBody }),
      });
      const payload = (await response.json()) as { prayer?: Prayer; error?: string };
      if (!response.ok || !payload.prayer) {
        throw new Error(payload.error || "기도제목을 등록하지 못했어요.");
      }
      setData((current) =>
        current
          ? { ...current, prayers: [payload.prayer!, ...current.prayers] }
          : current,
      );
      setPrayerBody("");
      setModal(null);
      setToast("기도제목을 나무 곁에 두었어요.");
    } catch (prayerError) {
      setToast(
        prayerError instanceof Error ? prayerError.message : "기도제목을 등록하지 못했어요.",
      );
    } finally {
      setBusy(false);
    }
  };

  const reactToPrayer = async (prayerId?: string) => {
    if (!data || data.room.isOwner || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/prayers/react", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(prayerId ? { prayerId } : { roomSlug: data.room.roomSlug }),
      });
      const payload = (await response.json()) as {
        reactedToday?: boolean;
        glowUntil?: string;
        error?: string;
      };
      if (!response.ok || !payload.reactedToday) {
        throw new Error(payload.error || "기도 마음을 전하지 못했어요.");
      }
      setData((current) =>
        current
          ? {
              ...current,
              prayedToday: true,
              roomPrayedByMe: current.roomPrayedByMe || !prayerId,
              glowUntil: payload.glowUntil ?? current.glowUntil,
              prayers: current.prayers.map((prayer) =>
                prayer.id === prayerId ? { ...prayer, reactedToday: true } : prayer,
              ),
            }
          : current,
      );
      setToast("기도가 닿아 오늘의 별이 반짝이기 시작했어요.");
    } catch (reactionError) {
      setToast(
        reactionError instanceof Error ? reactionError.message : "기도 마음을 전하지 못했어요.",
      );
    } finally {
      setBusy(false);
    }
  };

  const managePrayer = async (prayer: Prayer, action: "complete" | "delete") => {
    if (!data?.room.isOwner || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/prayers", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: prayer.id, action }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "기도제목을 변경하지 못했어요.");
      setData((current) => current && ({
        ...current,
        prayers: current.prayers.filter((item) => item.id !== prayer.id),
        completedPrayers: action === "complete"
          ? [prayer, ...current.completedPrayers]
          : current.completedPrayers.filter((item) => item.id !== prayer.id),
      }));
      setConfirmPrayerDelete(null);
      setToast(action === "complete" ? "기도제목을 완료로 표시했어요." : "기도제목을 삭제했어요.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "기도제목을 변경하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const prayerActions = (prayer: Prayer, completed = false) => (
    <div className="prayer-manage-actions">
      {confirmPrayerDelete === prayer.id ? (
        <>
          <span>이 기도제목을 삭제할까요?</span>
          <button type="button" className="prayer-action-muted" disabled={busy} onClick={() => setConfirmPrayerDelete(null)}>취소</button>
          <button type="button" className="prayer-action-delete" disabled={busy} onClick={() => void managePrayer(prayer, "delete")}>삭제하기</button>
        </>
      ) : (
        <>
          {!completed && <button type="button" disabled={busy} onClick={() => void managePrayer(prayer, "complete")}><Check size={15} /> 완료</button>}
          <button type="button" className="prayer-action-delete" disabled={busy} onClick={() => setConfirmPrayerDelete(prayer.id)}>삭제</button>
        </>
      )}
    </div>
  );

  const submitMail = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data || !mailBody.trim() || busy) return;
    setPendingMail(true);
    setModal(null);
    stageRef.current?.scrollIntoView({ block: "nearest" });
  };

  const moveMail = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (mailDragPointer.current !== event.pointerId || !stageRef.current || !treeRef.current) return;
    const stage = stageRef.current.getBoundingClientRect();
    const tree = treeRef.current.getBoundingClientRect();
    const point = treePlacement((event.clientX - tree.left) / tree.width, (event.clientY - tree.top) / tree.height, angle);
    setMailDrag({ x: event.clientX - stage.left, y: event.clientY - stage.top, valid: Boolean(point) });
  };

  const releaseMail = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (mailDragPointer.current !== event.pointerId || !treeRef.current) return;
    mailDragPointer.current = null;
    const tree = treeRef.current.getBoundingClientRect();
    const point = treePlacement((event.clientX - tree.left) / tree.width, (event.clientY - tree.top) / tree.height, angle);
    if (point) void placePendingMail(point.x, point.y);
    else {
      setMailDrag(null);
      setToast("초록 가지 위에서 장식을 놓아주세요.");
    }
  };

  const placePendingMail = async (x: number, y: number) => {
    if (!data || !mailBody.trim() || busy || mailSaving.current) return;
    mailSaving.current = true;
    setBusy(true);
    try {
      const response = await fetch("/api/mail", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          roomSlug: data.room.roomSlug,
          kind: mailKind,
          body: mailBody,
          verseReference,
          anonymous,
          ornamentKind: mailOrnament,
          openOnChristmas,
          x,
          y,
          rotation: angle,
        }),
      });
      const payload = (await response.json()) as { mail?: TreeMailItem; error?: string };
      if (!response.ok || !payload.mail) throw new Error(payload.error || "마음을 전하지 못했어요.");
      const placedMail = payload.mail;
      setData((current) => current ? { ...current, treeMail: [...current.treeMail, placedMail] } : current);
      setNewMailId(placedMail.id);
      setMailBody("");
      setVerseReference("");
      setAnonymous(false);
      setMailOrnament(defaultLetterOrnament);
      setOpenOnChristmas(false);
      setPendingMail(false);
      setToast(openOnChristmas ? "크리스마스에 열리는 편지를 트리에 달았어요." : "편지를 트리에 예쁘게 달았어요.");
    } catch (mailError) {
      setToast(mailError instanceof Error ? mailError.message : "마음을 전하지 못했어요.");
    } finally {
      mailSaving.current = false;
      setMailDrag(null);
      setBusy(false);
    }
  };

  const submitQt = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data?.room.isOwner || !qtReference.trim() || !qtSummary.trim() || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/qt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          verseReference: qtReference,
          summary: qtSummary,
        }),
      });
      const payload = (await response.json()) as { dailyQt?: DailyQt; error?: string };
      const qt = payload.dailyQt;
      if (!response.ok || !qt) {
        throw new Error(payload.error || "오늘의 QT를 나누지 못했어요.");
      }
      setData((current) => current ? { ...current, roomQts: [qt, ...current.roomQts] } : current);
      setQtReference("");
      setQtSummary("");
      setModal(null);
      setToast("오늘의 말씀과 묵상이 마을에 도착했어요.");
    } catch (qtError) {
      setToast(qtError instanceof Error ? qtError.message : "오늘의 QT를 나누지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const likeQt = async (qt: DailyQt) => {
    if (qt.likedByMe || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/qt/like", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qtId: qt.id }),
      });
      const payload = (await response.json()) as {
        likeCount?: number;
        likedByMe?: boolean;
        error?: string;
      };
      if (!response.ok || !payload.likedByMe) {
        throw new Error(payload.error || "마음을 전하지 못했어요.");
      }
      setData((current) => current ? {
        ...current,
        roomQts: current.roomQts.map((item) => item.id === qt.id
          ? { ...item, likeCount: payload.likeCount ?? item.likeCount + 1, likedByMe: true }
          : item),
      } : current);
      setToast("오늘의 묵상에 마음을 보탰어요.");
    } catch (likeError) {
      setToast(likeError instanceof Error ? likeError.message : "마음을 전하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingRoom />;

  if (error || !data) {
    return (
      <main className="status-page">
        <TreePine size={42} aria-hidden="true" />
        <h1>방 앞에서 잠시 길을 잃었어요</h1>
        <p>{error || "방을 불러오지 못했어요."}</p>
        <div className="status-actions">
          <button type="button" className="primary-button" onClick={() => void loadRoom()}>
            다시 시도
          </button>
          <a href="/" className="secondary-button">
            마을로 돌아가기
          </a>
        </div>
      </main>
    );
  }

  const isRoomEditing = data.room.isOwner && roomDraft !== null;
  const visibleRoomItems = isRoomEditing ? roomDraft : data.roomItems;
  const starCaption = data.room.isOwner
    ? (glowing ? "누군가 날 위해 기도했어요!" : null)
    : (data.prayers.length ? `${data.prayers.length}개의 기도제목이 있어요!` : null);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a href="/" className="brand" aria-label="기쁜트리 마을로 이동">
          <span className="brand-mark"><TreePine size={20} /></span>
          <span>
            <strong>기쁜트리</strong>
          </span>
        </a>
        <div className="room-heading">
          <span className={`live-dot ${glowing ? "on" : ""}`} aria-hidden="true" />
          <span>{roomTitle}</span>
        </div>
        <div className="topbar-actions">
          <AccountActions isTeamAccount={isTeamAccount} onRoomActivity={data.room.isOwner ? refreshRoomActivity : undefined} />
          <a className="text-link village-link" href="/"><Home size={16} /> 마을</a>
          {!data.room.isOwner && (
            <a className="text-link" href={`/?room=${encodeURIComponent(data.viewer.roomSlug)}`}>내 집</a>
          )}
          <button type="button" className="share-button" onClick={() => void handleShare()}>
            <Share2 size={17} aria-hidden="true" />
            <span>방 공유</span>
          </button>
        </div>
      </header>

      <div className={`experience-layout${data.room.isOwner ? "" : " visitor-room-layout"}`}>
        <section className="room-column" aria-labelledby="room-title">
          <div className="room-intro">
            <h1 id="room-title">{roomTitle}</h1>
            {data.room.isOwner && data.treeMail.some((item) => item.isUnread) && (
              <p className="room-mail-notice" role="status">
                <strong>트리에 편지가 추가됐어요!</strong>
                <span>트리를 돌려서 확인해보세요!</span>
              </p>
            )}
          </div>

          <section ref={stageRef} className={`room-stage ${glowing ? "is-glowing" : ""} ${pendingMail ? "is-hanging-mail" : ""}`}>
            <div className="wall-grain" aria-hidden="true" />
            <RoomWindow />
            {data.room.isOwner && (
              <button ref={ginitoNoteRef} type="button" className="ginito-wall-note" aria-haspopup="dialog" onClick={() => setModal("ginito")}>
                <span className="ginito-note-tape" aria-hidden="true" />
                <span className="ginito-note-prayer" aria-hidden="true">🙏</span>
                <span>내 기니또</span>
              </button>
            )}
            <div className="room-guide" aria-hidden="true">
              <span className="guide-character">
                <i className="guide-eye eye-left" />
                <i className="guide-eye eye-right" />
                <i className="guide-beak" />
              </span>
            </div>
            <div className="floor" aria-hidden="true" />
            <div className="rug" aria-hidden="true" />
            {visibleRoomItems.map((item) => {
              const name = roomItemNames[item.kind];
              const art = roomItemImage(item.kind);
              const selected = isRoomEditing && selectedRoomItem === item.kind;
              const style = { "--prop-x": `${item.x * 100}%`, "--prop-y": `${item.y * 100}%`, "--prop-scale": item.scale } as React.CSSProperties;
              if (!isRoomEditing) {
                return <img key={item.kind} src={art} alt={name} className="room-scene-prop" style={style} width={128} height={132} />;
              }
              return (
                <div key={item.kind} className={`room-scene-prop room-edit-prop ${selected ? "is-selected" : ""} ${item.x < .19 ? "near-left-edge" : ""}`} style={style}>
                  <button type="button" className="room-prop-handle" aria-label={`${name} 위치 조정`} aria-pressed={selected}
                    disabled={savingRoom}
                    onClick={() => setSelectedRoomItem(item.kind)}
                    onPointerDown={(event) => startPropDrag(event, item, "move")}
                    onPointerMove={(event) => dragRoomProp(event, false)}
                    onPointerUp={(event) => dragRoomProp(event, true)}
                    onLostPointerCapture={cancelPropDrag} onPointerCancel={cancelPropDrag}
                    onKeyDown={(event) => propKeyboard(event, item)}>
                    <img src={art} alt="" draggable={false} width={128} height={132} />
                  </button>
                  {selected && (
                    <>
                      <div className="room-prop-corner-actions">
                        <button type="button" className="room-prop-remove" disabled={savingRoom} aria-label={`${name} 방에서 빼기`}
                          title="방에서 빼기" onClick={() => finishPropSelection(item.kind, true)}><X size={17} aria-hidden="true" /></button>
                        <button type="button" className="room-prop-confirm" disabled={savingRoom} aria-label={`${name} 배치 완료`}
                          title="배치 완료" onClick={() => finishPropSelection(item.kind)}><Check size={17} aria-hidden="true" /></button>
                      </div>
                      <button type="button" className="room-prop-resize" disabled={savingRoom} aria-label={`${name} 크기 조절`}
                        title="끌어서 크기 조절" onPointerDown={(event) => startPropDrag(event, item, "resize")}
                        onPointerMove={(event) => dragRoomProp(event, false)} onPointerUp={(event) => dragRoomProp(event, true)}
                        onLostPointerCapture={cancelPropDrag} onPointerCancel={cancelPropDrag}
                        onKeyDown={(event) => resizePropWithKeyboard(event, item)}>
                        <Expand size={15} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}

            <div
              ref={treeRef}
              className={`tree-interaction ${pendingMail ? "placing" : ""}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(event) => void handlePointerUp(event)}
              onPointerCancel={() => { pointer.current = null; }}
              onKeyDown={handleTreeKeyDown}
              tabIndex={0}
              role="group"
              aria-label={`회전 가능한 나무. 현재 ${Math.round(normalizeAngle(angle))}도. 좌우 화살표 키로 돌릴 수 있어요.`}
            >
              <button
                type="button"
                className={`prayer-star-button ${glowing ? "is-lit" : ""}`}
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  setModal("prayerList");
                }}
                aria-label={`${data.room.displayName}님의 기도제목 보기${starCaption ? `. ${starCaption}` : ""}`}
              >
                {starCaption && <small className="prayer-star-caption" aria-hidden="true">{starCaption}</small>}
                <PrayerStar angle={angle} />
              </button>
              <TreeArt angle={angle} />


              {data.treeMail.map((item) => (
                <PlacedMailOrnament
                  key={item.id}
                  item={item}
                  angle={angle}
                  landing={item.id === newMailId}
                  onOpen={data.room.isOwner ? () => {
                    setSelectedTreeMail({ id: item.id, fromInbox: false });
                    setModal("treeLetter");
                  } : undefined}
                />
              ))}

            </div>

            {pendingMail && (
              <div className="mail-hanging-overlay">
                <div className="mail-hanging-instructions" role="status">
                  <strong>{busy ? "편지를 달고 있어요" : "장식을 끌어서 트리에 달아주세요"}</strong>
                  <span>가지를 한 번 눌러도 달 수 있어요.</span>
                  <button type="button" disabled={busy} onClick={() => { setPendingMail(false); setMailDrag(null); setModal("mail"); }}>편지 수정</button>
                </div>
                <button type="button"
                  className={`mail-drag-bauble ${mailDrag?.valid ? "over-branch" : ""}`}
                  style={mailDrag ? { left: mailDrag.x, top: mailDrag.y, bottom: "auto" } : undefined}
                  aria-label="편지 장식 끌기. 엔터를 누르면 가운데 가지에 달아요."
                  disabled={busy}
                  onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    mailDragPointer.current = event.pointerId;
                    moveMail(event);
                  }}
                  onPointerMove={moveMail}
                  onPointerUp={releaseMail}
                  onLostPointerCapture={() => {
                    if (mailDragPointer.current === null) return;
                    mailDragPointer.current = null;
                    setMailDrag(null);
                  }}
                  onClick={(event) => { if (event.detail === 0) void placePendingMail(0.5, 0.55); }}
                >
                  <LetterOrnamentArt kind={mailOrnament} />
                </button>
              </div>
            )}
          </section>
          <p className="tree-drag-hint">드래그해서 트리를 돌려보세요.</p>
          {!data.room.isOwner && (
            <button type="button" className="primary-button room-letter-button" onClick={() => setModal("mail")}>
              <Mail size={20} aria-hidden="true" />
              트리에 편지 달기
            </button>
          )}

          {data.room.isOwner && (
            <section className="room-item-shelf" aria-labelledby="room-item-title">
              <div className="room-item-header">
                <span className="shelf-icon"><Sparkles size={18} aria-hidden="true" /></span>
                <div><h2 id="room-item-title">방꾸미기</h2>{isRoomEditing && <p>소품을 끌어 옮기고 모서리에서 크기를 조절해요.</p>}</div>
                <div className="room-item-edit-actions">
                  {isRoomEditing && <span className="room-item-count">{visibleRoomItems.length} / {roomItemLimit}</span>}
                  <button type="button" className="room-item-edit-button" aria-controls="room-item-options"
                    aria-expanded={isRoomEditing} disabled={savingRoom}
                    onClick={isRoomEditing ? () => void completeRoomEdit() : startRoomEdit}>{savingRoom ? "저장 중" : isRoomEditing ? "완료" : "시작"}</button>
                </div>
              </div>
              <div className="room-item-options" id="room-item-options" ref={roomPickerRef} hidden={!isRoomEditing}>
                {roomItemKinds.map((item) => {
                  const placed = visibleRoomItems.some((prop) => prop.kind === item);
                  return (
                    <button type="button" key={item} aria-pressed={selectedRoomItem === item}
                      data-room-prop={item}
                      className={placed ? "is-placed" : undefined}
                      disabled={savingRoom || (!placed && visibleRoomItems.length >= roomItemLimit)}
                      onClick={() => selectRoomProp(item)}>
                      <img src={roomItemImage(item)} alt="" width={70} height={55} loading="lazy" />
                      <span>{roomItemNames[item]}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </section>

        {data.room.isOwner && (
          <aside className="side-panel" aria-label="큐티와 마음 나누기">
            <article className="community-qt-card">
              <h2><BookOpen size={18} aria-hidden="true" /><span>{data.room.displayName}님의 큐티나눔</span></h2>
              {data.roomQts.length ? (
                <div className="room-qt-entries">
                  {data.roomQts.map((qt) => (
                    <details className="room-qt-entry" key={qt.id}>
                      <summary>
                        <ChevronRight size={16} aria-hidden="true" />
                        <strong>{qt.verseReference}</strong>
                        <time dateTime={qt.createdAt}>{formatShortDate(qt.createdAt)}</time>
                      </summary>
                      <p>{qt.summary}</p>
                      <div className="qt-card-footer">
                        <button type="button" className={qt.likedByMe ? "is-liked" : ""} disabled={qt.likedByMe || busy} aria-pressed={qt.likedByMe} onClick={() => void likeQt(qt)}>
                          <ThumbsUp size={15} fill={qt.likedByMe ? "currentColor" : "none"} aria-hidden="true" /> 아멘 · {qt.likeCount}
                        </button>
                      </div>
                    </details>
                  ))}
                </div>
              ) : <p>아직 공유한 큐티가 없어요.</p>}
              <div className="room-qt-actions">
                <button type="button" className="room-qt-write" onClick={() => setModal("qt")}>큐티 올리기</button>
                <a className="room-qt-all" href="/#qt-shares">마을 큐티나눔</a>
              </div>
            </article>

            <section className="prayer-card prayer-star-card">
              <span className={`star-card-icon ${glowing ? "is-lit" : ""}`}><Star size={28} fill="currentColor" /></span>
              <div>
                <h2>{data.prayers.length ? `${data.prayers.length}개의 기도제목` : "등록된 기도제목 없음"}</h2>
                <button type="button" className="secondary-button star-open-button" onClick={() => setModal("prayerList")}>
                  기도제목 보기
                </button>
              </div>
            </section>

            <button
              type="button"
              className="mail-card"
              onClick={() => setModal("inbox")}
            >
              <span className="mail-card-icon"><Mail size={22} /></span>
              <span>
                <strong>내 우체통 열기</strong>
                <small>{data.mail.length}개의 마음이 도착했어요</small>
              </span>
              <span className="mail-card-cta" aria-hidden="true">열기</span>
            </button>

            <p className="privacy-note">
              기도는 점수가 아니라, 누군가 마음을 함께 두었다는 작은 빛으로만 남아요.
            </p>
          </aside>
        )}
        {data.room.isOwner && (
          <button type="button" className="primary-button room-prayer-add-button" onClick={() => setModal("prayerAdd")}>
            <Plus size={20} aria-hidden="true" />
            기도제목 추가하기
          </button>
        )}
      </div>

      <nav className={`mobile-dock${data.room.isOwner ? "" : " visitor-mobile-dock"}`} aria-label="빠른 메뉴">
        <button type="button" onClick={() => { window.location.href = "/"; }}>
          <Home size={19} /><span>마을</span>
        </button>
        {data.room.isOwner && (
          <button type="button" onClick={() => setModal("inbox")}>
            <Mail size={19} /><span>우체통</span>
          </button>
        )}
        <button type="button" onClick={() => setModal("prayerList")}>
          <Star size={19} fill={glowing ? "currentColor" : "none"} /><span>기도제목</span>
        </button>
      </nav>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => {
          setModal(null);
          if (modal === "ginito") ginitoNoteRef.current?.focus();
        }}>
          <section
            className={`modal-card ${modal === "treeLetter" ? "letter-reading-modal" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" className="modal-close" autoFocus={modal === "ginito"} onClick={() => {
              setModal(null);
              if (modal === "ginito") ginitoNoteRef.current?.focus();
            }} aria-label="닫기">
              <X size={19} />
            </button>

            {modal === "ginito" && (
              <div className="ginito-note-modal">
                <h2 id="modal-title">내 기니또</h2>
                <div className="ginito-open-note">
                  <span className="ginito-note-tape" aria-hidden="true" />
                  <span className="ginito-note-prayer" aria-hidden="true">🙏</span>
                  {data.myGinito ? <strong>{data.myGinito.displayName}</strong> : <p>아직 기니또가 배정되지 않았어요.</p>}
                </div>
                {data.myGinito && (
                  <a className="primary-button full ginito-room-link" href={`/?room=${encodeURIComponent(data.myGinito.roomSlug)}`}>
                    <Home size={18} aria-hidden="true" /> 내 기니또 방 바로 가기
                  </a>
                )}
              </div>
            )}

            {modal === "qt" && data.room.isOwner && (
              <form className="form-modal" onSubmit={(event) => void submitQt(event)}>
                <span className="modal-symbol"><BookOpen size={24} /></span>
                <h2 id="modal-title">큐티나눔 올리기</h2>
                <label>
                  <span>말씀 구절</span>
                  <input
                    value={qtReference}
                    onChange={(event) => setQtReference(event.target.value)}
                    maxLength={80}
                    placeholder="예: 요한복음 15:12"
                    autoFocus
                    required
                  />
                </label>
                <label>
                  <span>묵상 나눔</span>
                  <textarea
                    value={qtSummary}
                    onChange={(event) => setQtSummary(event.target.value)}
                    maxLength={800}
                    rows={7}
                    placeholder="오늘 말씀을 통해 받은 마음과 공동체에 나누고 싶은 내용을 적어주세요."
                    required
                  />
                  <small>{qtSummary.length}/800</small>
                </label>
                <button type="submit" className="primary-button full" disabled={busy || qtReference.trim().length < 2 || qtSummary.trim().length < 4}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <BookOpen size={18} />}
                  큐티 올리기
                </button>
              </form>
            )}

            {modal === "prayerList" && (
              <div className="prayer-modal">
                <span className={`modal-symbol prayer-modal-star ${glowing ? "is-lit" : ""}`}><Star size={25} fill="currentColor" /></span>
                <p className="eyebrow">함께 품는 기도</p>
                <h2 id="modal-title">{data.room.displayName}님의 기도제목</h2>
                <p className="form-help">{data.room.isOwner ? "완료한 기도제목은 나만 볼 수 있어요." : "기도를 마치고 버튼을 누르면 오늘 하루 이 별이 반짝여요."}</p>
                <div className="prayer-list prayer-modal-list">
                  {data.prayers.length === 0 ? (
                    <div className="empty-prayer">
                      <span>아직 나눈 기도제목이 없어요.</span>
                      {data.room.isOwner && <small>첫 기도제목을 별 안에 담아보세요.</small>}
                      {!data.room.isOwner && (
                        <button type="button" className="secondary-button" disabled={data.roomPrayedByMe || busy} onClick={() => void reactToPrayer()}>
                          {data.roomPrayedByMe ? <Check size={15} /> : <Sparkles size={15} />}
                          {data.roomPrayedByMe ? "오늘 함께 기도했어요" : "기도했어요"}
                        </button>
                      )}
                    </div>
                  ) : data.prayers.map((prayer) => (
                    <article className="prayer-item" key={prayer.id}>
                      <PrayerBody body={prayer.body} />
                      {data.room.isOwner && prayerActions(prayer)}
                      {!data.room.isOwner && (
                        <button
                          type="button"
                          className={prayer.reactedToday ? "prayed" : ""}
                          disabled={prayer.reactedToday || busy}
                          onClick={() => void reactToPrayer(prayer.id)}
                        >
                          {prayer.reactedToday ? <Check size={15} /> : <Sparkles size={15} />}
                          {prayer.reactedToday ? "오늘 함께 기도했어요" : "기도했어요"}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
                {data.room.isOwner && data.completedPrayers.length > 0 && (
                  <details className="completed-prayers">
                    <summary>완료한 기도제목 ({data.completedPrayers.length})</summary>
                    <div className="prayer-list">
                      {data.completedPrayers.map((prayer) => (
                        <article className="prayer-item" key={prayer.id}>
                          <PrayerBody body={prayer.body} />
                          {prayerActions(prayer, true)}
                        </article>
                      ))}
                    </div>
                  </details>
                )}
                {data.room.isOwner && (
                  <button type="button" className="primary-button full" onClick={() => setModal("prayerAdd")}>
                    <Plus size={18} /> 새 기도제목 등록
                  </button>
                )}
              </div>
            )}

            {modal === "prayerAdd" && (
              <form className="form-modal" onSubmit={(event) => void submitPrayer(event)}>
                <span className="modal-symbol"><Heart size={24} /></span>
                <p className="eyebrow">나의 기도</p>
                <h2 id="modal-title">나누고 싶은 기도제목</h2>
                <div className="form-help prayer-form-guide">
                  <p id="prayer-form-instructions">함께 기도하고 싶은 기도제목을 나눠주세요.</p>
                  <figure>
                    <blockquote>“너희가 짐을 서로 지라 그리하여 그리스도의 법을 성취하라”</blockquote>
                    <figcaption>- 갈라디아서 6장 2절</figcaption>
                  </figure>
                </div>
                <label>
                  <span>기도제목</span>
                  <textarea
                    value={prayerBody}
                    onChange={(event) => setPrayerBody(event.target.value)}
                    aria-describedby="prayer-form-instructions"
                    maxLength={500}
                    rows={6}
                    placeholder="예: 이번 주 중요한 결정을 앞두고 있어요. 지혜와 평안을 위해 기도해주세요."
                    autoFocus
                    required
                  />
                  <small>{prayerBody.length}/500</small>
                </label>
                <button type="submit" className="primary-button full" disabled={busy || prayerBody.trim().length < 4}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <Heart size={18} />}
                  기도제목 등록하기
                </button>
              </form>
            )}

            {modal === "mail" && (
              <form className="form-modal" onSubmit={(event) => void submitMail(event)}>
                <span className="modal-symbol"><Mail size={24} /></span>
                <p className="eyebrow">마음 보내기</p>
                <h2 id="modal-title">{data.room.displayName}님에게 마음 남기기</h2>
                <div className="segmented-control" aria-label="보낼 마음 종류">
                  <button type="button" className={mailKind === "letter" ? "active" : ""} onClick={() => setMailKind("letter")}>편지</button>
                  <button type="button" className={mailKind === "verse" ? "active" : ""} onClick={() => setMailKind("verse")}>말씀</button>
                </div>
                {mailKind === "verse" && (<>
                  <VerseCardPicker selected={verseReference} onSelect={(reference, summary) => { setVerseReference(reference); setMailBody(summary); }} />
                  <label>
                    <span>말씀 구절</span>
                    <input
                      value={verseReference}
                      onChange={(event) => setVerseReference(event.target.value)}
                      maxLength={80}
                      placeholder="예: 이사야 41:10"
                      required
                    />
                  </label>
                </>)}
                <fieldset className="mail-ornament-picker">
                  <legend>트리에 달 장식 고르기</legend>
                  <div className="mail-ornament-options">
                    {letterOrnamentKinds.map((ornament) => (
                      <button
                        type="button"
                        key={ornament}
                        className={`mail-ornament-choice ${mailOrnament === ornament ? "selected" : ""}`}
                        onClick={() => setMailOrnament(ornament)}
                        aria-pressed={mailOrnament === ornament}
                      >
                        <LetterOrnamentArt kind={ornament} />
                        <strong>{letterOrnamentNames[ornament]}</strong>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label>
                  <span>{mailKind === "letter" ? "편지 내용" : "함께 전할 마음"}</span>
                  <textarea
                    value={mailBody}
                    onChange={(event) => setMailBody(event.target.value)}
                    maxLength={1200}
                    rows={6}
                    placeholder={mailKind === "letter" ? "고마웠던 마음, 응원하고 싶은 마음을 적어보세요." : "이 말씀이 떠오른 이유나 짧은 축복을 적어보세요."}
                    autoFocus
                    required
                  />
                  <small>{mailBody.length}/1200</small>
                </label>
                <label className="checkbox-row">
                  <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
                  <span>받는 사람에게 이름 숨기기</span>
                </label>
                <label className="checkbox-row christmas-open-row">
                  <input type="checkbox" checked={openOnChristmas} onChange={(event) => setOpenOnChristmas(event.target.checked)} />
                  <span><strong>12월 25일에 개봉</strong><small>그날 전까지 편지 내용이 보이지 않아요.</small></span>
                </label>
                <button type="submit" className="primary-button full" disabled={busy || mailBody.trim().length < 2 || (mailKind === "verse" && !verseReference.trim())}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <Mail size={18} />}
                  트리에 달 위치 고르기
                </button>
              </form>
            )}

            {modal === "inbox" && (
              <div className="inbox-modal">
                <span className="modal-symbol"><Mail size={24} /></span>
                <p className="eyebrow">내 우체통</p>
                <h2 id="modal-title">도착한 마음</h2>
                <div className="inbox-list">
                  {data.mail.length === 0 ? (
                    <div className="inbox-empty">아직 조용한 우체통이에요.</div>
                  ) : (
                    data.mail.map((item) => (
                      <button type="button" key={item.id} className="mail-item inbox-letter-button" onClick={() => {
                        setSelectedTreeMail({ id: item.id, fromInbox: true });
                        setModal("treeLetter");
                      }}>
                        <div className="mail-meta">
                          <span>{item.isLocked ? <Lock size={15} /> : item.kind === "verse" ? <BookOpen size={15} /> : <Mail size={15} />}</span>
                          <strong>{item.senderName}</strong>
                          <time>{formatShortDate(item.createdAt)}</time>
                        </div>
                        <p className={item.isLocked ? "locked-mail-copy" : undefined}>{item.isLocked ? "봉인된 편지" : "편지 펼치기"}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {modal === "treeLetter" && selectedTreeMail && (
              <TreeLetterContent key={selectedTreeMail.id} id={selectedTreeMail.id}
                onRead={markTreeMailRead} onBack={selectedTreeMail.fromInbox ? () => setModal("inbox") : undefined} />
            )}
          </section>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

function PrayerBody({ body }: { body: string }) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  useEffect(() => {
    const text = textRef.current;
    if (!text || expanded) return;
    const measureOverflow = () => setCanExpand(text.scrollHeight > text.clientHeight);
    measureOverflow();
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(text);
    return () => observer.disconnect();
  }, [body, canExpand, expanded]);

  if (!canExpand) {
    return <p className="prayer-body"><span className="prayer-body-text" ref={textRef}>{body}</span></p>;
  }

  return (
    <button type="button" className="prayer-body" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <span className="prayer-body-text" ref={textRef}>{body}</span>
      <span className="prayer-body-action">{expanded ? "접기" : "전체 보기"}</span>
    </button>
  );
}

function ornamentStyle(x: number, y: number, rotation: number, angle: number): React.CSSProperties {
  const point = projectTreePoint(x, y, rotation, angle);
  return {
    left: `${point.left * 100}%`,
    top: `${point.top * 100}%`,
    opacity: point.visibility,
    visibility: point.visibility === 0 ? "hidden" : "visible",
    zIndex: Math.round(3 + point.depth * 24),
    scale: 0.76 + point.depth * 0.24,
  };
}

function PlacedMailOrnament({
  item,
  angle,
  onOpen,
  landing,
}: {
  item: TreeMailItem;
  angle: number;
  onOpen?: () => void;
  landing: boolean;
}) {
  const style = ornamentStyle(item.x, item.y, item.rotation, angle);
  const ornament = letterOrnamentFor(item.ornamentKind);
  const locked = item.isLocked && Boolean(item.openAt && Date.parse(item.openAt) > Date.now());
  if (!onOpen) return <span className={`tree-mail-bauble ${landing ? "is-landing" : ""}`} style={style} aria-hidden="true"><LetterOrnamentArt kind={ornament} /></span>;

  return (
    <button
      type="button"
      className={`tree-mail-bauble${landing ? " is-landing" : ""}${item.isUnread ? " is-unread" : ""}`}
      style={style}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
      aria-label={`${letterOrnamentNames[ornament]} 장식의 ${item.isUnread ? "아직 읽지 않은 " : ""}${locked ? "잠긴 편지 확인" : "편지 열기"}`}
    >
      <LetterOrnamentArt kind={ornament} />
      {locked && <i className="tree-mail-badge" aria-hidden="true"><Lock size={11} /></i>}
    </button>
  );
}

function LetterOrnamentArt({ kind }: { kind: LetterOrnament }) {
  return <img className="letter-ornament-art" src={`/letter-ornaments/${kind}.webp`} alt="" width={72} height={78} draggable={false} />;
}

function TreeLetterContent({ id, onRead, onBack }: { id: string; onRead: (id: string) => void; onBack?: () => void }) {
  const [letter, setLetter] = useState<TreeLetter | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/mail?id=${encodeURIComponent(id)}`, { method: "PATCH", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as { letter?: TreeLetter; error?: string };
        if (!response.ok || !payload.letter) throw new Error(payload.error || "편지를 열지 못했어요.");
        if (controller.signal.aborted) return;
        setLetter(payload.letter);
        if (!payload.letter.isLocked) onRead(id);
      }).catch((failure) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "편지를 열지 못했어요.");
      });
    return () => controller.abort();
  }, [id, onRead]);

  return (
    <div className="tree-letter-modal">
      {!letter ? (
        <h2 id="modal-title">{error || "편지를 확인하고 있어요"}</h2>
      ) : letter.isLocked ? (
        <>
          <h2 id="modal-title">{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" }).format(new Date(letter.openAt))}에 만나요</h2>
          <div className="sealed-letter"><Lock aria-hidden="true" /><strong>아직 봉인된 편지예요</strong><p>개봉일에 보낸 사람과 편지 내용이 열려요.</p></div>
        </>
      ) : (
        <>
          <h2 id="modal-title">{letter.senderName}님이 달아준 마음</h2>
          <div className="christmas-letter-paper">
            <div className="christmas-letter-ink" tabIndex={0} aria-label="편지 내용">
              {letter.verseReference && <strong>{letter.verseReference}</strong>}
              <p>{letter.body}</p>
            </div>
          </div>
          <time>{formatShortDate(letter.createdAt)}</time>
        </>
      )}
      {onBack && <button type="button" className="secondary-button inbox-back" onClick={onBack}>우체통으로 돌아가기</button>}
    </div>
  );
}

function LoadingRoom() {
  return (
    <main className="loading-page" aria-live="polite">
      <div className="loading-tree"><TreePine size={54} /></div>
      <p>따뜻한 방의 불을 켜고 있어요</p>
      <span />
    </main>
  );
}

function normalizeAngle(value: number) {
  return ((value % 360) + 360) % 360;
}

function formatShortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "오늘";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "short", day: "numeric" }).format(date);
}
