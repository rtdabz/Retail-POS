import { OverviewDashboard } from '../components/dashboard/OverviewDashboard';
import type { NavItemId } from '../types/dashboard';

export default function DashboardModule({
  onNavigate,
}: {
  onNavigate: (id: NavItemId) => void;
}) {
  return <OverviewDashboard onNavigate={onNavigate} />;
}
