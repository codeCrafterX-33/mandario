import { AwsClient } from "aws4fetch";
import { isPlayableAudioKey } from "@/lib/r2-vocabulary-allowlist";
import { vocabularyObjectKey } from "@/lib/r2-vocabulary";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const clip = query.get("clip") ?? "";
  const key = query.get("key") ?? vocabularyObjectKey(clip);
  if (!key || !isPlayableAudioKey(key)) return new Response(null, { status: 404 });

  const { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  let location = query.has("key") ? "" : clip;
  if (R2_ENDPOINT && R2_BUCKET && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY) {
    const client = new AwsClient({
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    });
    const url = new URL(`${R2_BUCKET}/${key}`, R2_ENDPOINT);
    url.searchParams.set("X-Amz-Expires", "900");
    location = (await client.sign(url.toString(), { aws: { signQuery: true } })).url;
  }
  if (!location) return new Response(null, { status: 503 });
  return new Response(null, { status: 307, headers: { Location: location, "Cache-Control": "private, no-store" } });
}
