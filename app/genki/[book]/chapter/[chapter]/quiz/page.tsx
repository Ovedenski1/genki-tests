
import { ABCDQuiz } from "@/components/ABCDQuiz";

type PageProps = {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<{ type?: string }>;
};

function databaseChapterFor(book: number, routeChapter: number) {
  if (book === 2 && routeChapter >= 13) {
    return routeChapter - 12;
  }

  return routeChapter;
}

export default async function QuizPage({
  params,
  searchParams,
}: PageProps) {
  const { book, chapter } = await params;
  const { type } = await searchParams;

  const bookNumber = Number(book);
  const routeChapter = Number(chapter);
  const databaseChapter = databaseChapterFor(
    bookNumber,
    routeChapter
  );

  const quizType = type === "kanji" ? "kanji" : "vocab";

  return (
    <ABCDQuiz
      book={bookNumber}
      chapter={databaseChapter}
      routeChapter={routeChapter}
      type={quizType}
    />
  );
}
