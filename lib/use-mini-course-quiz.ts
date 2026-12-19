import { useRef, useState } from "react";
import type { QuizQuestion, QuizResult } from "./mini-course-quiz";

type Start = { attempt: string; questions: QuizQuestion[] };

export function useMiniCourseQuiz(request: (payload: object) => Promise<unknown>, onSaved: (result: QuizResult) => void) {
  const [attempt, setAttempt] = useState<Start>();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<QuizResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const question = attempt?.questions[index];
  const count = Object.keys(answers).length;

  async function run(submit: boolean) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (submit && attempt) {
        const response = await request({
          attempt: attempt.attempt,
          answers: Array.from({ length: attempt.questions.length }, (_, id) => answers[id]),
        }) as QuizResult;
        setResult(response);
        onSaved(response);
      } else {
        const response = await request({}) as Start;
        setAttempt(response);
        setAnswers({});
        setIndex(0);
        setResult(undefined);
      }
    } catch {
      setError(submit ? "Your score could not be saved. Try submitting again." : "The quiz could not load. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { attempt, index, setIndex, answers, result, busy, error, question, count, run,
    answer(value: string) {
      if (question && !pending.current) setAnswers(previous => ({ ...previous, [question.id]: value }));
    },
  };
}
