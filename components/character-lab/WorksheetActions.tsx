"use client";

import { useEffect, useRef, useState } from "react";

const filename = "Mandario-worksheet.pdf";
const pdfType = "application/pdf";

export function WorksheetActions({href}: {href:string}) {
  const [supported, setSupported] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [notice, setNotice] = useState("");
  const preparation = useRef<AbortController>(null);

  useEffect(() => {
    try {
      const target = typeof File==="function" && typeof navigator.share==="function" && typeof navigator.canShare==="function";
      setSupported(target && navigator.canShare({files:[new File(["%PDF-1.4"],filename,{type:pdfType})]}));
    } catch {
      setSupported(false);
    }
    return () => preparation.current?.abort();
  },[]);

  async function share() {
    setNotice("");
    if (file) {
      try { await navigator.share({files:[file]}); }
      catch (cause) { if (!(cause instanceof Error && cause.name==="AbortError")) setNotice("Sharing isn’t available. Download the PDF instead."); }
      return;
    }
    // No PDF work on a preview. Keep the prepared file for the next tap so
    // browsers that require active user input can present their share sheet.
    if (preparation.current) return;
    const controller = new AbortController();
    preparation.current = controller;
    setPreparing(true);
    try {
      const response = await fetch(href,{signal:controller.signal,redirect:"error",cache:"no-store"});
      if (!response.ok || response.headers.get("content-type")!==pdfType) throw new Error("Couldn’t prepare PDF");
      const prepared = new File([await response.blob()],filename,{type:pdfType});
      if (controller.signal.aborted) return;
      if (!navigator.canShare({files:[prepared]})) throw new Error("File sharing unavailable");
      setFile(prepared);
      setNotice("PDF ready. Tap Share PDF.");
    } catch {
      if (!controller.signal.aborted) setNotice("Couldn’t prepare the PDF to share. Try downloading it instead.");
    } finally {
      preparation.current = null;
      if (!controller.signal.aborted) setPreparing(false);
    }
  }

  return <div className="worksheet-actions">
    <a className="character-lab-primary" href={href} download>Download PDF</a>
    {supported && <button className="character-lab-secondary" type="button" onClick={share} disabled={preparing}>
      {file ? "Share PDF" : preparing ? "Preparing PDF…" : "Prepare to share"}
    </button>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
