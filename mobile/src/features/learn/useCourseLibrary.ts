import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileBootstrapResponse, MobileCoursesResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { shelfLastStudied, shelfResume, studyDestination, type StudyScope } from "./courseRoutes";

export function useCourseLibrary(scope?: StudyScope) {
  const { getToken, userId } = useMandarioAuth();
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["mobile-courses", userId],
    queryFn: async () => apiFetch<MobileCoursesResponse>("/api/mobile/courses", { token: await getToken() }),
  });
  // Reuse Home's query in this account's QueryClient. The existing bootstrap
  // invalidations also refresh both scoped views after a lesson is completed.
  const study = useQuery({
    queryKey: scope ? ["mobile-bootstrap", "track", scope] : ["mobile-bootstrap"],
    queryFn: async () => apiFetch<MobileBootstrapResponse>(
      scope ? `/api/mobile/bootstrap?track=${scope}` : "/api/mobile/bootstrap",
      { token: await getToken() },
    ),
  });
  return {
    data, isLoading, isError, isFetching, refetch,
    study: {
      action: study.data?.nextAction,
      destination: studyDestination(study.data?.nextAction?.href, scope, data?.tracks),
      isLoading: study.isLoading || (!!scope && isLoading),
      isError: study.isError,
      isFetching: study.isFetching,
      refetch: study.refetch,
    },
    resume: shelfResume(study.data, data?.tracks, scope),
    courseAction: (study.data?.courseAction ?? study.data?.nextAction)?.action,
    lastStudied: userId && !data?.previewMode ? shelfLastStudied(study.data, data?.tracks, scope) : undefined,
  };
}
