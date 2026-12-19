// Example start times in seconds for the bundled chapter MP3s.
// Update these boundaries when replacing a chapter recording.
const exampleStarts: Record<string, readonly number[]> = {
  "picture-people": [0.0, 1.368, 2.928, 4.296],
  "register-reassure": [0.0, 1.368, 2.64, 3.984],
  "food-taste": [0.0, 0.936, 2.184, 3.672, 4.92],
  "sentence-question-words": [0.0, 1.32, 2.52, 4.41],
  "family-siblings": [0.0, 1.128, 2.352, 3.36, 4.416],
  "family-introductions": [0.0, 1.368, 2.784, 4.644, 6.674],
  "directions-places": [0.0, 1.32, 2.664, 3.936, 5.886],
  "directions-distance": [0.0, 1.248, 2.208, 3.648, 5.354],
  "colours-shape": [0.0, 1.665, 3.465, 5.295],
  "colours-compare": [0.0, 1.152, 2.208, 3.552, 6.057],
  "colours-choose": [0.0, 1.272, 2.376, 4.331],
  "expressions-greet": [0.0, 1.656, 3.339, 4.443],
  "expressions-sorry": [0.0, 1.368, 3.153],
  "expressions-agree": [0.0, 1.536, 2.688, 4.008],
  "slang-numbers": [0.0, 1.104, 2.654],
  "survival-airport": [0.0, 1.344, 2.664, 4.176],
  "particle-le-event": [0.0, 1.272, 2.592, 4.607],
  "particle-le-change": [0.0, 1.584, 3.244, 5.029],
  "particle-le-negative": [0.0, 1.536, 3.041, 4.976],
  "particle-le-soon": [0.0, 1.512, 3.382, 5.237],
  "particle-le-duration": [0.0, 0.864, 2.459, 4.854],
  "picture-drinks": [0.0, 1.128, 2.472, 4.207],
  "picture-position": [0.0, 1.56, 3.43, 5.31],
  "bootcamp-hours": [0.0, 5.09, 9.255],
  "bootcamp-story": [0.0, 8.355, 13.7],
  "neutral": [0.0, 1.272, 2.544, 3.768, 5.136],
  "survival-transport": [0.0, 1.296, 3.024, 4.08, 6.11],
  "bootcamp-phone": [0.0, 4.375, 7.6, 10.245],
  "four-tones": [0.0, 1.8902, 2.5703, 4.9482],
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
