import { requireChatGPTUser } from "./chatgpt-auth";
import RoomApp from "../components/room-app";
import VillageApp from "../components/village-app";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ room?: string | string[] }>;
}) {
  const params = await searchParams;
  const room = typeof params.room === "string" ? params.room : undefined;
  const returnTo = room ? `/?room=${encodeURIComponent(room)}` : "/";
  const user = await requireChatGPTUser(returnTo);
  return room
    ? <RoomApp initialRoom={room} isTeamAccount={user.authSource === "account"} />
    : <VillageApp isTeamAccount={user.authSource === "account"} />;
}
