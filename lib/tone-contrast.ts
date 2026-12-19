// Pinned single-syllable course takes, not sentence cuts or dictionary guesses.
// Check each replacement against its source lesson and listen to the pair before
// updating it: a matching filename alone is not proof of the spoken contour.
export type Tone = 1 | 4;
type Take = {
  tone: Tone;
  hanzi: string;
  pinyin: string;
  meaning: string;
  track: string;
  lesson: number;
  url: string;
};
const cdn = "https://res.cloudinary.com/dt4lwkxz4/video/upload/";
export const tonePairs: readonly (readonly [Take, Take])[] = [
  [
    { tone: 1, hanzi: "七", pinyin: "qī", meaning: "seven", track: "hsk-1", lesson: 4,
      url: cdn + "v1797353172/mandario/course-audio/hsk-1/word-gemini-981fd9f4843977af546c8bd6.mp3" },
    { tone: 4, hanzi: "气", pinyin: "qì", meaning: "air, breath", track: "hsk-1", lesson: 10,
      url: cdn + "v1796318277/mandario/course-audio/hsk-1/hsk1-hd4-f-24d6cc82922f.mp3" },
  ],
  [
    { tone: 1, hanzi: "书", pinyin: "shū", meaning: "book", track: "hsk-1", lesson: 6,
      url: cdn + "v1797353174/mandario/course-audio/hsk-1/word-gemini-25746e69c4c9e45a8fc4722a.mp3" },
    { tone: 4, hanzi: "树", pinyin: "shù", meaning: "tree", track: "hsk-3", lesson: 9,
      url: cdn + "v1797353207/mandario/course-audio/hsk-3/word-gemini-7ec08b423655536128c5110a.mp3" },
  ],
  [
    { tone: 1, hanzi: "包", pinyin: "bāo", meaning: "bag", track: "hsk-3", lesson: 1,
      url: cdn + "v1797353198/mandario/course-audio/hsk-3/word-gemini-4d433a55ee15132cb2ccdc10.mp3" },
    { tone: 4, hanzi: "抱", pinyin: "bào", meaning: "hug; hold in one’s arms", track: "hsk-4", lesson: 1,
      url: cdn + "v1797353217/mandario/course-audio/hsk-4/word-gemini-26c4ddec4cf8d1b3c21c6508.mp3" },
  ],
  [
    { tone: 1, hanzi: "帮", pinyin: "bāng", meaning: "to help", track: "elementary-1", lesson: 22,
      url: "/api/audio/vocabulary?key=course%2Felementary-1%2F4b353151416740ecea0587e88734a9a2dbcb03e438d50d4184bd2533b1753970.mp3" },
    { tone: 4, hanzi: "棒", pinyin: "bàng", meaning: "great; awesome; terrific", track: "hsk-4", lesson: 5,
      url: cdn + "v1797353225/mandario/course-audio/hsk-4/word-gemini-413fb582361ec2e71cf60e99.mp3" },
  ],
];
const takes = tonePairs.flat();
export const toneChoices = [
  { tone: 1, label: "First tone", shape: "High and level" },
  { tone: 4, label: "Fourth tone", shape: "Falling" },
] as const;

type Round = { order: number[]; first: Tone[]; retry: Tone[] | null; revealed: boolean };
export type ToneDrillView = {
  step: number;
  count: number;
  reviewing: boolean;
  heard: boolean;
  playing: "prompt" | Tone | null;
  error: boolean;
  storageError: boolean;
  answer: { choice: Tone; correct: boolean; item: Take; pair: readonly [Take, Take] } | null;
  summary: { first: number; total: number; missed: number; retry: number | null } | null;
};

export function toneFeedback(answer: NonNullable<ToneDrillView["answer"]>) {
  const first = answer.item.tone === 1;
  const result = answer.correct ? "Correct." : "You chose the " + (first ? "fourth" : "first") + " tone.";
  return { result, cue: "You heard the " + (first ? "first tone. The pitch stays high." : "fourth tone. The pitch falls sharply.") };
}

export function promptLabel(view: ToneDrillView) {
  if (view.error) return "Retry audio";
  if (view.playing) return "Stop audio";
  return view.heard ? "Play again" : "Play recording";
}

function fresh(): Round {
  const order = takes.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { order, first: [], retry: null, revealed: false };
}

function missed(round: Round) {
  return round.order.filter((id, i) => i < round.first.length && takes[id].tone !== round.first[i]);
}

