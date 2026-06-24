import Link from 'next/link';
import { PackageSearch, ArrowLeft } from 'lucide-react';

export default function InventoryNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <PackageSearch className="h-12 w-12 text-muted-foreground" />
      <h2 className="text-xl font-semibold">Inventory Not Found</h2>
      <p className="text-sm text-muted-foreground max-w-md">
        The inventory item or page you are looking for does not exist or has been removed.
      </p>
      <Link href="/dashboard/inventory" className="flex items-center gap-1 rounded-md border px-4 py-2 text-sm hover:bg-accent">
        <ArrowLeft className="h-4 w-4" /> Back to Inventory
      </Link>
    </div>
  );
}
