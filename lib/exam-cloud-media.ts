import { createHash } from "node:crypto";
import media from "@/content/exam-cloud-media.json";

type CloudAsset = { publicId: string; version: number; format: string; resourceType?: string };
const assets: Record<string, CloudAsset> = media;

// Keep private Cloudinary URLs behind the existing authenticated media endpoint.
export function examCloudMediaUrl(slug: string, file: string): string | null {
  const asset = assets[`/api/exam-media/${slug}/${file}`];
  if (!asset) return null;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !secret) throw new Error("Cloudinary exam media configuration missing");
  const resourceType = asset.resourceType === "video" ? "video" : "image";
  const source = `${asset.publicId}.${asset.format}`;
  const signature = createHash("sha1").update(source + secret).digest("base64url").slice(0, 8);
  return `https://res.cloudinary.com/${cloud}/${resourceType}/authenticated/s--${signature}--/v${asset.version}/${source}`;
}
