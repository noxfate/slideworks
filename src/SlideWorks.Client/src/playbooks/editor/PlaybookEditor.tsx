import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getPlaybook } from '../api';
import { PLAYBOOKS_TEST_IDS } from '../testIds';
import type { PlaybookEditorView, PlaybookVisibility } from '../types';
import { AboutCard } from './AboutCard';
import { EditorHeader } from './EditorHeader';
import { PlaybookForm } from './PlaybookForm';
import { ReadOnlyBanner } from './ReadOnlyBanner';

// What `new` starts from: an empty playbook the person can edit.
const EMPTY: PlaybookEditorView = {
  id: '',
  name: '',
  shortName: '',
  purpose: '',
  template: null,
  prompt: '',
  inputs: [],
  revision: 0,
  canEdit: true,
  owner: null,
  visibility: 'private',
  parts: [],
  created: '',
  lastEdit: '',
  url: '',
};

type Load = { kind: 'loading' } | { kind: 'loaded' } | { kind: 'failed' };

// /playbooks/:id, and /playbooks/new (the create form). Keyed by the id so that moving from one playbook to another, or from
// the create form to the saved playbook, starts with fresh state.
export function PlaybookEditor() {
  const { id = '' } = useParams();
  return <LoadedEditor key={id} id={id} />;
}

// Loads the playbook into `view`, then lays the parts out by the state table: new → form + about; own → all parts;
// someone else's public one → banner + read-only form + header without the switch or menu + about. The visibility is kept
// beside `view` so that a switch doesn't replace the view and reset the form's draft; a save or reload sets it from the
// server's view. Each part is one file owned by one task.
function LoadedEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  const [view, setView] = useState<PlaybookEditorView>(EMPTY);
  const [visibility, setVisibility] = useState<PlaybookVisibility>('private');
  const [load, setLoad] = useState<Load>(isNew ? { kind: 'loaded' } : { kind: 'loading' });

  useEffect(() => {
    if (isNew) return;
    let live = true;
    void (async () => {
      try {
        const loaded = await getPlaybook(id);
        if (!live) return;
        setView(loaded);
        setVisibility(loaded.visibility);
        setLoad({ kind: 'loaded' });
      } catch {
        if (live) setLoad({ kind: 'failed' });
      }
    })();
    return () => {
      live = false;
    };
  }, [id, isNew]);

  if (load.kind === 'loading')
    return <div data-testid={PLAYBOOKS_TEST_IDS.editor} aria-busy="true" />;
  if (load.kind === 'failed') {
    return (
      <div data-testid={PLAYBOOKS_TEST_IDS.editor}>
        <p role="alert">That playbook could not be opened.</p>
      </div>
    );
  }

  const saved = (next: PlaybookEditorView) => {
    setView(next);
    setVisibility(next.visibility);
  };
  const current = { ...view, visibility };

  return (
    <div data-testid={PLAYBOOKS_TEST_IDS.editor}>
      {!isNew && <EditorHeader view={current} onVisibilityChanged={setVisibility} />}
      {!isNew && !view.canEdit && <ReadOnlyBanner view={view} />}
      <PlaybookForm view={view} isNew={isNew} onSaved={saved} />
      <AboutCard view={current} />
    </div>
  );
}
