import { syncCurrentClerkUser } from '@/lib/clerk-user-sync';
import { canAccessLearningLibrary } from '@/lib/course-membership';
import { isClerkConfigured, isDatabaseConfigured } from '@/lib/env-flags';
import { prismadb } from '@/lib/prismadb';
import { readCharacterWritingProgress, saveCharacterWritingProgress } from '@/lib/character-lab-progress-store';
import { assertSameOrigin, readBoundedJson, RequestValidationError } from '@/lib/request-safety';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

async function activeAccount() {
  if (!isClerkConfigured() || !isDatabaseConfigured()) throw new RequestValidationError('Account access is unavailable.', 503);
  const id = await syncCurrentClerkUser();
  if (!id) throw new RequestValidationError('Unauthorized.', 401);
  if (!(await canAccessLearningLibrary(id))) throw new RequestValidationError('Learning access is required.', 403);
  return id;
}

function failure(error: unknown) {
  return error instanceof RequestValidationError
    ? Response.json({ error: error.message }, { status: error.status, headers })
    : Response.json({ error: 'Writing progress is temporarily unavailable. Please try again.' }, { status: 503, headers });
}

export async function GET(request: Request) {
  try {
    const id = await activeAccount();
    const expected = new URL(request.url).searchParams.get('accountId');
    if (expected !== null && expected !== id) throw new RequestValidationError('The signed-in account changed.', 403);
    return Response.json(await readCharacterWritingProgress(prismadb, id), { headers });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const id = await activeAccount();
    const body = await readBoundedJson(request, 65_536);
    return Response.json(await saveCharacterWritingProgress(prismadb, id, body), { headers });
  } catch (error) { return failure(error); }
}
