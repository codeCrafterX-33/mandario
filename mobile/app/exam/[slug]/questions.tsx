import { Redirect, useLocalSearchParams } from "expo-router";

export default function ExamQuestionsLink() {
  const { slug, attemptId } = useLocalSearchParams<{ slug: string; attemptId?: string }>();
  return <Redirect href={{ pathname: "/exam/[slug]/attempt", params: { slug, attemptId } }} />;
}
