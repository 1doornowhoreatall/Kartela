import { CalendarClock } from 'lucide-react';
export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <CalendarClock className="h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" />
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Availability not found</h2>
    </div>
  );
}
