"use client";

import { Download, Play, Square } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { strokeGifGroups, worksheetPath } from "@/lib/worksheet-input";

type Props = { characters: readonly string[]; id?: string; className?: string };

export function StrokeGifExport({characters, id, className}: Props) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function show() {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    dialog.current.scrollTo(0, 0);
    setOpen(true);
  }

  useEffect(() => {
    if (!id) return;
    function onFragment() {
      if (window.location.hash === "#" + id) show();
    }
    onFragment();
    window.addEventListener("hashchange", onFragment);
    return () => window.removeEventListener("hashchange", onFragment);
  }, [id]);

  if (!characters.length) return null;
  return <>
    <button id={id} ref={trigger} type="button" aria-haspopup="dialog"
      className={(className ?? "character-lab-secondary") + " stroke-gif-launch"} onClick={show}>
      <Download size={17} aria-hidden="true" /> Download animated GIF
    </button>
    <dialog ref={dialog} className="stroke-gif" aria-labelledby={title}
      onClose={() => {
        setOpen(false);
        if (id && window.location.hash === "#" + id) {
          history.replaceState(history.state, "", window.location.pathname + window.location.search);
        }
        trigger.current?.focus({preventScroll: true});
      }}>
      <header>
        <h2 id={title}>Stroke order GIF</h2>
        <button type="button" className="character-lab-text-button" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      {open && <GifSettings key={characters.join("")} characters={characters} />}
    </dialog>
  </>;
}

function GifSettings({characters}: Props) {
  const [part, setPart] = useState(0);
  const [speed, setSpeed] = useState("1");
  const [grid, setGrid] = useState(true);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const groups = strokeGifGroups(characters);
  const glyphs = groups[part];
  const query = new URLSearchParams({characters: glyphs, speed, grid: grid ? "1" : "0"});
  const href = worksheetPath + "/gif?" + query;

  return <>
    {groups.length > 1 ? <div className="stroke-gif__sets">
      <p>Up to six characters per GIF. Choose a set to download.</p>
      <div role="group" aria-label="Characters to animate">{groups.map((group,i) =>
        <button type="button" key={i} className="character-lab-secondary" aria-pressed={part === i} onClick={() => setPart(i)}>
          {i + 1}. <span lang="zh">{group}</span>
        </button>)}</div>
    </div> : <p className="stroke-gif__glyphs" lang="zh">{glyphs}</p>}
    <div className="stroke-gif__body">
      <GifFile href={href} glyphs={glyphs} playing={playing} toggle={() => setPlaying(p => !p)}>
        <div className="stroke-gif__options">
          <label><span>Playback speed <strong>{speed}×</strong></span>
            <input type="range" aria-label="Playback speed" min=".5" max="2" step=".25" value={speed} aria-valuetext={speed + " times"}
              onChange={event => setSpeed(event.currentTarget.value)} />
          </label>
          <label><input type="checkbox" checked={grid} onChange={event => setGrid(event.currentTarget.checked)} />
            Writing grid</label>
        </div>
      </GifFile>
    </div>
  </>;
}

type Ready = { href: string; url: string; size: number; share?: File };

function GifFile({href, glyphs, playing, toggle, children}: {href: string; glyphs: string; playing: boolean; toggle: () => void; children: ReactNode}) {
  const [file, setFile] = useState<Ready | null>(null);
  const ready = file?.href === href ? file : null;
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [shareFailed, setShareFailed] = useState(false);
  const name = "Mandario-" + glyphs + ".gif";

  useEffect(() => {
    setFile(null);
    setError("");
    setShareFailed(false);
    const controller = new AbortController();
    let url: string | undefined;
    async function prepare() {
      const response = await fetch(href, {signal:controller.signal, cache:"no-store", redirect:"error"});
      if (controller.signal.aborted) return;
      if (response.status === 401) return setError("Sign in again to download this GIF.");
      if (!response.ok || response.headers.get("Content-Type") !== "image/gif") throw Error();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      const ready: Ready = {href, url, size: Math.max(1, Math.ceil(blob.size/1024))};
      // Preflight the actual file before the tap so iOS keeps the share gesture.
      try {
        if (typeof navigator.share === "function" && typeof navigator.canShare === "function") {
          const file = new File([blob], name, {type:"image/gif"});
          if (navigator.canShare({files:[file]})) ready.share = file;
        }
      } catch { /* File sharing is optional. */ }
      setFile(ready);
    }
    // A slider drag requests only the final speed; stale files never reappear.
    const timer = window.setTimeout(() => {
      void prepare().catch(() => {
        if (!controller.signal.aborted) setError("Couldn’t prepare this animation. Try again.");
      });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [href, name, retry]);

  async function share(file: File) {
    setShareFailed(false);
    try { await navigator.share({files:[file]}); }
    catch (cause) {
      if (!(cause instanceof Error && cause.name === "AbortError")) setShareFailed(true);
    }
  }

  return <>
    <div className="stroke-gif__stage">
      <div className="stroke-gif__preview" aria-busy={!ready && !error}>
        {ready && playing
          // Preview the exact animated blob, without sending it through a static image optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={ready.url} width={280} height={280} alt={"Stroke order for " + glyphs} />
          : <span lang="zh" aria-hidden="true">{Array.from(glyphs)[0]}</span>}
      </div>
      <button className="character-lab-text-button" type="button" disabled={!ready} onClick={toggle}>
        {playing && ready ? <><Square size={14} aria-hidden="true" /> Stop preview</>
          : <><Play size={14} aria-hidden="true" /> Play preview</>}
      </button>
    </div>
    {children}
    <div className="stroke-gif__actions">
      {ready ? <>
        <a className="character-lab-primary" href={ready.url} download={name}>
          <Download size={17} aria-hidden="true" /> Download animated GIF
        </a>
        {ready.share && <button type="button" className="character-lab-secondary" onClick={() => share(ready.share!)}>Share GIF</button>}
        <p role="status">{shareFailed ? "Couldn’t share. Download the GIF instead." : ready.size + " KB · Loops continuously"}</p>
      </> : error ? <>
        <p role="alert">{error}</p>
        <button type="button" className="character-lab-secondary" onClick={() => {setError(""); setRetry(n=>n+1);}}>Try again</button>
      </> : <p role="status">Preparing GIF…</p>}
    </div>
  </>;
}
