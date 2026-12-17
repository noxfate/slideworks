import type { ReactNode } from 'react';
import type { CaptionFeed } from '../../captions/captionFeed';
import { CaptionRows, type CaptionRowsIds } from '../../captions/rows/CaptionRows';
import { useCaptionRows } from '../../captions/rows/useCaptionRows';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import type { CaptionLine } from '../../captions/types';
import { useAppLanguage } from '../../i18n/AppLanguage';
import { useT } from '../../i18n/useT';
import { languageOf } from '../../translations/languages';
import { languageName } from '@slideworks/core/i18n';
import { CaptionStatus } from './CaptionStatus';
import { ListenButton } from '../listen/ListenButton';
import { ListeningStrip, StripAppNote, StripResumeButton } from '../listen/ListeningStrip';
import { useListen } from '../listen/useListen';

const ROW_IDS: CaptionRowsIds = {
  row: IDS.guestRow,
  line: IDS.guestLine,
  partial: IDS.guestPartial,
  notTranslated: IDS.guestNotTranslated,
};

// The name of a language code in the reader's language. A code the catalogue lacks is a contract violation, so it throws
// rather than showing a raw code.
function sourceName(code: string, ui: string): string {
  if (!languageOf(code))
    throw new Error(`Caption language "${code}" is not in the language catalogue`);
  return languageName(code, ui);
}

// "Subtitles · translated from {language}" when the newest line was translated, else "Subtitles".
function headerText(line: CaptionLine | undefined, t: ReturnType<typeof useT>, ui: string): string {
  return line && line.translated && line.lang !== line.from
    ? t('Subtitles · translated from {language}', { language: sourceName(line.from, ui) })
    : t('Subtitles');
}

// A line as it is, or, while caption debug is on and the line carries its source, the source and the line side by side.
function WithSource({ line, children }: { line: CaptionLine; children: ReactNode }): ReactNode {
  if (line.source === undefined) return children;
  return (
    <div className="grid grid-cols-2 gap-3">
      <p data-testid={IDS.guestSource} lang={line.from} className="text-(--sw-night-muted)">
        {line.source}
      </p>
      {children}
    </div>
  );
}

// The subtitle strip under the slide: the words in the guest's language on two fixed rows that roll up (C5), the line
// still being spoken in grey (as heard, or translated about every 1.5 s for other languages, SW-1354), a "not translated" marker on a line the translator failed, and
// Hide / Show subtitles. Hidden leaves only the Show button. Shown only while the speaker has subtitles on. While an admin
// has caption debug on, a translated line shows the text it came from on its left.
export function SubtitleStrip({
  feed,
  hidden,
  onHide,
  onShow,
}: {
  feed: CaptionFeed;
  hidden: boolean;
  onHide: () => void;
  onShow: () => void;
}): ReactNode {
  const t = useT();
  const { ui } = useAppLanguage();
  const { state, lines, partial } = feed;
  const { status } = useListen();
  // Listening replaces the header row (Listen and Hide give way to Stop) and the lines; a hidden strip keeps its Show button.
  const listeningStrip =
    !hidden && (status === 'listening' || status === 'paused' || status === 'pausedHeadphones');
  // The rows run only while the strip shows them (C2, C5): live, not hidden and not listening. Anything else resets them.
  const notTranslated = t('not translated');
  const rowsView = useCaptionRows(
    { lines, partial },
    state?.state === 'live' && !hidden && !listeningStrip,
    { tag: notTranslated },
  );
  const resumable = status === 'resumable';
  if (!state || state.state === 'off') return null;
  const running = state.state === 'live';
  // Caption debug (D13): a line or the partial carries its source, so today's per-final lines show beside it.
  const debug = lines.some((line) => line.source !== undefined) || partial?.source !== undefined;
  return (
    <section
      data-testid={IDS.guestStrip}
      aria-label={t('Subtitles')}
      className={`flex shrink-0 flex-col gap-1.5 rounded-[10px] border px-3 py-2 text-(--sw-night-ink) ${listeningStrip ? 'border-violet-400/40 bg-violet-950/40' : 'border-white/10 bg-black/30'}`}
    >
      {!listeningStrip && (
        <div className="flex items-center gap-2 text-[11px] text-(--sw-night-muted)">
          {!hidden && (
            <span data-testid={IDS.guestHeader} className="min-w-0">
              {headerText(lines.at(-1), t, ui)}
            </span>
          )}
          {resumable ? <StripResumeButton /> : <ListenButton />}
          <button
            type="button"
            data-testid={hidden ? IDS.guestShow : IDS.guestHide}
            onClick={hidden ? onShow : onHide}
            className="ml-auto shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] whitespace-nowrap text-(--sw-night-2)"
          >
            {hidden ? t('Show subtitles') : t('Hide subtitles')}
          </button>
        </div>
      )}
      {listeningStrip && <ListeningStrip feed={feed} />}
      {!hidden && !listeningStrip && (
        <div
          role="log"
          aria-live="polite"
          className={`text-[14.5px] font-medium leading-[21px] ${debug ? 'flex flex-col gap-1' : 'h-[42px] overflow-hidden'}`}
        >
          {!running && (
            <div className="text-(--sw-night-2)">
              <CaptionStatus state={state} />
            </div>
          )}
          {running && !debug && (
            <CaptionRows
              view={rowsView}
              ids={ROW_IDS}
              notTranslatedLabel={notTranslated}
              className="[--caption-row:21px]"
              partialClassName="text-(--sw-night-muted)"
            />
          )}
          {running && debug && (
            <>
              {lines.map((line) => (
                <WithSource key={line.seq} line={line}>
                  <p data-testid={IDS.guestLine} lang={line.lang}>
                    {line.text}
                    {!line.translated && (
                      <span
                        data-testid={IDS.guestNotTranslated}
                        className="ml-2 rounded-full bg-white/10 px-1.5 py-px align-middle text-[10px] text-(--sw-night-muted)"
                      >
                        {notTranslated}
                      </span>
                    )}
                  </p>
                </WithSource>
              ))}
              {partial && (
                <WithSource line={partial}>
                  <p
                    data-testid={IDS.guestPartial}
                    aria-hidden
                    lang={partial.lang}
                    className="text-(--sw-night-muted)"
                  >
                    {partial.text}
                  </p>
                </WithSource>
              )}
            </>
          )}
        </div>
      )}
      {!hidden && resumable && <StripAppNote />}
    </section>
  );
}
