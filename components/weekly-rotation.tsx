"use client";

import { Music2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { rotationRoles, weekLabel, type RotationView } from "../lib/weekly-rotation";

type EditorData = { week: string; assignments: Record<string, string>; members: { id: string; name: string }[] };
type Role = (typeof rotationRoles)[number];
const singerRoles = rotationRoles.slice(1, 5);
const bandRoles = rotationRoles.slice(5);

function Player({ role, name }: { role: Role; name?: string }) {
  return (
    <div className={`rotation-player player-${role.id} ${name ? "is-playing" : "is-empty"}`}>
      <span className="player-figure" aria-hidden="true">
        {name && <><span className="player-head"><i /><i /></span><span className="player-torso" /><span className="player-instrument">{role.id === "bass" ? "🎸" : role.instrument}</span></>}
      </span>
      <span className="player-role">{role.label}</span>
      <strong>{name || "미배정"}</strong>
    </div>
  );
}

export function WeeklyRotationDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<RotationView | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    void fetch("/api/weekly-rotation", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const data = await response.json() as RotationView & { error?: string };
      if (!response.ok) throw new Error(data.error);
      setView(data);
    }).catch(() => { if (!controller.signal.aborted) setError("로테를 불러오지 못했어요. 잠시 후 다시 열어주세요."); });
    return () => controller.abort();
  }, []);
  return (
    <dialog className="modal-card rotation-dialog" ref={dialog} aria-labelledby="rotation-title" onClose={onClose} onClick={(event) => {
      if (event.target === event.currentTarget) {
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
      }
    }}>
      <button className="modal-close" type="button" onClick={() => dialog.current?.close()} aria-label="닫기"><X size={20} /></button>
      <h2 id="rotation-title">이번 주 로테</h2>
      {view && <p className="rotation-week">{weekLabel(view.week)}</p>}
      {!view && <p role={error ? "alert" : "status"}>{error || "무대를 준비하고 있어요."}</p>}
      {view && (Object.keys(view.roster).length ? (
        <div className="rotation-stage">
          <div className="rotation-row">{bandRoles.map((role) => <Player key={role.id} role={role} name={view.roster[role.id]} />)}</div>
          <div className="rotation-row">{singerRoles.map((role) => <Player key={role.id} role={role} name={view.roster[role.id]} />)}</div>
          <div className="rotation-leader"><Player role={rotationRoles[0]} name={view.roster.leader} /></div>
        </div>
      ) : <p className="rotation-empty">이번 주 로테가 아직 등록되지 않았어요.</p>)}
    </dialog>
  );
}

export function WeeklyRotationEditor() {
  const [data, setData] = useState<EditorData | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/weekly-rotation?edit=1", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const payload = await response.json() as EditorData & { error?: string };
      if (!response.ok) throw new Error(payload.error);
      setData(payload);
    }).catch(() => { if (!controller.signal.aborted) setFeedback("로테 편집을 불러오지 못했어요."); });
    return () => controller.abort();
  }, [retry]);

  const save = async () => {
    if (!data || saving) return;
    setSaving(true);
    setFeedback("");
    try {
      const response = await fetch("/api/weekly-rotation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week: data.week, assignments: data.assignments }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error);
      setFeedback("저장했어요. 눈마을에서 이번 주 로테를 볼 수 있어요.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "로테를 저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-panel rotation-editor">
      <h2><Music2 size={21} aria-hidden="true" /> 이번 주 로테 등록</h2>
      {data && (
        <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <p className="rotation-week">{weekLabel(data.week)}</p>
          <div className="rotation-fields">
            {rotationRoles.map((role) => (
              <label key={role.id}>{role.label}
                <select disabled={saving} value={data.assignments[role.id] ?? ""} onChange={(event) => {
                  const selected = event.target.value;
                  setFeedback("");
                  setData((current) => {
                    if (!current) return current;
                    const assignments = { ...current.assignments };
                    if (selected) assignments[role.id] = selected;
                    else delete assignments[role.id];
                    return { ...current, assignments };
                  });
                }}>
                  <option value="">미배정</option>
                  {data.members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
                </select>
              </label>
            ))}
          </div>
          <button className="primary-button" type="submit" disabled={saving}>{saving ? "저장 중" : "로테 저장"}</button>
        </form>
      )}
      {!data && !feedback && <p role="status">팀원 명단을 불러오고 있어요.</p>}
      {feedback && <p role="status">{feedback}</p>}
      {!data && feedback && <button className="secondary-button" type="button" onClick={() => { setFeedback(""); setRetry((value) => value + 1); }}>다시 시도</button>}
    </section>
  );
}
