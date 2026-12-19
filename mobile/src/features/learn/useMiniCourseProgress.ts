import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";

export type AccountProgress = { progress: Record<string, string[]> };

export function useMiniCourseProgress() {
  const { userId, getToken } = useMandarioAuth();
  const queryKey = ["mini-course-progress", userId] as const;
  const progress = useQuery({
    queryKey, enabled: Boolean(userId),
    queryFn: async () => {
      const data = await apiFetch<AccountProgress & { userId: string }>("/api/learn/progress", { token: await getToken() });
      if (data.userId !== userId) throw new Error("Account changed");
      return data;
    },
  });
  return { progress, queryKey };
}
