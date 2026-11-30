const localDateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function formatter(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    throw new Error("Choose a valid IANA timezone, such as America/Toronto.");
  }
}

function partsAt(value: Date, timeZone: string): DateParts {
  const entries = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(value)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
  return {
    year: entries.year,
    month: entries.month,
    day: entries.day,
    hour: entries.hour,
    minute: entries.minute,
    second: entries.second,
  };
}

function sameParts(left: DateParts, right: DateParts) {
  return Object.keys(left).every(
    (key) => left[key as keyof DateParts] === right[key as keyof DateParts],
  );
}

export function parseZonedDateTime(value: string, timeZone: string) {
  const match = localDateTimePattern.exec(value);
  if (!match) throw new Error("Enter a valid date and time.");
  const desired: DateParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? 0),
  };
  const desiredTimestamp = Date.UTC(
    desired.year,
    desired.month - 1,
    desired.day,
    desired.hour,
    desired.minute,
    desired.second,
  );
  let timestamp = desiredTimestamp;

  for (let iteration = 0; iteration < 4; iteration += 1) {
    const actual = partsAt(new Date(timestamp), timeZone);
    const actualTimestamp = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    const next = timestamp + desiredTimestamp - actualTimestamp;
    if (next === timestamp) break;
    timestamp = next;
  }

  const result = new Date(timestamp);
  if (!sameParts(partsAt(result, timeZone), desired)) {
    throw new Error("That local time does not exist in the selected timezone.");
  }
  return result;
}

export function formatZonedDateTime(value: Date, timeZone: string) {
  const parts = partsAt(value, timeZone);
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}
