export const letterOrnamentKinds = [
  "wreath", "bauble", "gift", "bell", "gingerbread",
  "stocking", "reindeer", "santa", "snowman", "candy-cane",
] as const;
export type LetterOrnament = (typeof letterOrnamentKinds)[number];
export const defaultLetterOrnament: LetterOrnament = "bauble";
export const letterOrnamentNames: Record<LetterOrnament, string> = {
  wreath: "리스", bauble: "크림 구슬", gift: "선물", bell: "종", gingerbread: "진저브레드",
  stocking: "양말", reindeer: "루돌프", santa: "산타", snowman: "눈사람", "candy-cane": "지팡이 사탕",
};

const legacyLetterOrnaments: Record<string, LetterOrnament> = {
  star: "wreath", heart: "bauble", dove: "snowman", berry: "candy-cane",
};

export function letterOrnamentFor(kind: string): LetterOrnament {
  if (Object.hasOwn(letterOrnamentNames, kind)) return kind as LetterOrnament;
  return Object.hasOwn(legacyLetterOrnaments, kind) ? legacyLetterOrnaments[kind] : defaultLetterOrnament;
}

export const roomItemKinds = [
  "acoustic", "electric", "bass", "piano", "drums", "amp",
  "turntable", "music-stand", "songbook", "headphones", "carol-notes", "winter-notes",
] as const;
export type RoomItem = (typeof roomItemKinds)[number];
export const roomItemLimit = 4;
export type RoomProp = { kind: RoomItem; x: number; y: number; scale: number };
export const roomPropBounds = { xMin: 0.07, xMax: 0.93, yMin: 0.13, yMax: 0.94, scaleMin: 0.55, scaleMax: 1.65 };
const propStartingPoints = [
  { x: 0.14, y: 0.87 }, { x: 0.8, y: 0.875 },
  { x: 0.28, y: 0.935 }, { x: 0.88, y: 0.94 },
];

export function startingRoomProp(kind: RoomItem, index: number): RoomProp {
  return { kind, ...(propStartingPoints[index] ?? propStartingPoints[0]), scale: 1 };
}

export function readRoomProps(items: (RoomItem | RoomProp)[]): RoomProp[] {
  return items.map((item, index) => typeof item === "string" ? startingRoomProp(item, index) : item);
}

export function moveRoomProp(prop: RoomProp, x: number, y: number): RoomProp {
  return {
    ...prop,
    x: Math.min(roomPropBounds.xMax, Math.max(roomPropBounds.xMin, x)),
    y: Math.min(roomPropBounds.yMax, Math.max(roomPropBounds.yMin, y)),
  };
}
export const roomItemNames: Record<RoomItem, string> = {
  acoustic: "어쿠스틱 기타", electric: "일렉 기타", bass: "베이스",
  piano: "피아노", drums: "드럼", amp: "앰프", turntable: "턴테이블",
  "music-stand": "악보대", songbook: "노래책", headphones: "헤드폰",
  "carol-notes": "캐럴 음표", "winter-notes": "겨울 음표",
};
