// Keep course artwork, titles and real navigation outside the pending regions.
// These shapes share the finished workbook's responsive layout and never focus.
export function PendingQuizCounts({ elementary }: { elementary: boolean }) {
  return (
    <span data-skeleton="quiz-counts">
      {!elementary && <span role="status" className="sr-only">Loading quiz counts…</span>}
      <span aria-hidden="true"> · <span className="qdesk-blank qdesk-count-blank" /></span>
      {!elementary && <span aria-hidden="true"> · <span className="qdesk-blank qdesk-drill-blank" /></span>}
    </span>
  );
}

export function PendingWorkbookDetails() {
  return (
    <p data-skeleton="quiz-details" aria-hidden="true">
      <span className="qdesk-blank" /> <span className="qdesk-blank" />
    </p>
  );
}

export function PendingWorkbook({ elementary, level }: { elementary: boolean; level?: number }) {
  const label = elementary ? "Elementary" : level ? `HSK ${level}` : "HSK";
  return (
    <>
      <span className="sr-only" role="status">Loading {label} checkpoints…</span>
      <div
        className="qdesk-workbook qdesk-pending"
        data-skeleton={elementary ? "quiz-elementary" : "quiz-hsk"}
        aria-hidden="true"
      >
        {!elementary && (
          <div className="qdesk-index">
            <h2>Unit checkpoints</h2>
            <span className="qdesk-jump"><span className="qdesk-blank" /></span>
            <div className="qdesk-levels">
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index} className="qdesk-level-blank"><span className="qdesk-blank" /></span>
              ))}
            </div>
          </div>
        )}
        <div className="qdesk-pages">
          <div className="qdesk-section">
            <header>
              <h2>
                {elementary
                  ? <><span className="qdesk-seal" lang="zh-Hans">综合</span> Unit checkpoints</>
                  : <><span className="qdesk-blank qdesk-seal-blank" /> {label}</>}
              </h2>
            </header>
            {Array.from({ length: elementary ? 6 : 4 }, (_, index) => (
              <div className="qdesk-entry" key={index}>
                <span className="qdesk-blank qdesk-plate" />
                <span className="qdesk-topic">
                  <span className="qdesk-blank" />
                  <span className="qdesk-blank" />
                  <span className="qdesk-blank" />
                </span>
                <span className="qdesk-actions">
                  <span className="qdesk-blank" />
                  <span className="qdesk-blank" />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
