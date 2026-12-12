import { NextResponse } from "next/server";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { RequestValidationError } from "@/lib/request-safety";

export const MOBILE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
};

export async function getOptionalMobileUserId(): Promise<string | null> {
  if (!isClerkConfigured() || !isDatabaseConfigured()) {
    return null;
  }
  try {
    return await syncCurrentClerkUser();
  } catch {
    return null;
  }
}

export async function requireMobileUserId(): Promise<string> {
  if (!isClerkConfigured() || !isDatabaseConfigured()) {
    throw new RequestValidationError("Account access is unavailable.", 503);
  }
  const userId = await syncCurrentClerkUser();
  if (!userId) {
    throw new RequestValidationError("Sign in required.", 401);
  }
  if (!(await canAccessLearningLibrary(userId))) {
    throw new RequestValidationError("Learning access is required.", 403);
  }
  return userId;
}

export function mobileJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: MOBILE_NO_STORE_HEADERS,
  });
}

export function mobileErrorResponse(
  error: unknown,
  fallbackMessage = "Something went wrong. Please try again.",
) {
  if (error instanceof RequestValidationError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status, headers: MOBILE_NO_STORE_HEADERS },
    );
  }
  return NextResponse.json(
    { error: fallbackMessage },
    { status: 503, headers: MOBILE_NO_STORE_HEADERS },
  );
}
