export function nativeReturnPath(value: string | string[] | undefined) {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") ||
      value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return undefined;
  const pathname = value.split(/[?#]/, 1)[0];
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(pathname) || /^\/(?:sign-in|sign-up|api)(?:\/|$)/.test(pathname)) {
    return undefined;
  }
  return value;
}

type LearningParams = {
  attemptId?: string | string[];
  activity?: string | string[];
  fromLesson?: string | string[];
  returnActivity?: string | string[];
};

export function nativeLearningReturnPath(pathname: string, params: LearningParams = {}) {
  if (!nativeReturnPath(pathname)) return undefined;
  const query = new URLSearchParams();
  if (typeof params.attemptId === "string" && params.attemptId) query.set("attemptId", params.attemptId);
  else if (typeof params.activity === "string") query.set("activity", params.activity);
  if (/^\/learn\/revision\/[a-z0-9_-]+$/i.test(pathname) && params.fromLesson === "1") {
    query.set("fromLesson", "1");
    if (typeof params.returnActivity === "string" && /^[a-z0-9_-]+$/i.test(params.returnActivity)) {
      query.set("returnActivity", params.returnActivity);
    }
  }
  const suffix = query.toString();
  return nativeReturnPath(suffix ? `${pathname}?${suffix}` : pathname);
}
