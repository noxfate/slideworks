import { languageOf } from '../../translations/languages';

// The tile on a question asked in another language than the speaker's (D5): a globe and the language's code, like "TH",
// named "Asked in Thai". The presenter side stays English (D14), so the label is plain text.
export function LanguageTile({ language, testId }: { language: string; testId?: string }) {
  const code = language.toUpperCase();
  const name = languageOf(language)?.englishName ?? code;
  return (
    <span
      data-testid={testId}
      role="img"
      aria-label={`Asked in ${name}`}
      className="inline-flex items-center gap-[3px] rounded-[4px] border border-[#a78bfa]/50 bg-[#a78bfa]/[0.14] py-0.5 pr-[5px] pl-1 font-mono text-[9.5px] leading-none font-bold tracking-[0.04em] text-[#ddd6fe]"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        className="size-2.5 text-[#c4b5fd]"
      >
        <circle cx="8" cy="8" r="6.3" />
        <path d="M1.8 8h12.4M8 1.7c1.8 1.9 2.6 4 2.6 6.3S9.8 12.4 8 14.3C6.2 12.4 5.4 10.3 5.4 8S6.2 3.6 8 1.7z" />
      </svg>
      {code}
    </span>
  );
}
