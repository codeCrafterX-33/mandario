/* eslint-disable @next/next/no-img-element -- Authenticated source scans have variable intrinsic dimensions; native images preserve natural sizing and browser credentials. */
export function QuestionMaterialImage({ src, alt }: { src: string; alt: string }) {
  const singlePicture = /-choice-\d+-[a-f]\.webp$/.test(src);
  const fullPage = src.includes("-page-");
  const size = singlePicture
    ? "max-h-48 w-auto max-w-[min(100%,18rem)]"
    : fullPage ? "h-auto w-full" : "max-h-[560px] w-auto max-w-full";

  return <img src={src} alt={alt} loading="lazy" decoding="async"
    className={`${size} rounded-xl border border-zinc-200 object-contain`} />;
}
