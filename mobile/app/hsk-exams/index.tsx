import { Redirect, useLocalSearchParams } from "expo-router";

export default function ExamsLink() {
  const { level } = useLocalSearchParams<{ level?: string }>();
  if (level && /^[1-6]$/.test(level)) return <Redirect href={{ pathname: "/(tabs)/exams", params: { level } }} />;
  return <Redirect href="/(tabs)/exams" />;
}
