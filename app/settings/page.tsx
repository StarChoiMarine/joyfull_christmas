import SettingsApp from "../../components/settings-app";
import { ensureProfile } from "../../lib/mvp";
import { requireChatGPTUser } from "../chatgpt-auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireChatGPTUser("/settings");
  const profile = await ensureProfile(user);
  return (
    <SettingsApp
      initialDisplayName={profile.displayName}
      canChangePassword={user.authSource === "account"}
      roomSlug={profile.roomSlug}
    />
  );
}
