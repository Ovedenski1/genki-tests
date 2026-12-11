
import Link from "next/link";
import { ChapterGrid } from "@/components/ChapterGrid";
import { PageShell } from "@/components/ui/PageShell";

type PageProps = {
  params: Promise<{ book: string }>;
};

function bookTitle(bookNumber: number) {
  if (bookNumber === 3) return "Quartet 1";
  if (bookNumber === 4) return "Quartet 2";
  return `Genki ${bookNumber}`;
}

export default async function ChaptersPage({ params }: PageProps) {
  const { book } = await params;
  const bookNumber = Number(book);

  return (
    <PageShell className="py-5 sm:py-6 lg:py-7">
      <section className="relative text-center">
        <Link
          href="/"
          aria-label="Back to homepage"
          title="Back to homepage"
          className="absolute left-0 top-2 flex h-12 w-12 items-center justify-center rounded-xl text-[#173763] transition hover:-translate-x-1 hover:bg-blue-50 hover:text-[#6d94d2] sm:left-2"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-8 w-8"
            aria-hidden="true"
          >
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </Link>

        <h1 className="px-14 text-4xl font-black tracking-wide text-[#173763] sm:text-5xl lg:text-[52px]">
          {bookTitle(bookNumber)}
        </h1>

        <p className="mt-3 text-base text-slate-600 sm:text-lg lg:text-xl">
          Choose a lesson to start learning vocabulary and kanji.
        </p>

        <ChapterGrid book={bookNumber} />
      </section>
    </PageShell>
  );
}
