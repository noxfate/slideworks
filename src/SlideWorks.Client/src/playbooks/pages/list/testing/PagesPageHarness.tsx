import { LocationProbe } from '../../../../test-support/LocationProbe';
import { PagesPage } from '../../PagesPage';

// Component tests only: the page with the router's location beside it (the CT host provides the router).
export function PagesPageHarness() {
  return (
    <LocationProbe>
      <PagesPage />
    </LocationProbe>
  );
}
