import Image from "next/image";
import { miniCoursePicture } from "@/lib/mini-course-pictures";

export function MiniCoursePicture({ pictureKey }: { pictureKey?: string }) {
  const picture = miniCoursePicture(pictureKey);
  if (!picture) return null;

  return (
    <Image {...picture} width={960} height={640} sizes="(max-width: 640px) 100vw, 560px"
      className="my-3 h-auto w-full max-w-[560px] rounded-lg" />
  );
}
