import { existsSync, statSync } from 'node:fs';
import manifest from '../content/exam-cloud-media.json';
const cloudAssets: Record<string,{bytes:number}> = manifest;
export function mediaIsPublished(url: string, localFilename: string) {
  return (cloudAssets[url]?.bytes ?? 0) > 0 || (existsSync(localFilename) && statSync(localFilename).size > 0);
}
