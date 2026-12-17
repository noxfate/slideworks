import { act, screen } from '@testing-library/react-native';
import type { AppToGuest } from '@slideworks/core/liveSpeech/guestBridge';
import { Text } from 'react-native';
import { fakeLiveSpeech } from '../test-support/listen/FakeLiveSpeech';
import { fakeGuestConnection } from '../test-support/listen/FakeGuestConnection';
import { instanceFor } from '../i18n/I18nProvider';
import { renderScreen, setPhoneLanguage } from '../test-support/renderScreen';
import { AppListenProvider } from './AppListenProvider';
import { createPageInbox } from './pageInbox';
import { useAppListen } from './useAppListen';

function Probe() {
  const listen = useAppListen();
  return <Text testID="status">{`${listen.status}:${listen.sheetOpen}`}</Text>;
}

describe('AppListenProvider', () => {
  it('AppListenProvider_WhenStateChanges_ShouldPostListenStateToPage', async () => {
    fakeLiveSpeech.__test.state.voices = [
      {
        id: 'th1',
        name: 'Kanya',
        locale: 'th-TH',
        quality: 'default',
        needsDownload: false,
        requiresNetwork: false,
      },
    ];
    const connection = fakeGuestConnection();
    connection.setView({ deckTitle: 'Deck', presenterName: 'Sam' } as never);
    const inbox = createPageInbox();
    const posted: AppToGuest[] = [];
    let listen!: ReturnType<typeof useAppListen>;
    function Grab() {
      listen = useAppListen();
      return null;
    }
    await renderScreen(
      <AppListenProvider
        connection={connection}
        language="th"
        liveSpeech={fakeLiveSpeech}
        kv={{ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }}
        postToPage={(m) => posted.push(m)}
        inbox={inbox}
      >
        <Probe />
        <Grab />
      </AppListenProvider>,
    );
    await act(async () => {
      connection.emit({
        type: 'captionsState',
        state: 'live',
        pausedBy: null,
        listening: ['en'],
        speakerName: 'Sam',
      });
    });
    expect(listen.shown).toBe(true);
    await act(async () => {
      inbox.push({ type: 'listenTapped' });
    });
    expect(screen.getByTestId('status')).toHaveTextContent('off:true');
    await act(async () => {
      await listen.start();
    });
    expect(screen.getByTestId('status')).toHaveTextContent('listening:true');
    expect(posted.at(-1)).toMatchObject({ type: 'listenState', status: 'listening' });
    await act(async () => {
      inbox.push({ type: 'stopTapped' });
    });
    expect(posted.at(-1)).toMatchObject({ status: 'off' });
  });

  it('AppListenProvider_WhenPhoneLanguageChangesWhilePlaying_ShouldRewordTheLockScreenLine', async () => {
    fakeLiveSpeech.__test.state.voices = [
      {
        id: 'th1',
        name: 'Kanya',
        locale: 'th-TH',
        quality: 'default',
        needsDownload: false,
        requiresNetwork: false,
      },
    ];
    const connection = fakeGuestConnection();
    connection.setView({ deckTitle: 'Deck', presenterName: 'Sam' } as never);
    let listen!: ReturnType<typeof useAppListen>;
    function Grab() {
      listen = useAppListen();
      return null;
    }
    await renderScreen(
      <AppListenProvider
        connection={connection}
        language="th"
        liveSpeech={fakeLiveSpeech}
        kv={{ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }}
        postToPage={() => undefined}
        inbox={createPageInbox()}
      >
        <Grab />
      </AppListenProvider>,
    );
    await act(async () => {
      connection.emit({
        type: 'captionsState',
        state: 'live',
        pausedBy: null,
        listening: ['en'],
        speakerName: 'Sam',
      });
    });
    await act(async () => {
      await listen.start();
    });
    const before = fakeLiveSpeech.__test.state.nowPlaying?.artist;
    expect(before).toBe('Sam · ไทย · LIVE');
    instanceFor('de').addResource(
      'de',
      'app',
      '{presenter} · {language} · LIVE',
      '{presenter} | {language} | LIVE-DE',
    );
    await act(async () => {
      setPhoneLanguage('de');
    });
    expect(fakeLiveSpeech.__test.state.nowPlaying?.artist).toBe('Sam | ไทย | LIVE-DE');
    expect(listen.status).toBe('listening');
  });
});
