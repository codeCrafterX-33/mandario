import { advancedListeningEpisodes } from "./advanced-listening-curriculum";
import type { CourseTrackId } from "./chinese-course-types";
import hsk1Cafe from '@/content/listening/hsk1-cafe.json';
import hsk1CafeOrder from '@/content/listening/hsk1-cafe-order.json';
import hsk1TeaTime from '@/content/listening/hsk1-tea-time.json';
import hsk1FamilyVisit from '@/content/listening/hsk1-family-visit.json';
import hsk1SchoolVisit from '@/content/listening/hsk1-school-visit.json';
import hsk1FruitOrder from '@/content/listening/hsk1-fruit-order.json';
import hsk1StudyTogether from '@/content/listening/hsk1-study-together.json';
import hsk1AfternoonCall from '@/content/listening/hsk1-afternoon-call.json';
import hsk1RainyDay from '@/content/listening/hsk1-rainy-day.json';
import hsk1StationCall from '@/content/listening/hsk1-station-call.json';
import everydayNewFriend from '@/content/listening/hsk1-everyday-new-friend.json';
import everydaySharedMeal from '@/content/listening/hsk1-everyday-shared-meal.json';
import everydayBeforeHome from '@/content/listening/hsk1-everyday-before-home.json';
import hsk2MorningCall from '@/content/listening/hsk2-01-morning-call.json';
import hsk2AfterSchool from '@/content/listening/hsk2-02-after-school.json';
import hsk2Introductions from '@/content/listening/hsk2-03-introductions.json';
import hsk2BeforeClass from '@/content/listening/hsk2-03-before-class.json';
import hsk2AtTheStation from '@/content/listening/hsk2-04-at-the-station.json';
import hsk2AWeekendTrip from '@/content/listening/hsk2-05-a-weekend-trip.json';
import hsk2AtTheShop from '@/content/listening/hsk2-06-at-the-shop.json';
import hsk2OrderingLunch from '@/content/listening/hsk2-07-ordering-lunch.json';
import hsk2FeelingBetter from '@/content/listening/hsk2-09-feeling-better.json';
import hsk2AnAfternoonPlan from '@/content/listening/hsk2-08-an-afternoon-plan.json';
import hsk2ASmallSurprise from '@/content/listening/hsk2-09-a-small-surprise.json';
import hsk2AfterTheLesson from '@/content/listening/hsk2-10-after-the-lesson.json';
import hsk2EverydayWeekendRain from '@/content/listening/hsk2-everyday-weekend-rain.json';
import hsk2EverydayBirthdayGift from '@/content/listening/hsk2-everyday-birthday-gift.json';
import hsk2EverydayTripBack from '@/content/listening/hsk2-everyday-trip-back.json';
import hsk3WeekendPlan from '@/content/listening/hsk3-01-weekend-plan.json';
import hsk3LibraryMeeting from '@/content/listening/hsk3-02-library-meeting.json';
import hsk3GuestVisit from '@/content/listening/hsk3-03-guest-visit.json';
import hsk3QuietPractice from '@/content/listening/hsk3-03-quiet-practice.json';
import hsk3FeelingBetter from '@/content/listening/hsk3-04-feeling-better.json';
import hsk3MissingKey from '@/content/listening/hsk3-05-missing-key.json';
import hsk3ShirtChoice from '@/content/listening/hsk3-06-shirt-choice.json';
import hsk3NewNeighbor from '@/content/listening/hsk3-07-new-neighbor.json';
import hsk3AirportBag from '@/content/listening/hsk3-08-airport-bag.json';
import hsk3FestivalProgram from '@/content/listening/hsk3-10-festival-program.json';
import hsk3ClassPerformance from '@/content/listening/hsk3-09-class-performance.json';
import hsk3NewHome from '@/content/listening/hsk3-10-new-home-gathering.json';

