import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { HOSTED_SERVER } from '../../links';
import { useTheme, type Theme } from '../../theme';
import { T } from '../../i18n/T';
import { useT } from '../../i18n/useT';
import { Screen } from '../../ui';
import { refusalAdvice, spacedCode } from './refusals';
import { joinTestIds } from './testIds';
import { useGuestTalk, type GuestTalk } from './useGuestTalk';

// Join: joins the talk with that code as a guest of server (the hosted one unless a link names another) and shows its
// title and live slide number. Signed in or not, the guest id is what proves who joined. Needs the guest screen's
// GuestConnectionProvider above it.
export function JoinScreen({ code, server }: { code: string; server?: string }) {
  const origin = server || HOSTED_SERVER;
  const talk = useGuestTalk(origin, code);
  return <JoinStates code={code} origin={origin} talk={talk} />;
}

// What a join looks like at each step: the lobby, the live slide number, ended, refused and offline.
export function JoinStates({
  code,
  origin,
  talk,
}: {
  code: string;
  origin: string;
  talk: GuestTalk;
}) {
  const theme = useTheme();
  const styles = stylesFor(theme);
  const t = useT();

  if (talk.status === 'failed') throw talk.error;

  return (
    <Screen edges={['bottom']} testID={joinTestIds.root}>
      {origin !== HOSTED_SERVER && (
        <Text testID={joinTestIds.server} style={styles.muted}>
          {hostOf(origin)}
        </Text>
      )}
      {talk.status === 'joining' && (
        <ActivityIndicator
          testID={joinTestIds.joining}
          accessibilityLabel={t('Loading')}
          color={theme.colors.accent}
        />
      )}
      {talk.status === 'refused' &&
        (talk.refusal === 'no_session' ? (
          <Text testID={joinTestIds.noSession} style={styles.refusal}>
            <T
              text="No live presentation uses <b>{code}</b>."
              values={{ code: spacedCode(code) }}
              components={{ b: <Text style={styles.strong} /> }}
            />{' '}
            {refusalAdvice('no_session', t)}
          </Text>
        ) : (
          <Text testID={joinTestIds.tooManyAttempts} style={styles.refusal}>
            {refusalAdvice('too_many_attempts', t)}
          </Text>
        ))}
      {talk.status === 'joined' && (
        <>
          <Text testID={joinTestIds.title} style={styles.title}>
            {talk.view.deckTitle}
          </Text>
          {talk.state.phase === 'lobby' && (
            <Text testID={joinTestIds.lobby} style={styles.body}>
              {t('Waiting for the talk to start.')}
            </Text>
          )}
          {talk.state.phase === 'live' && talk.state.current && (
            <Text testID={joinTestIds.slide} style={styles.slide}>
              {t('Slide {index} of {count}', {
                index: talk.state.current.index,
                count: talk.state.current.count,
              })}
            </Text>
          )}
          {talk.state.phase === 'ended' && (
            <Text testID={joinTestIds.ended} style={styles.body}>
              {t('The talk has ended.')}
            </Text>
          )}
          {talk.offline && talk.state.phase !== 'ended' && (
            <Text testID={joinTestIds.offline} style={styles.muted}>
              {t('Reconnecting…')}
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

// The server a link named, so a person can see where it sent them (no URL parser: React Native's lacks host).
const hostOf = (origin: string) => /^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i.exec(origin)?.[1] ?? origin;

function stylesFor({ colors, type }: Theme) {
  return StyleSheet.create({
    title: { ...type.title, color: colors.text },
    slide: { ...type.heading, color: colors.text },
    body: { ...type.body, color: colors.text },
    muted: { ...type.small, color: colors.muted },
    refusal: { ...type.body, color: colors.bad },
    strong: { fontWeight: '700' },
  });
}
