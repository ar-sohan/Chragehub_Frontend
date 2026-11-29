import { RequireRole } from '@/components/app-shell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RequireRole roles={['ADMIN']}>{children}</RequireRole>;
}
