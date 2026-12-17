import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { renderScreen, setPhoneLanguage } from '../test-support/renderScreen';
import { T } from './T';
import { useAppLanguage } from './AppLanguage';
import { useT } from './useT';

function Probe() {
  const { language, ui } = useAppLanguage();
  const t = useT();
  return (
    <Text testID="probe">
      {language}|{ui}|{t('{count, plural, one {# question} other {# questions}}', { count: 2 })}
    </Text>
  );
}

describe('AppLanguage', () => {
  it('AppLanguage_WhenPhoneIsZhTw_ShouldReadZhHant', async () => {
    await renderScreen(<Probe />, { lang: 'zh-TW' });

    expect(screen.getByTestId('probe')).toHaveTextContent(/^zh-Hant\|zh-Hant\|/);
  });

  it('AppLanguage_WhenPhoneIsYueHk_ShouldKeepYueAndReadZhHant', async () => {
    await renderScreen(<Probe />, { lang: 'yue-HK' });

    expect(screen.getByTestId('probe')).toHaveTextContent(/^yue\|zh-Hant\|/);
  });

  it('AppLanguage_WhenPhoneIsArThenDeAt_ShouldPickDe', async () => {
    await renderScreen(<Probe />, { lang: 'en-US' });
    await act(async () => setPhoneLanguage('ar-EG', 'de-AT'));

    expect(screen.getByTestId('probe')).toHaveTextContent(/^de\|de\|/);
  });

  it('AppLanguage_WhenNoPhoneLanguageMatches_ShouldUseEnglish', async () => {
    await renderScreen(<Probe />, { lang: 'ar-EG' });

    expect(screen.getByTestId('probe')).toHaveTextContent('en|en|2 questions');
  });

  it('AppLanguage_WhenPhoneIsPtBr_ShouldReadPt', async () => {
    await renderScreen(<Probe />, { lang: 'pt-BR' });

    expect(screen.getByTestId('probe')).toHaveTextContent(/^pt\|pt\|/);
  });

  it('UseT_WhenNoProvider_ShouldReturnEnglish', async () => {
    await render(<Probe />);

    expect(screen.getByTestId('probe')).toHaveTextContent('en|en|2 questions');
  });

  it('RenderScreen_WhenLangTh_ShouldMountInThai', async () => {
    await renderScreen(<Probe />, { lang: 'th' });

    expect(screen.getByTestId('probe')).toHaveTextContent(/^th\|th\|/);
  });

  it('T_WhenSentenceHasTags_ShouldWrapTheTaggedText', async () => {
    await renderScreen(
      <Text testID="sentence">
        <T
          text="Sent to <b>{presenter}</b> as"
          values={{ presenter: 'Sam' }}
          components={{ b: <Text testID="strong" /> }}
        />
      </Text>,
    );

    expect(screen.getByTestId('strong')).toHaveTextContent('Sam');
    expect(screen.getByTestId('sentence')).toHaveTextContent('Sent to Sam as');
  });

  it('T_WhenValueLooksLikeATag_ShouldStayText', async () => {
    await renderScreen(
      <Text testID="sentence">
        <T
          text="Sent to <b>{presenter}</b> as"
          values={{ presenter: '<b>Sam' }}
          components={{ b: <Text testID="strong" /> }}
        />
      </Text>,
    );

    expect(screen.getByTestId('strong')).toHaveTextContent('<b>Sam');
  });

  it('T_WhenNoProvider_ShouldRenderTheEnglishText', async () => {
    await render(
      <Text testID="sentence">
        <T
          text="Sent to <b>{presenter}</b> as"
          values={{ presenter: 'Sam' }}
          components={{ b: <Text testID="strong" /> }}
        />
      </Text>,
    );

    expect(screen.getByTestId('strong')).toHaveTextContent('Sam');
    expect(screen.getByTestId('sentence')).toHaveTextContent('Sent to Sam as');
  });
});
