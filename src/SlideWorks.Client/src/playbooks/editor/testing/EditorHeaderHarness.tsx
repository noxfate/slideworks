import { useState } from 'react';
import { LocationProbe } from '../../../test-support/LocationProbe';
import type { PlaybookEditorView, PlaybookVisibility } from '../../types';
import { EditorHeader } from '../EditorHeader';
import { ReadOnlyBanner } from '../ReadOnlyBanner';

// Component tests only: the header and the banner where the editor mounts them, with the router's location (the CT host
// provides the router). The harness holds the visibility as the editor does, so a switch shows.
export function EditorHeaderHarness({ view }: { view: PlaybookEditorView }) {
  const [visibility, setVisibility] = useState<PlaybookVisibility>(view.visibility);
  return (
    <LocationProbe>
      <EditorHeader view={{ ...view, visibility }} onVisibilityChanged={setVisibility} />
      {!view.canEdit && <ReadOnlyBanner view={view} />}
    </LocationProbe>
  );
}
