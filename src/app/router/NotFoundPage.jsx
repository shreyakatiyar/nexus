import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Card, EmptyState } from '@/components/ui';
import { ROUTES } from '@/constants/routes';

export default function NotFoundPage() {
  return (
    <Card className="mt-8">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        action={<Link to={ROUTES.dashboard} className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-fg hover:bg-brand-hover">Back to dashboard</Link>}
      />
    </Card>
  );
}
