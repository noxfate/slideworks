import { describe, expect, it } from 'vitest';
import { joinHrefFor } from './joinLinks';
import { HOSTED_SERVER, links } from './links';

describe('joinHrefFor', () => {
  it('joinHrefFor_WhenHostedLink_ShouldOpenTheTalkOnTheHostedServer', () => {
    expect(joinHrefFor('https://slideworks.live/j/482913')).toEqual(
      links.join('482913', HOSTED_SERVER),
    );
    expect(joinHrefFor('https://prod.slideworks.app/j/482913')).toEqual(
      links.join('482913', HOSTED_SERVER),
    );
  });

  it('joinHrefFor_WhenShortLiveLink_ShouldOpenTheTalkOnTheHostedServer', () => {
    expect(joinHrefFor('https://slideworks.live/482913')).toEqual(
      links.join('482913', HOSTED_SERVER),
    );
    expect(joinHrefFor('https://slideworks.live/48291')).toBeNull();
  });

  it('joinHrefFor_WhenSchemeLinkNamesServer_ShouldKeepIt', () => {
    expect(joinHrefFor('slideworks://join/654321?server=http%3A%2F%2F10.0.2.2%3A5510')).toEqual(
      links.join('654321', 'http://10.0.2.2:5510'),
    );
    expect(joinHrefFor('slideworks://join/654321')).toEqual(links.join('654321'));
  });

  it('joinHrefFor_WhenNotAJoinLink_ShouldReturnNull', () => {
    expect(joinHrefFor('https://example.com')).toBeNull();
    expect(joinHrefFor('https://slideworks.app/j/482913')).toBeNull();
    expect(joinHrefFor('slideworks://join/482913/extra')).toBeNull();
  });

  it('joinHrefFor_WhenCodeHasMalformedPercentEscape_ShouldReturnNull', () => {
    expect(joinHrefFor('https://slideworks.live/j/%E0%A4%A')).toBeNull();
    expect(joinHrefFor('slideworks://join/%zz')).toBeNull();
  });

  it('joinHrefFor_WhenLanguagePrefixedLink_ShouldOpenTheTalk', () => {
    const talk = links.join('482913', HOSTED_SERVER);
    expect(joinHrefFor('https://slideworks.live/th/j/482913')).toEqual(talk);
    expect(joinHrefFor('https://prod.slideworks.app/ZH-HANT/j/482913')).toEqual(talk);
    expect(joinHrefFor('https://slideworks.live/yue/482913')).toEqual(talk);
  });

  it('joinHrefFor_WhenUnknownPrefix_ShouldReturnNull', () => {
    expect(joinHrefFor('https://slideworks.live/xx/j/482913')).toBeNull();
    expect(joinHrefFor('https://prod.slideworks.app/decks/j/482913')).toBeNull();
    expect(joinHrefFor('https://slideworks.live/th-th/j/482913')).toBeNull();
    expect(joinHrefFor('https://slideworks.live/xx/482913')).toBeNull();
  });
});
