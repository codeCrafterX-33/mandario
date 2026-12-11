import type { ListeningEpisode } from './listening-curriculum';

const tasks: Record<string, string> = {
  'hsk1-cafe': 'Order a drink of your choice and ask the price in Mandarin.',
  'hsk2-01-morning-call': 'Tell your friend where you are this morning and when your day usually starts.',
  'hsk3-01-weekend-plan': 'Suggest a weekend plan that fits your own schedule and give a reason.',
  'hsk4-01-keeping-in-touch': 'Describe how you keep in touch with someone who lives far away.',
  'hsk5-check-before-sharing-lab': 'Tell the group whether you would share the notice. Name one detail you would verify first.',
  'hsk6-a-trial-in-the-market-lab': 'Explain what a two-week trial tells you about the market and what still remains uncertain.',
};

export function speakingChallenge(episode: ListeningEpisode) {
  const nextSpeaker = (i: number) => i + 1 < episode.lines.length && episode.lines[i][0] !== episode.lines[i + 1][0];
  let cue = episode.lines.findIndex((line, i) => nextSpeaker(i) && /[？?]/.test(line[1]));
  if (cue === -1) cue = episode.lines.findIndex((_, i) => nextSpeaker(i));
  if (cue === -1) return null;
  return {
    cue, example: cue + 1,
    task: tasks[episode.id] ?? `Reply to ${episode.lines[cue][0]} in Mandarin. Change one detail to make the answer your own.`,
  };
}