// Only round order, responses and position are stored. Bump the key when
// reordering takes. Never restore a pending play, client-provided score or URL.
export const toneStorageKey = (userId: string) => "mandario:tone-contrast:v1:" + userId;
function restore(raw: string | null): Round {
  if (!raw || raw.length > 1024) return fresh();
  try {
    const { order, first, retry, revealed } = JSON.parse(raw);
    const valid = (a: unknown): a is Tone[] => Array.isArray(a) && a.every(t => t === 1 || t === 4);
    if (Array.isArray(order) && order.length === takes.length && new Set(order).size === order.length
      && order.every(i => Number.isInteger(i) && i >= 0 && i < takes.length)
      && valid(first) && first.length <= order.length && typeof revealed === "boolean") {
      const round = { order, first, retry, revealed };
      const count = missed(round).length;
      if ((retry === null || (first.length === order.length && count && valid(retry) && retry.length <= count))
        && (!revealed || (retry ?? first).length)) return round;
    }
  } catch { /* Discard a partial local write. */ }
  return fresh();
}

export type ToneRecorder = (url: string, ended: () => void, failed: () => void) => () => void;
type Device = {
  read: () => string | null | Promise<string | null>;
  save: (data: string) => void | Promise<void>;
  play: ToneRecorder;
};

/** Same prompts, scoring and recovery on Next and Expo. A completed take,
 * never merely starting a player, unlocks the two choices. */
export function createToneDrill(device: Device, update: (view: ToneDrillView) => void) {
  let round: Round | null = null;
  let lifecycle = 0, playback = 0;
  let heard = false, error = false, storageError = false;
  let playing: ToneDrillView["playing"] = null;
  let cancel: (() => void) | undefined;
  let writes = Promise.resolve();

  function current(r: Round) {
    const ids = r.retry ? missed(r) : r.order;
    const answers = r.retry ?? r.first;
    const index = answers.length - Number(r.revealed);
    return { ids, answers, index, id: ids[index] };
  }

  function emit() {
    if (!round) return;
    const { ids, answers, index, id } = current(round);
    const item = takes[id];
    const done = index === ids.length;
    const misses = missed(round);
    update({
      step: Math.min(index + 1, ids.length), count: ids.length, reviewing: round.retry !== null,
      heard, error, storageError, playing,
      answer: round.revealed ? { item, pair: tonePairs[Math.floor(id / 2)], choice: answers[index], correct: answers[index] === item.tone } : null,
      summary: done ? {
        first: takes.length - misses.length, total: takes.length, missed: misses.length,
        retry: round.retry === null ? null : answers.filter((t, i) => t === takes[ids[i]].tone).length,
      } : null,
    });
  }
  function stop() {
    playback++;
    playing = null;
    cancel?.();
    cancel = undefined;
  }
  let saved = "";
  function persist(r: Round) {
    const data = JSON.stringify(r);
    if (saved === data) return;
    saved = data;
    // Serialize async native saves; an older, slower write must never win.
    writes = writes.then(() => device.save(data)).catch(() => { storageError = true; emit(); });
  }
  function commit(r: Round) {
    stop();
    round = r;
    heard = error = false;
    emit();
    persist(r);
  }
  return {
    async open() {
      const key = ++lifecycle;
      let raw: string | null = null;
      try { raw = await device.read(); }
      catch { if (key === lifecycle) storageError = true; }
      if (key !== lifecycle) return;
      round = restore(raw);
      emit();
    },
    close() { lifecycle++; round = null; stop(); },
    flushed: () => writes,
    interrupt() { stop(); emit(); },
    play(compare?: Tone) {
      if (!round || round.revealed !== (compare !== undefined)) return;
      const { id } = current(round);
      if (id === undefined) return;
      const take = compare ? tonePairs[Math.floor(id / 2)].find(t => t.tone === compare) : takes[id];
      if (!take) return;
      persist(round);
      stop();
      const token = playback;
      playing = compare ?? "prompt";
      error = false;
      emit();
      const finish = (failed: boolean) => {
        if (playback !== token) return;
        playback++;
        cancel = undefined;
        playing = null;
        error = failed;
        if (!failed && !compare) heard = true;
        emit();
      };
      try {
        const dispose = device.play(take.url, () => finish(false), () => finish(true));
        if (playback === token) cancel = dispose;
      } catch { finish(true); }
    },
    choose(tone: Tone) {
      if (!round || !heard || round.revealed || (tone !== 1 && tone !== 4)) return;
      const { id, answers } = current(round);
      if (id === undefined) return;
      const field = round.retry ? "retry" : "first";
      commit({ ...round, [field]: [...answers, tone], revealed: true });
    },
    next() {
      if (round?.revealed) commit({ ...round, revealed: false });
    },
    retry() {
      if (!round || current(round).id !== undefined || !missed(round).length) return;
      commit({ ...round, retry: [], revealed: false });
    },
    restart() {
      if (round && current(round).id === undefined) commit(fresh());
    },
  };
}
