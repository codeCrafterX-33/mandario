// Example start times in seconds for the bundled chapter MP3s.
// Update these boundaries when replacing a chapter recording.
const exampleStarts: Record<string, readonly number[]> = {
  "picture-people": [0.0, 1.368, 2.928, 4.296],
  "register-reassure": [0.0, 1.368, 2.64, 3.984],
  calendar: [0.0, 1.214, 2.38, 3.45, 4.496],
  "family-household": [0.0, 1.574, 2.956, 4.338, 6.328],
  "family-partners": [0.0, 1.358, 2.932, 4.29, 5.576],
  "slang-register": [0.0, 1.334, 2.812, 4.338],
  "homophones-contrasts": [0.0, 2.0002, 4.4882, 5.6542],
  syllables: [0.0, 2.0503, 4.5882, 5.6362, 6.9962, 8.6922],
  front: [0.0, 1.624, 2.912, 4.392, 5.608, 6.872],
  tongue: [0.0, 1.288, 2.672, 3.792, 5.128, 6.344],
  glides: [0.0, 1.432, 2.528, 3.912, 5.224, 6.776],
  nasals: [0.0, 1.264, 2.648, 3.84, 4.936, 6.176],
  rounded: [0.0, 1.36, 2.48, 3.675, 4.987, 6.059],
  words: [0.0, 1.888, 3.272, 5.16, 7.0, 8.552],
  digits: [0, 1.64, 3.23, 4.78, 6.5, 8.26, 9.91, 11.41, 13.18, 14.63, 16.09],
  tens: [0, 1.73, 3.21, 5.39, 7.65],
  hundreds: [0, 1.74, 4.2, 6.64, 8.86],
  thousands: [0, 2.26, 5.18, 8.4],
  everyday: [0, 2.23, 4.72, 6.46, 8.49],
};

export function miniCourseExampleAt(chapterId: string, count: number, seconds: number | null) {
  const starts = exampleStarts[chapterId];
  if (seconds == null || starts?.length !== count) return -1;
  const next = starts.findIndex((start) => start > seconds);
  return (next === -1 ? starts.length : next) - 1;
}
