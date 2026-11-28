"use client";

import { LogIn, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import NotificationsMenu from "./notifications-menu";

export default function AccountActions({ isTeamAccount, onRoomActivity }: { isTeamAccount: boolean; onRoomActivity?: () => void }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="account-controls">
      <NotificationsMenu onRoomActivity={onRoomActivity} />
      <Link href="/settings" title="환경설정" aria-label="환경설정"><Settings size={17} /><span>환경설정</span></Link>
      {isTeamAccount ? (
        <button type="button" disabled={busy} onClick={() => void logout()} title="로그아웃" aria-label="로그아웃"><LogOut size={16} /><span>로그아웃</span></button>
      ) : (
        <Link href="/login" title="팀원 로그인" aria-label="팀원 로그인"><LogIn size={16} /><span>로그인</span></Link>
      )}
    </div>
  );
}
