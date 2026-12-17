import { useState, type ReactNode } from 'react';
import { useCaptionChoices, type CaptionChoices } from './useCaptionChoices';
import { useT } from '../../i18n/useT';
import { LISTEN_TEST_IDS as IDS } from './testIds';
import { useListen } from './useListen';

const SIZES: { value: CaptionChoices['captionSize']; text: string }[] = [
  { value: 's', text: 'text-xs' },
  { value: 'm', text: 'text-sm' },
  { value: 'l', text: 'text-base' },
];
const PLACES: CaptionChoices['captionPlace'][] = ['over', 'below'];

const choiceClass = (on: boolean) =>
  `pointer-events-auto rounded-md px-3 py-1 ${on ? 'bg-white text-black' : 'bg-white/15'}`;

// The landscape overlay's CC button and its Captions menu (D23, C12): show or hide, text size, over the slide or below
// it. Choices are remembered on the phone (C5). keepAlive re-arms the overlay's hide timer on every tap in the menu.
export function CaptionsMenu({ keepAlive }: { keepAlive?: () => void }): ReactNode {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { status } = useListen();
  const { captionSize, captionPlace, captionsShown, choose } = useCaptionChoices();
  const sizeName = (size: CaptionChoices['captionSize']): string =>
    size === 's' ? t('Small') : size === 'm' ? t('Medium') : t('Large');
  const listening = status === 'listening';
  const pick: typeof choose = (key, value) => {
    keepAlive?.();
    choose(key, value);
  };
  return (
    <div className="pointer-events-auto relative">
      <button
        type="button"
        data-testid={IDS.ccButton}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => {
          keepAlive?.();
          setOpen(!open);
        }}
        className="rounded-full bg-white/15 px-3 py-1"
      >
        {captionsShown ? t('CC ▾') : t('CC Off ▾')}
      </button>
      {open && (
        <div
          role="group"
          aria-label={t('Captions')}
          data-testid={IDS.ccMenu}
          className="absolute top-full left-0 z-30 mt-2 flex w-64 flex-col gap-3 rounded-xl bg-black/85 p-3 text-xs text-(--sw-night-ink)"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{t('CC Captions')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={captionsShown}
              aria-label={t('Show captions')}
              data-testid={IDS.ccShown}
              onClick={() => pick('captionsShown', !captionsShown)}
              className={choiceClass(captionsShown)}
            >
              {captionsShown
                ? t('On', { context: 'captions switch' })
                : t('Off', { context: 'captions switch' })}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>{t('Text size')}</span>
            <div className="flex gap-1">
              {SIZES.map((size) => (
                <button
                  key={size.value}
                  type="button"
                  aria-label={sizeName(size.value)}
                  aria-pressed={captionSize === size.value}
                  data-testid={IDS.ccSize}
                  onClick={() => pick('captionSize', size.value)}
                  className={`${choiceClass(captionSize === size.value)} ${size.text}`}
                >
                  {t('A', { context: 'text size sample letter' })}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>{t('Where')}</span>
            <div className="flex gap-1">
              {PLACES.map((place) => (
                <button
                  key={place}
                  type="button"
                  aria-pressed={captionPlace === place}
                  data-testid={IDS.ccPlace}
                  onClick={() => pick('captionPlace', place)}
                  className={choiceClass(captionPlace === place)}
                >
                  {place === 'over' ? t('Over the slide') : t('Below it')}
                </button>
              ))}
            </div>
          </div>
          <p className="text-(--sw-night-muted)">
            {listening && !captionsShown
              ? t('Listening carries on with captions off.')
              : t('Remembered on this phone. Upright, the strip comes back.')}
          </p>
        </div>
      )}
    </div>
  );
}
