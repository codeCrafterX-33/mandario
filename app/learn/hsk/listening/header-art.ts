import type { ListeningEpisode } from "@/lib/listening-curriculum";

const illustrations: Readonly<Record<string, string>> = {
  'hsk1-cafe': 'hsk-1-coffee-poster',
  'hsk1-cafe-order': 'course/hsk-2/coffee',
  'hsk1-tea-time': 'course/hsk-3/courtyard',
  'hsk1-family-visit': 'course/hsk-3/neighbors',
  'hsk1-school-visit': 'course/hsk-2/transit',
  'hsk1-fruit-order': 'course/hsk-2/watermelon',
  'hsk1-study-together': 'hsk-1-flashcard-scene',
  'hsk1-afternoon-call': 'course/hsk-2/opinion',
  'hsk1-rainy-day': 'course/hsk-3/seasons',
  'hsk1-station-call': 'course/hsk-2/airport',
  'hsk1-everyday-new-friend': 'course/hsk-2/together',
  'hsk1-everyday-shared-meal': 'course/hsk-3/celebration',
  'hsk1-everyday-before-home': 'course/hsk-3/homecoming',

  'hsk2-01-morning-call': 'course/hsk-2/happy',
  'hsk2-02-after-school': 'course/hsk-3/study',
  'hsk2-03-introductions': 'course/hsk-3/meeting',
  'hsk2-03-before-class': 'hsk-2-study-scene',
  'hsk2-04-at-the-station': 'course/hsk-3/journey',
  'hsk2-05-a-weekend-trip': 'hsk-3-catalog-landscape',
  'hsk2-06-at-the-shop': 'course/hsk-3/shopping',
  'hsk2-07-ordering-lunch': 'course/hsk-2/dining',
  'hsk2-08-an-afternoon-plan': 'course/hsk-3/understanding',
  'hsk2-09-a-small-surprise': 'course/hsk-2/gifts',
  'hsk2-09-feeling-better': 'course/hsk-2/classroom',
  'hsk2-10-after-the-lesson': 'course/hsk-3/solving',
  'hsk2-everyday-weekend-rain': 'course/hsk-2/weather',
  'hsk2-everyday-birthday-gift': 'course/hsk-2/market',
  'hsk2-everyday-trip-back': 'listening/riverbank-v2',

  'hsk3-01-weekend-plan': 'course/hsk-3/packing',
  'hsk3-02-library-meeting': 'hsk-3-library-poster',
  'hsk3-03-guest-visit': 'course/hsk-3/hosting',
  'hsk3-03-quiet-practice': 'course/hsk-3/practice',
  'hsk3-04-feeling-better': 'listening/changing-the-plan',
  'hsk3-05-missing-key': 'listening/just-before-leaving',
  'hsk3-06-shirt-choice': 'listening/a-shirt-that-fits',
  'hsk3-07-new-neighbor': 'listening/a-neighbors-welcome',
  'hsk3-08-airport-bag': 'listening/before-takeoff',
  'hsk3-10-festival-program': 'listening/festival-afternoon',
  'hsk3-09-class-performance': 'listening/one-last-rehearsal',
  'hsk3-10-new-home-gathering': 'listening/first-evening-at-home',
  'hsk4-01-keeping-in-touch': 'listening/keeping-in-touch',
  'hsk4-02-clearing-the-air': 'listening/clearing-the-air',
  'hsk4-03-before-the-interview': 'listening/before-the-interview',
  'hsk4-04-a-better-way-to-work': 'listening/a-better-way-to-work',
  'hsk4-05-buying-what-fits': 'listening/buying-what-fits',
  'hsk4-06-a-tea-set-for-every-day': 'listening/a-tea-set-for-every-day',
  'hsk4-07-an-evening-walk': 'listening/after-a-long-day',
  'hsk4-08-by-the-river': 'listening/a-different-route',
  'hsk4-09-the-next-match': 'listening/hsk4-09-the-next-match',
  'hsk4-10-a-good-morning': 'listening/hsk4-10-a-good-morning',
  'hsk4-11-the-bookshop-circle': 'listening/hsk4-11-the-bookshop-circle',
  'hsk4-12-looking-again': 'listening/hsk4-12-looking-again',
  'hsk4-13-before-the-curtain': 'listening/hsk4-13-before-the-curtain',
  'hsk4-14-fewer-bags': 'listening/hsk4-14-fewer-bags',
  'hsk4-15-one-small-step': 'listening/hsk4-15-one-small-step',
  'hsk4-16-neighbors-show-up': 'listening/hsk4-16-neighbors-show-up',
  'hsk4-17-the-cooler-path': 'listening/hsk4-17-the-cooler-path',
  'hsk4-18-study-with-fewer-alerts': 'listening/hsk4-18-study-with-fewer-alerts',
  'hsk4-19-a-taste-of-home': 'listening/hsk4-19-a-taste-of-home',
  'hsk4-20-at-the-gate': 'listening/hsk4-20-at-the-gate',
};

export function listeningHeaderImage({ id, trackId }: ListeningEpisode, lessonNumber?: number) {
  if (lessonNumber && (trackId === 'hsk-5' || trackId === 'hsk-6')) {
    return `/images/mandario/revision/${trackId}/${String(lessonNumber).padStart(2, '0')}.webp`;
  }
  const illustration = illustrations[id];
  return illustration ? `/images/mandario/${illustration}.webp` : undefined;
}

const illustrationPositions: Readonly<Record<string, string>> = {
  'hsk4-01-keeping-in-touch': 'right top',
  'hsk4-02-clearing-the-air': 'right top',
};

export function listeningHeaderPosition(episodeId: string) {
  return illustrationPositions[episodeId];
}
