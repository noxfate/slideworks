import { Route, Routes } from 'react-router-dom';
import { LocationProbe } from '../../../test-support/LocationProbe';
import { PlaybookEditor } from '../PlaybookEditor';

// Component tests only: the editor at /playbooks/:id, as AppRoutes mounts it, with the router's location beside it.
export function PlaybookEditorHarness() {
  return (
    <LocationProbe>
      <Routes>
        <Route path="/playbooks/:id" element={<PlaybookEditor />} />
      </Routes>
    </LocationProbe>
  );
}
