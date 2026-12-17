import { describe, expect, it } from 'vitest';
import { guestView } from '../test-support/fixtures/guestStates';
import { livePrimary } from './GuestFollowing';

describe('livePrimary', () => {
  it('GuestFollowing_WhenLiveViewHasTranslations_ShouldGiveThePrimary', () => {
    expect(livePrimary(guestView('live'))).toBe('en');
  });

  it('GuestFollowing_WhenLiveViewHasNoTranslations_ShouldThrowTheC6Error', () => {
    const broken = { ...guestView('live'), translations: null };
    expect(() => livePrimary(broken)).toThrow('C6: a live guest view always carries translations');
  });
});