import hsk4KeepingInTouch from '@/content/listening/hsk4-01-keeping-in-touch.json';
import hsk4ClearingTheAir from '@/content/listening/hsk4-02-clearing-the-air.json';
import hsk4BeforeTheInterview from '@/content/listening/hsk4-03-before-the-interview.json';
import hsk4BetterWayToWork from '@/content/listening/hsk4-04-a-better-way-to-work.json';
import hsk4BuyingWhatFits from '@/content/listening/hsk4-05-buying-what-fits.json';
import hsk4TeaSet from '@/content/listening/hsk4-06-a-tea-set-for-every-day.json';
import hsk4EveningWalk from '@/content/listening/hsk4-07-an-evening-walk.json';
import hsk4River from '@/content/listening/hsk4-08-by-the-river.json';
import hsk4Episode9 from '@/content/listening/hsk4-09-the-next-match.json';
import hsk4Episode10 from '@/content/listening/hsk4-10-a-good-morning.json';
import hsk4Episode11 from '@/content/listening/hsk4-11-the-bookshop-circle.json';
import hsk4Episode12 from '@/content/listening/hsk4-12-looking-again.json';
import hsk4Episode13 from '@/content/listening/hsk4-13-before-the-curtain.json';
import hsk4Episode14 from '@/content/listening/hsk4-14-fewer-bags.json';
import hsk4Episode15 from '@/content/listening/hsk4-15-one-small-step.json';
import hsk4Episode16 from '@/content/listening/hsk4-16-neighbors-show-up.json';
import hsk4Episode17 from '@/content/listening/hsk4-17-the-cooler-path.json';
import hsk4Episode18 from '@/content/listening/hsk4-18-study-with-fewer-alerts.json';
import hsk4Episode19 from '@/content/listening/hsk4-19-a-taste-of-home.json';
import hsk4Episode20 from '@/content/listening/hsk4-20-at-the-gate.json';

export type ListeningEpisode = Omit<typeof hsk1Cafe, 'prerequisite'> & {
  /** Optional course link; standalone scenes have an authoring vocabulary ceiling instead. */
  id: string;
  trackId: Exclude<CourseTrackId, 'elementary-1'>;
  targetSeconds?: number;
  intentCues?: string[];
  preListen?: Array<{ chinese: string; pinyin: string; english: string }>;
} & ({ prerequisite: string; vocabularyThrough?: string } | { prerequisite?: undefined; vocabularyThrough: string });

