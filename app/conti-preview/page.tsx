import { notFound } from "next/navigation";
import { RotationStage } from "../../components/weekly-rotation";

export default function ContiPreviewPage() {
  if (!import.meta.env.DEV) notFound();

  return (
    <main className="auth-page conti-preview-page">
      <section className="modal-card rotation-dialog conti-preview" aria-labelledby="conti-title">
        <h1 id="conti-title">이번 주 로테 미리보기</h1>
        <RotationStage roster={{}} />
      </section>
    </main>
  );
}
