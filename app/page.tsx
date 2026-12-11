
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OpenBookIcon } from "@/components/StudyIcons";

const books = [
  {
    name: "Genki 1",
    href: "/genki/1/chapters",
    gradient: "from-[#92b2e8] to-[#6d94d2]",
    shadow: "shadow-blue-300/50",
  },
  {
    name: "Genki 2",
    href: "/genki/2/chapters",
    gradient: "from-[#9bcc99] to-[#78b978]",
    shadow: "shadow-green-300/50",
  },
  {
    name: "Quartet 1",
    href: "/genki/3/chapters",
    gradient: "from-[#e8b88c] to-[#cb9165]",
    shadow: "shadow-orange-200/60",
  },
  {
    name: "Quartet 2",
    href: "/genki/4/chapters",
    gradient: "from-[#c3b0ed] to-[#9680ce]",
    shadow: "shadow-violet-300/50",
  },
] as const;

export default function HomePage() {
  const [pageReady, setPageReady] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setPageReady(true);
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  const titleAnimation = pageReady
    ? "translate-y-0 scale-100 opacity-100"
    : "-translate-y-8 scale-[0.98] opacity-0";

  const textAnimation = pageReady
    ? "translate-y-0 opacity-100"
    : "translate-y-6 opacity-0";

  const cardAnimation = pageReady
    ? "translate-y-0 scale-100 opacity-100"
    : "translate-y-10 scale-[0.96] opacity-0";

  return (
    <main className="flex flex-1 items-center justify-center">
      <section className="mx-auto flex min-h-[calc(100svh-175px)] w-full max-w-[1700px] flex-col items-center justify-center px-4 pb-8 pt-6 text-center sm:px-6 sm:pb-10 sm:pt-8">
        <h1
          className={`text-4xl font-black leading-tight tracking-wide text-[#173763] drop-shadow-sm transition-all duration-700 ease-out sm:text-6xl lg:text-7xl ${titleAnimation}`}
        >
          Learn Japanese
          <br />
          Vocabulary & Kanji
        </h1>

        <p
          className={`mt-5 max-w-4xl text-base leading-relaxed text-slate-600 transition-all duration-700 ease-out sm:mt-6 sm:text-2xl lg:text-3xl ${textAnimation}`}
          style={{ transitionDelay: "140ms" }}
        >
          A free, unofficial study helper for practicing Japanese vocabulary and
          kanji through typing.
        </p>

        <div className="mt-8 grid w-full grid-cols-2 gap-4 sm:mt-10 sm:gap-6 lg:grid-cols-4 lg:gap-7">
          {books.map((book, index) => (
            <div
              key={book.name}
              className={`min-w-0 transition-all duration-700 ease-out ${cardAnimation}`}
              style={{
                transitionDelay: `${280 + index * 100}ms`,
              }}
            >
              <Link
                href={book.href}
                className={`flex h-[155px] w-full flex-col items-center justify-center rounded-xl bg-gradient-to-br ${book.gradient} ${book.shadow} px-3 text-white shadow-xl transition hover:-translate-y-1 hover:brightness-105 sm:h-[195px] lg:h-[215px]`}
              >
                <OpenBookIcon className="home-book-float mx-auto h-10 w-10 text-white drop-shadow sm:h-12 sm:w-12 lg:h-14 lg:w-14" />

                <div className="mt-4 whitespace-nowrap text-xl font-black sm:mt-5 sm:text-2xl xl:text-3xl">
                  {book.name}
                </div>
              </Link>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
