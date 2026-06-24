'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Check, CheckCheck, X, Clock } from 'lucide-react';
import apiClient from '@/lib/api-client';

interface Notification {
 id: string;
 title: string;
 message: string;
 read: boolean;
 created_at: string;
}

function timeAgo(dateString: string, locale: string): string {
 const now = new Date();
 const date = new Date(dateString);
 const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

 if (seconds < 60) return locale === 'sq' ? 'tani' : 'just now';
 if (seconds < 3600) {
  const minutes = Math.floor(seconds / 60);
  return locale === 'sq' ? `${minutes}m më parë` : `${minutes}m ago`;
 }
 if (seconds < 86400) {
  const hours = Math.floor(seconds / 3600);
  return locale === 'sq' ? `${hours}h më parë` : `${hours}h ago`;
 }
 const days = Math.floor(seconds / 86400);
 return locale === 'sq' ? `${days}d më parë` : `${days}d ago`;
}

export function NotificationPanel() {
 const { t, i18n } = useTranslation();
 const [isOpen, setIsOpen] = useState(false);
 const [notifications, setNotifications] = useState<Notification[]>([]);
 const [unreadCount, setUnreadCount] = useState(0);
 const [isLoading, setIsLoading] = useState(false);
 const panelRef = useRef<HTMLDivElement>(null);
 const buttonRef = useRef<HTMLButtonElement>(null);
 const locale = i18n.language?.startsWith('sq') ? 'sq' : 'en';

 const fetchNotifications = useCallback(async () => {
   try {
     const response = await apiClient.get('/notifications');
     const data = response.data as any[];
     // Handle both is_read (backend) and read (legacy) shapes
     setNotifications(data.map((n: any) => ({
       id: n.id,
       title: locale === 'sq' ? (n.title_sq || n.title) : (n.title_en || n.title),
       message: locale === 'sq' ? (n.message_sq || n.message) : (n.message_en || n.message),
       read: n.is_read ?? n.read ?? false,
       created_at: n.created_at,
     })));
   } catch (error) {
     console.error('Failed to fetch notifications', error);
   }
 }, [locale]);

 const fetchUnreadCount = useCallback(async () => {
   try {
     const response = await apiClient.get('/notifications/count');
     const data = response.data as any;
     setUnreadCount(data?.count ?? data?.unread_count ?? 0);
   } catch (error) {
     console.error('Failed to fetch unread count', error);
   }
 }, []);

 const markAsRead = useCallback(async (id: string) => {
  try {
   await apiClient.patch(`/notifications/${id}/read`);
   setNotifications((prev) =>
    prev.map((n) => (n.id === id ? { ...n, read: true } : n))
   );
   setUnreadCount((prev) => Math.max(0, prev - 1));
  } catch (error) {
  }
 }, []);

 const markAllAsRead = useCallback(async () => {
  try {
   setIsLoading(true);
   await apiClient.patch('/notifications/read-all');
   setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
   setUnreadCount(0);
  } catch (error) {
  } finally {
   setIsLoading(false);
  }
 }, []);

 useEffect(() => {
  fetchNotifications();
  fetchUnreadCount();

  const interval = setInterval(() => {
   fetchNotifications();
   fetchUnreadCount();
  }, 30000);

  return () => clearInterval(interval);
 }, [fetchNotifications, fetchUnreadCount, locale]);

 useEffect(() => {
  function handleClickOutside(e: MouseEvent) {
   if (
    panelRef.current &&
    !panelRef.current.contains(e.target as Node) &&
    buttonRef.current &&
    !buttonRef.current.contains(e.target as Node)
   ) {
    setIsOpen(false);
   }
  }
  document.addEventListener('mousedown', handleClickOutside);
  return () => document.removeEventListener('mousedown', handleClickOutside);
 }, []);

 const handleToggle = () => {
  setIsOpen((prev) => !prev);
 };

 const handleNotificationClick = (notification: Notification) => {
  if (!notification.read) {
   markAsRead(notification.id);
  }
 };

 return (
  <div className="relative" ref={panelRef}>
   <button
    ref={buttonRef}
    onClick={handleToggle}
    className="relative rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
    aria-label={t('common.notifications', 'Notifications')}
   >
    <Bell className="h-5 w-5" />
    {unreadCount > 0 && (
     <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
      {unreadCount > 99 ? '99+' : unreadCount}
     </span>
    )}
   </button>

   {isOpen && (
    <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
     {/* Header */}
     <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
      <h3 className="text-sm font-semibold text-slate-800">
       {t('common.notifications', 'Notifications')}
      </h3>
      <div className="flex items-center gap-2">
       {unreadCount > 0 && (
        <button
         onClick={markAllAsRead}
         disabled={isLoading}
         className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-sky-600 transition hover:bg-sky-50 disabled:opacity-50"
        >
         <CheckCheck className="h-3.5 w-3.5" />
         {t('common.mark_all_read', 'Mark all read')}
        </button>
       )}
       <button
        onClick={() => setIsOpen(false)}
        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
        aria-label={t('common.close', 'Close')}
       >
        <X className="h-4 w-4" />
       </button>
      </div>
     </div>

     {/* Notifications list */}
     <div className="max-h-96 overflow-y-auto">
      {notifications.length === 0 ? (
       <div className="flex flex-col items-center justify-center py-12 text-center">
        <Bell className="mb-3 h-8 w-8 text-slate-300" />
        <p className="text-sm text-slate-500">
         {t('common.no_notifications', 'No notifications')}
        </p>
       </div>
      ) : (
       <div className="divide-y divide-slate-100">
        {notifications.map((notification) => (
         <button
          key={notification.id}
          onClick={() => handleNotificationClick(notification)}
          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
           !notification.read ? 'bg-sky-50/50' : ''
          }`}
         >
          {/* Unread indicator */}
          <div className="flex-shrink-0 pt-1.5">
           {!notification.read ? (
            <span className="block h-2 w-2 rounded-full bg-sky-500" />
           ) : (
            <Check className="h-3.5 w-3.5 text-slate-400" />
           )}
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1">
           <p
            className={`text-sm ${
             !notification.read
              ? 'font-semibold text-slate-800'
              : 'font-medium text-slate-600'
            }`}
           >
            {notification.title}
           </p>
           <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
            {notification.message}
           </p>
           <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
            <Clock className="h-3 w-3" />
            {timeAgo(notification.created_at, locale)}
           </div>
          </div>
         </button>
        ))}
       </div>
      )}
     </div>

     {/* Footer */}
     {notifications.length > 0 && (
      <div className="border-t border-slate-100 px-4 py-2.5">
       <p className="text-center text-xs text-slate-400">
        {unreadCount > 0
         ? t('notifications.unread_count', {
            count: unreadCount,
            defaultValue: `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`,
           })
         : t('notifications.all_read', 'All caught up!')}
       </p>
      </div>
     )}
    </div>
   )}
  </div>
 );
}
