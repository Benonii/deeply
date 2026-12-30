let pendingQuestion: string | null = null;

export function savePendingQuestion(question: string) {
  pendingQuestion = question;
}

export function takePendingQuestion(): string | null {
  const question = pendingQuestion;
  pendingQuestion = null;
  return question;
}