export const listeningEpisodes: ListeningEpisode[] = [
  { ...hsk1Cafe, id: 'hsk1-cafe', trackId: 'hsk-1' },
  { ...hsk1CafeOrder, id: 'hsk1-cafe-order', trackId: 'hsk-1' },
  { ...hsk1TeaTime, id: 'hsk1-tea-time', trackId: 'hsk-1' },
  { ...hsk1FamilyVisit, id: 'hsk1-family-visit', trackId: 'hsk-1' },
  { ...hsk1SchoolVisit, id: 'hsk1-school-visit', trackId: 'hsk-1' },
  { ...hsk1FruitOrder, id: 'hsk1-fruit-order', trackId: 'hsk-1' },
  { ...hsk1StudyTogether, id: 'hsk1-study-together', trackId: 'hsk-1' },
  { ...hsk1AfternoonCall, id: 'hsk1-afternoon-call', trackId: 'hsk-1' },
  { ...hsk1RainyDay, id: 'hsk1-rainy-day', trackId: 'hsk-1' },
  { ...hsk1StationCall, id: 'hsk1-station-call', trackId: 'hsk-1' },
  { ...everydayNewFriend, id: 'hsk1-everyday-new-friend', trackId: 'hsk-1' },
  { ...everydaySharedMeal, id: 'hsk1-everyday-shared-meal', trackId: 'hsk-1' },
  { ...everydayBeforeHome, id: 'hsk1-everyday-before-home', trackId: 'hsk-1' },
  { ...hsk2MorningCall, id: 'hsk2-01-morning-call', trackId: 'hsk-2' },
  { ...hsk2AfterSchool, id: 'hsk2-02-after-school', trackId: 'hsk-2' },
  { ...hsk2Introductions, id: 'hsk2-03-introductions', trackId: 'hsk-2' },
  { ...hsk2BeforeClass, id: 'hsk2-03-before-class', trackId: 'hsk-2' },
  { ...hsk2AtTheStation, id: 'hsk2-04-at-the-station', trackId: 'hsk-2' },
  { ...hsk2AWeekendTrip, id: 'hsk2-05-a-weekend-trip', trackId: 'hsk-2' },
  { ...hsk2AtTheShop, id: 'hsk2-06-at-the-shop', trackId: 'hsk-2' },
  { ...hsk2OrderingLunch, id: 'hsk2-07-ordering-lunch', trackId: 'hsk-2' },
  { ...hsk2FeelingBetter, id: 'hsk2-09-feeling-better', trackId: 'hsk-2' },
  { ...hsk2AnAfternoonPlan, id: 'hsk2-08-an-afternoon-plan', trackId: 'hsk-2' },
  { ...hsk2ASmallSurprise, id: 'hsk2-09-a-small-surprise', trackId: 'hsk-2' },
  { ...hsk2AfterTheLesson, id: 'hsk2-10-after-the-lesson', trackId: 'hsk-2' },
  { ...hsk2EverydayWeekendRain, id: 'hsk2-everyday-weekend-rain', trackId: 'hsk-2' },
  { ...hsk2EverydayBirthdayGift, id: 'hsk2-everyday-birthday-gift', trackId: 'hsk-2' },
  { ...hsk2EverydayTripBack, id: 'hsk2-everyday-trip-back', trackId: 'hsk-2' },
  { ...hsk3WeekendPlan, id: 'hsk3-01-weekend-plan', trackId: 'hsk-3' },
  { ...hsk3LibraryMeeting, id: 'hsk3-02-library-meeting', trackId: 'hsk-3' },
  { ...hsk3GuestVisit, id: 'hsk3-03-guest-visit', trackId: 'hsk-3' },
  { ...hsk3QuietPractice, id: 'hsk3-03-quiet-practice', trackId: 'hsk-3' },
  { ...hsk3FeelingBetter, id: 'hsk3-04-feeling-better', trackId: 'hsk-3' },
  { ...hsk3MissingKey, id: 'hsk3-05-missing-key', trackId: 'hsk-3' },
  { ...hsk3ShirtChoice, id: 'hsk3-06-shirt-choice', trackId: 'hsk-3' },
  { ...hsk3NewNeighbor, id: 'hsk3-07-new-neighbor', trackId: 'hsk-3' },
  { ...hsk3AirportBag, id: 'hsk3-08-airport-bag', trackId: 'hsk-3' },
  { ...hsk3FestivalProgram, id: 'hsk3-10-festival-program', trackId: 'hsk-3' },
  { ...hsk3ClassPerformance, id: 'hsk3-09-class-performance', trackId: 'hsk-3' },
  { ...hsk3NewHome, id: 'hsk3-10-new-home-gathering', trackId: 'hsk-3' },
  { ...hsk4KeepingInTouch, id: 'hsk4-01-keeping-in-touch', trackId: 'hsk-4' },
  { ...hsk4ClearingTheAir, id: 'hsk4-02-clearing-the-air', trackId: 'hsk-4' },
  { ...hsk4BeforeTheInterview, id: 'hsk4-03-before-the-interview', trackId: 'hsk-4' },
  { ...hsk4BetterWayToWork, id: 'hsk4-04-a-better-way-to-work', trackId: 'hsk-4' },
  { ...hsk4BuyingWhatFits, id: 'hsk4-05-buying-what-fits', trackId: 'hsk-4' },
  { ...hsk4TeaSet, id: 'hsk4-06-a-tea-set-for-every-day', trackId: 'hsk-4' },
  { ...hsk4EveningWalk, id: 'hsk4-07-an-evening-walk', trackId: 'hsk-4' },
  { ...hsk4River, id: 'hsk4-08-by-the-river', trackId: 'hsk-4' },
  { ...hsk4Episode9, id: 'hsk4-09-the-next-match', trackId: 'hsk-4' },
  { ...hsk4Episode10, id: 'hsk4-10-a-good-morning', trackId: 'hsk-4' },
  { ...hsk4Episode11, id: 'hsk4-11-the-bookshop-circle', trackId: 'hsk-4' },
  { ...hsk4Episode12, id: 'hsk4-12-looking-again', trackId: 'hsk-4' },
  { ...hsk4Episode13, id: 'hsk4-13-before-the-curtain', trackId: 'hsk-4' },
  { ...hsk4Episode14, id: 'hsk4-14-fewer-bags', trackId: 'hsk-4' },
  { ...hsk4Episode15, id: 'hsk4-15-one-small-step', trackId: 'hsk-4' },
  { ...hsk4Episode16, id: 'hsk4-16-neighbors-show-up', trackId: 'hsk-4' },
  { ...hsk4Episode17, id: 'hsk4-17-the-cooler-path', trackId: 'hsk-4' },
  { ...hsk4Episode18, id: 'hsk4-18-study-with-fewer-alerts', trackId: 'hsk-4' },
  { ...hsk4Episode19, id: 'hsk4-19-a-taste-of-home', trackId: 'hsk-4' },
  { ...hsk4Episode20, id: 'hsk4-20-at-the-gate', trackId: 'hsk-4' },
  ...advancedListeningEpisodes,
];

export function findListeningEpisode(id: string) {
  return listeningEpisodes.find(episode => episode.id === id);
}

export function listeningEpisodeHref(trackId: ListeningEpisode['trackId'], episodeId?: string) {
  const episodes = listeningEpisodes.filter(episode => episode.trackId === trackId);
  const index = episodes.findIndex(episode => episode.id === episodeId);
  return `/learn/hsk/listening?track=${trackId}${index >= 0 ? `&episode=${index + 1}` : ''}`;
}
