
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/ui/PageShell";
import { fetchWords } from "@/lib/queries";
import type { GenkiWord } from "@/types/genki";

type QuizType = "vocab" | "kanji";

type Direction =
  | "English → Japanese"
  | "Japanese → English"
  | "Kanji → Reading";

type Entry = {
  id: string;
  english: string;
  japanese: string;
  japaneseVariants: string[];
  kanji: string;
};

type QuizQuestion = {
  id: string;
  direction: Direction;
  prompt: string;
  correctAnswer: string;
  options: string[];
};

type Attempt = {
  question: QuizQuestion;
  selected: string;
  correct: boolean;
};

const LETTERS = ["A", "B", "C", "D"];

// Show feedback for 1.5 seconds before continuing.
const ANSWER_DELAY = 1500;

function normalized(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function japaneseAnswers(value: string | null | undefined) {
  return (value || "")
    .split(/[;|,、／/]/)
    .map((answer) => answer.trim())
    .filter(Boolean);
}

function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function entriesFor(words: GenkiWord[]): Entry[] {
  return words
    .map((word) => {
      const japaneseVariants = japaneseAnswers(
        word.japanese || word.hiragana
      );

      return {
        id: word.id,
        english: (word.english || "").trim(),
        japanese: japaneseVariants[0] || "",
        japaneseVariants,
        kanji: (word.kanji || word.english || "").trim(),
      };
    })
    .filter((entry) => entry.english && entry.japanese);
}

function buildQuestion(
  entry: Entry,
  entries: Entry[],
  direction: Direction
): QuizQuestion | null {
  const isEnglishToJapanese =
    direction === "English → Japanese";

  const isJapaneseToEnglish =
    direction === "Japanese → English";

  const prompt = isEnglishToJapanese
    ? entry.english
    : isJapaneseToEnglish
      ? entry.japanese
      : entry.kanji;

  const correctAnswer = isJapaneseToEnglish
    ? entry.english
    : entry.japanese;

  if (!prompt || !correctAnswer) return null;

  const promptKey = normalized(prompt);
  const answerKey = normalized(correctAnswer);

  const correctAliases = new Set(
    (
      isJapaneseToEnglish
        ? [entry.english]
        : entry.japaneseVariants
    ).map(normalized)
  );

  // Avoid questions where the same prompt has
  // conflicting correct answers in the lesson.
  const promptIsAmbiguous = entries.some((other) => {
    if (other.id === entry.id) return false;

    const otherPrompt = isEnglishToJapanese
      ? other.english
      : isJapaneseToEnglish
        ? other.japanese
        : other.kanji;

    const otherAnswer = isJapaneseToEnglish
      ? other.english
      : other.japanese;

    return (
      normalized(otherPrompt) === promptKey &&
      normalized(otherAnswer) !== answerKey
    );
  });

  if (promptIsAmbiguous) return null;

  const distractors = shuffled(entries)
    .filter((other) => other.id !== entry.id)
    .filter((other) => {
      if (
        isEnglishToJapanese &&
        normalized(other.english) === promptKey
      ) {
        return false;
      }

      if (
        isJapaneseToEnglish &&
        normalized(other.japanese) === promptKey
      ) {
        return false;
      }

      if (
        !isEnglishToJapanese &&
        !isJapaneseToEnglish &&
        normalized(other.kanji) === promptKey
      ) {
        return false;
      }

      return true;
    })
    .map((other) =>
      isJapaneseToEnglish ? other.english : other.japanese
    )
    .filter(
      (answer) =>
        answer && !correctAliases.has(normalized(answer))
    );

  const uniqueDistractors: string[] = [];
  const used = new Set(correctAliases);

  for (const answer of distractors) {
    const key = normalized(answer);

    if (used.has(key)) continue;

    used.add(key);
    uniqueDistractors.push(answer);

    if (uniqueDistractors.length === 3) break;
  }

  // Every question must have four distinct answers.
  if (uniqueDistractors.length !== 3) return null;

  return {
    id: `${entry.id}:${direction}`,
    direction,
    prompt,
    correctAnswer,
    options: shuffled([correctAnswer, ...uniqueDistractors]),
  };
}

function makeQuestions(
  words: GenkiWord[],
  type: QuizType
): QuizQuestion[] {
  const entries = entriesFor(words);

  return shuffled(entries)
    .map((entry) => {
      if (type === "kanji") {
        return buildQuestion(
          entry,
          entries,
          "Kanji → Reading"
        );
      }

      // Randomly mix both vocabulary directions.
      // The direction will NOT be displayed on screen.
      const directions: Direction[] =
        Math.random() < 0.5
          ? ["English → Japanese", "Japanese → English"]
          : ["Japanese → English", "English → Japanese"];

      return (
        buildQuestion(entry, entries, directions[0]) ||
        buildQuestion(entry, entries, directions[1])
      );
    })
    .filter(
      (question): question is QuizQuestion =>
        question !== null
    );
}

function lessonName(
  book: number,
  routeChapter: number,
  dbChapter: number
) {
  if (book === 3 || book === 4) {
    const part = dbChapter > 6 ? 2 : 1;

    const lesson =
      (dbChapter > 6 ? dbChapter - 6 : dbChapter) +
      (book === 4 ? 6 : 0);

    return `Lesson ${lesson}.${part}`;
  }

  if (dbChapter === -1) return "Writing";

  return `Lesson ${routeChapter}`;
}

export function ABCDQuiz({
  book,
  chapter,
  routeChapter,
  type,
}: {
  book: number;
  chapter: number;
  routeChapter: number;
  type: QuizType;
}) {
  const [words, setWords] = useState<GenkiWord[]>([]);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [finished, setFinished] = useState(false);

  // Pokotoba's existing sound effects.
  const correctSoundRef = useRef<HTMLAudioElement | null>(null);
  const wrongSoundRef = useRef<HTMLAudioElement | null>(null);

  // Automatic transition timer.
  const nextQuestionTimerRef = useRef<
    ReturnType<typeof setTimeout> | null
  >(null);

  // Prevent multiple answers being selected.
  const answerLockedRef = useRef(false);

  const backHref = `/genki/${book}/chapter/${routeChapter}`;

  const title = lessonName(book, routeChapter, chapter);
  const isKanji = type === "kanji";

  const current = questions[index];

  const score = attempts.filter(
    (attempt) => attempt.correct
  ).length;

  const answered = selected !== null;

  const progress = questions.length
    ? ((index + (answered ? 1 : 0)) / questions.length) * 100
    : 0;

  function clearNextQuestionTimer() {
    if (nextQuestionTimerRef.current !== null) {
      clearTimeout(nextQuestionTimerRef.current);
      nextQuestionTimerRef.current = null;
    }
  }

  // Initialize the same sounds used by TypingTest.
  useEffect(() => {
    correctSoundRef.current = new Audio("/sounds/correct.wav");
    wrongSoundRef.current = new Audio("/sounds/wrong.mp3");

    correctSoundRef.current.volume = 0.65;
    wrongSoundRef.current.volume = 0.65;

    correctSoundRef.current.preload = "auto";
    wrongSoundRef.current.preload = "auto";

    return () => {
      clearNextQuestionTimer();

      correctSoundRef.current?.pause();
      wrongSoundRef.current?.pause();

      correctSoundRef.current = null;
      wrongSoundRef.current = null;
    };
  }, []);

  function playAnswerSound(correct: boolean) {
    const sound = correct
      ? correctSoundRef.current
      : wrongSoundRef.current;

    if (!sound) return;

    sound.pause();
    sound.currentTime = 0;

    sound.play().catch(() => {
      // Browser may block playback before interaction.
    });
  }

  // Fetch only the relevant words from Supabase.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      clearNextQuestionTimer();
      answerLockedRef.current = false;

      setLoading(true);
      setError("");

      try {
        const data = isKanji
          ? await fetchWords(
              book,
              chapter,
              "kanji",
              "back"
            )
          : await fetchWords(
              book,
              chapter,
              "vocab",
              "all",
              null,
              false
            );

        if (cancelled) return;

        setWords(data);
        setQuestions(makeQuestions(data, type));

        setIndex(0);
        setSelected(null);
        setAttempts([]);
        setFinished(false);

        answerLockedRef.current = false;
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not load the quiz."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
      clearNextQuestionTimer();
    };
  }, [book, chapter, type, isKanji]);

  function choose(answer: string) {
    if (
      !current ||
      answerLockedRef.current ||
      finished
    ) {
      return;
    }

    // Lock immediately to prevent double-clicks.
    answerLockedRef.current = true;

    const isCorrect = answer === current.correctAnswer;

    setSelected(answer);

    setAttempts((previous) => [
      ...previous,
      {
        question: current,
        selected: answer,
        correct: isCorrect,
      },
    ]);

    // Play the sound immediately.
    playAnswerSound(isCorrect);

    // Advance automatically after 1.5 seconds.
    clearNextQuestionTimer();

    nextQuestionTimerRef.current = setTimeout(() => {
      nextQuestionTimerRef.current = null;

      if (index + 1 >= questions.length) {
        setFinished(true);
      } else {
        setIndex(index + 1);
        setSelected(null);
      }

      answerLockedRef.current = false;
    }, ANSWER_DELAY);
  }

  function restart() {
    clearNextQuestionTimer();

    answerLockedRef.current = false;

    correctSoundRef.current?.pause();
    wrongSoundRef.current?.pause();

    // Reshuffle all questions and answer options.
    setQuestions(makeQuestions(words, type));
    setIndex(0);
    setSelected(null);
    setAttempts([]);
    setFinished(false);
  }

  const backLink = (
    <Link
      href={backHref}
      className="text-sm font-bold text-[#173763] hover:underline sm:text-base"
    >
      ← Back to Lesson
    </Link>
  );

  if (loading) {
    return (
      <PageShell className="py-5">
        <Card className="mx-auto max-w-md p-8 text-center text-lg font-black">
          Loading quiz...
        </Card>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell className="py-5">
        <div className="mx-auto max-w-3xl">
          {backLink}

          <Card className="mt-5 p-7 text-center font-bold text-rose-600">
            {error}
          </Card>
        </div>
      </PageShell>
    );
  }

  if (questions.length === 0) {
    return (
      <PageShell className="py-5">
        <div className="mx-auto max-w-3xl">
          {backLink}

          <Card className="mt-5 p-8 text-center">
            <h1 className="text-3xl font-black text-[#173763]">
              Not enough words for Quiz
            </h1>

            <p className="mt-3 text-slate-600">
              {isKanji
                ? "This lesson needs at least four different Kanji Back readings."
                : "This lesson needs at least four different Main Vocab answers."}
              {" "}
              Only words from this lesson are used.
            </p>
          </Card>
        </div>
      </PageShell>
    );
  }

  if (finished) {
    const incorrect = attempts.filter(
      (attempt) => !attempt.correct
    );

    return (
      <PageShell className="py-4 sm:py-5">
        <div className="mx-auto max-w-4xl">
          {backLink}

          <section className="mt-5 text-center">
            <h1 className="text-4xl font-black text-[#173763] sm:text-5xl">
              Quiz Results
            </h1>

            <p className="mt-2 text-slate-600">
              {title} · {isKanji ? "Kanji Back" : "Main Vocab"}
            </p>

            <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-4">
              <Card className="p-5">
                <p className="font-bold text-slate-500">
                  Score
                </p>

                <p className="mt-2 text-4xl font-black text-[#173763]">
                  {score} / {questions.length}
                </p>
              </Card>

              <Card className="p-5">
                <p className="font-bold text-slate-500">
                  Accuracy
                </p>

                <p className="mt-2 text-4xl font-black text-[#173763]">
                  {Math.round(
                    (100 * score) / questions.length
                  )}%
                </p>
              </Card>
            </div>

            {incorrect.length ? (
              <div className="mx-auto mt-6 max-w-2xl text-left">
                <h2 className="mb-3 text-xl font-black text-[#173763]">
                  Review your mistakes
                </h2>

                <div className="grid gap-3">
                  {incorrect.map((attempt) => (
                    <Card
                      key={attempt.question.id}
                      className="p-4"
                    >
                      <p className="text-lg font-black text-[#173763]">
                        {attempt.question.prompt}
                      </p>

                      <p className="mt-1 text-sm font-bold text-rose-600">
                        Your answer: {attempt.selected}
                      </p>

                      <p className="mt-1 text-sm font-bold text-green-700">
                        Correct: {attempt.question.correctAnswer}
                      </p>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-6 text-lg font-black text-green-700">
                Perfect score! ✨
              </p>
            )}

            <div className="mt-6 flex justify-center gap-3">
              <Button variant="green" onClick={restart}>
                Try again
              </Button>

              <Link
                href={backHref}
                className="rounded-xl bg-gradient-to-br from-[#92b2e8] to-[#6d94d2] px-6 py-3 font-black text-white shadow-lg shadow-blue-200/60"
              >
                Back
              </Link>
            </div>
          </section>
        </div>
      </PageShell>
    );
  }

  if (!current) {
    return (
      <PageShell className="py-5">
        <Card className="mx-auto max-w-md p-8 text-center text-lg font-black">
          Preparing quiz...
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell className="py-4 sm:py-5">
      <div className="mx-auto max-w-4xl">
        {backLink}

        <section className="mt-4 text-center">
          <h1 className="text-3xl font-black tracking-wide text-[#173763] sm:text-5xl">
            {title} Quiz
          </h1>

          <div className="mx-auto mt-5 flex max-w-2xl items-center gap-4">
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#9bcc99] to-[#78b978] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            <span className="whitespace-nowrap text-sm font-black text-[#173763]">
              {index + 1} / {questions.length}
            </span>
          </div>

          <Card className="soft-pop mx-auto mt-5 max-w-2xl p-5 sm:p-8">
            <h2 className="my-7 break-words text-3xl font-black text-[#173763] sm:text-5xl">
              {current.prompt}
            </h2>

            <p className="mb-5 text-sm font-semibold text-slate-500">
              Choose the correct answer
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {current.options.map((option, optionIndex) => {
                const isCorrect =
                  option === current.correctAnswer;

                const isChosen = option === selected;

                const answerStyle =
                  answered && isCorrect
                    ? "border-green-400 bg-green-50 text-green-800 shadow-green-100"
                    : answered && isChosen
                      ? "border-rose-400 bg-rose-50 text-rose-800 shadow-rose-100"
                      : "border-blue-100 bg-white text-[#173763] shadow-blue-100/40 hover:border-blue-300 hover:bg-blue-50";

                return (
                  <button
                    key={`${optionIndex}:${option}`}
                    type="button"
                    disabled={answered}
                    onClick={() => choose(option)}
                    className={`flex min-h-[76px] items-center gap-3 rounded-xl border-2 px-4 py-4 text-left shadow-md transition disabled:cursor-default ${answerStyle}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-current/20 bg-white/70 text-sm font-black">
                      {LETTERS[optionIndex]}
                    </span>

                    <span className="min-w-0 flex-1 break-words text-base font-black sm:text-lg">
                      {option}
                    </span>

                    {answered && isCorrect ? (
                      <span className="text-xl font-black">
                        ✓
                      </span>
                    ) : null}

                    {answered && isChosen && !isCorrect ? (
                      <span className="text-xl font-black">
                        ×
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            
          </Card>
        </section>
      </div>
    </PageShell>
  );
}
