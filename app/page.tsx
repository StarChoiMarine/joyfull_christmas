import { redirect } from "next/navigation";
import { requireChatGPTUser } from "./chatgpt-auth";
import RoomApp from "../components/room-app";
import VillageApp from "../components/village-app";
import { findActiveRoomOwner } from "../lib/mvp";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ room?: string | string[]; open?: string | string[] }>;
}) {
  const params = await searchParams;
  const room = typeof params.room === "string" ? params.room.trim() : undefined;
  const panel = params.open === "inbox" || params.open === "prayerList" ? params.open : null;
  const returnTo = room ? `/?room=${encodeURIComponent(room)}${panel ? `&open=${panel}` : ""}` : "/";
  const user = await requireChatGPTUser(returnTo);
  const isTeamAccount = user.authSource === "account";
  if (!room) return <VillageApp isTeamAccount={isTeamAccount} />;

  const owner = await findActiveRoomOwner(room);
  if (!owner) redirect("/");
  return <RoomApp initialRoom={room} initialPanel={owner.userId === user.userId ? panel : null} isTeamAccount={isTeamAccount} />;
}
