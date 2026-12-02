export type BilingualReviewUnit = {
  role: string;
  chinese: string;
  pinyin: string;
  english: string;
};

export type AnswerReviewContent = {
  units: BilingualReviewUnit[];
  guide: string;
  machineTranscript?: boolean;
  transcriptPending?: boolean;
};
