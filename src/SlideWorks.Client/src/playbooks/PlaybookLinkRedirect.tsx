import { Navigate, useParams } from 'react-router-dom';

// An old /pb/{id} share link (D27) opens the playbook in the editor, where it is read only when it isn't the person's.
export function PlaybookLinkRedirect() {
  const { id = '' } = useParams();
  return <Navigate to={`/playbooks/${encodeURIComponent(id)}`} replace />;
}
