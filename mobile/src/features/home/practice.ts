import AsyncStorage from "@react-native-async-storage/async-storage";

export const targets = [3, 5, 10, 20];

// Number local calendar days independently of daylight saving transitions.
export function dayNumber(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

type History = { goal: number; days: Record<number, number>; today: number; items: string[] };

export function summarize(history: History, today: number) {
  let day = history.days[today] ? today : today - 1;
  const end = day;
  while (history.days[day]) day--;
  return {
    goal: history.goal,
    streak: end - day,
    week: Array.from({ length: 7 }, (_, i) => {
      const date = today - 6 + i;
      return { date, count: history.days[date] ?? 0 };
    }),
  };
}

let pending = Promise.resolve();
export function practice(userId: string, change?: { goal: number } | { item: string }, date = new Date()) {
  const key = "mandario:practice:" + userId;
  const today = dayNumber(date);
  const task = pending.then(async () => {
    const raw = await AsyncStorage.getItem(key);
    const history: History = raw ? JSON.parse(raw) : { goal: 5, days: {}, today, items: [] };
    if (history.today !== today) {
      history.today = today;
      history.items = [];
    }
    if (change && "goal" in change && targets.includes(change.goal)) history.goal = change.goal;
    if (change && "item" in change && !history.items.includes(change.item)) {
      history.items.push(change.item);
      history.days[today] = (history.days[today] ?? 0) + 1;
    }
    if (change) await AsyncStorage.setItem(key, JSON.stringify(history));
    return summarize(history, today);
  });
  pending = task.then(() => {}, () => {});
  return task;
}

export function recordPractice(userId: string | null, item: string) {
  if (userId) void practice(userId, { item }).catch(() => {});
}
