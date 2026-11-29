import { RequireRole } from '@/components/app-shell';

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole roles={['GARAGE_OWNER']}>{children}</RequireRole>;
}
