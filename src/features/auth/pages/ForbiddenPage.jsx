import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { EmptyState, Card } from '@/components/ui';
import { ROUTES } from '@/constants/routes';

export default function ForbiddenPage() {
  return (
    <Card className="mt-8">
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        description="Your role does not include permission to view this area. Contact an administrator if you think this is a mistake."
        action={
          <Link to={ROUTES.dashboard} className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-fg hover:bg-brand-hover">
            Back to dashboard
          </Link>
        }
      />
    </Card>
  );
}
