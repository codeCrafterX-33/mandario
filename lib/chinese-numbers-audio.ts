export function chineseNumbersAudioUrl(file: string) {
  const clip = `/mini-courses/chinese-numbers/${file}`;
  return "/api/audio/vocabulary?" + new URLSearchParams({ clip });
}
