import { NavLink, Outlet } from 'react-router-dom';

const TAB = 'rounded-md px-3 py-1.5 text-meta font-medium no-underline';
const tabClass = ({ isActive }: { isActive: boolean }) =>
  `${TAB} ${isActive ? 'bg-panel-2 text-ink' : 'text-ink-muted hover:bg-panel-2 hover:text-ink'}`;

// The Playbooks and Pages tabs over the library (D9), then whichever of the two is open. NavLink puts aria-current on the
// active tab.
export function PlaybooksLayout() {
  return (
    <div className="grid gap-4">
      <nav aria-label="Playbooks" className="flex gap-1">
        <NavLink to="/playbooks" end className={tabClass}>
          Playbooks
        </NavLink>
        <NavLink to="/playbooks/pages" className={tabClass}>
          Pages
        </NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
