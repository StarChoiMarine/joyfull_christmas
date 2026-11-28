"use client";

import { KeyRound, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AccountActions() {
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
      <a href="/change-password" title="비밀번호 변경"><KeyRound size={16} /><span>비밀번호</span></a>
      <button type="button" disabled={busy} onClick={() => void logout()} title="로그아웃"><LogOut size={16} /><span>로그아웃</span></button>
    </div>
  );
}
