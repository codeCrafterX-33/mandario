import "./exam-detail.css";

export function ExamPaintedBackground() {
  return (
    <div className="exam-detail-background" aria-hidden="true">
      <div className="exam-detail-landscape" />
      <div className="exam-detail-mist" />
      <div className="exam-detail-wash" />
    </div>
  );
}
