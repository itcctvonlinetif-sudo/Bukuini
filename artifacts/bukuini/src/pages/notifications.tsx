import { useListNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from "@workspace/api-client-react";
import { UserAvatar } from "@/components/user-avatar";
import { Link } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { enUS } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Bell, Heart, MessageCircle, UserPlus, UserCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/i18n";

export default function Notifications() {
  const { lang, t } = useLanguage();
  const { data: notifications } = useListNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const queryClient = useQueryClient();

  const locale = lang === "id" ? idLocale : enUS;

  const handleMarkAll = () => {
    markAllRead.mutate({}, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      }
    });
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'post_like':
        return <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-500 absolute -bottom-2 -right-2 border-2 border-white"><Heart className="w-4 h-4 fill-current" /></div>;
      case 'post_comment':
        return <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-500 absolute -bottom-2 -right-2 border-2 border-white"><MessageCircle className="w-4 h-4 fill-current" /></div>;
      case 'friend_request':
        return <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-500 absolute -bottom-2 -right-2 border-2 border-white"><UserPlus className="w-4 h-4" /></div>;
      case 'friend_accept':
        return <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-500 absolute -bottom-2 -right-2 border-2 border-white"><UserCheck className="w-4 h-4" /></div>;
      default:
        return <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 absolute -bottom-2 -right-2 border-2 border-white"><Bell className="w-4 h-4" /></div>;
    }
  };

  const getNotificationText = (type: string, actorName: string) => {
    const name = <span className="font-semibold text-gray-900">{actorName}</span>;
    switch (type) {
      case 'post_like': return <>{name} {t("notifLike")}</>;
      case 'post_comment': return <>{name} {t("notifComment")}</>;
      case 'friend_request': return <>{name} {t("notifFriendRequest")}</>;
      case 'friend_accept': return <>{name} {t("notifFriendAccept")}</>;
      case 'message': return <>{name} {t("notifMessage")}</>;
      default: return <>{name} {t("notifInteract")}</>;
    }
  };

  const getNotificationLink = (n: any) => {
    if (n.postId) return `/post/${n.postId}`;
    if (n.type === 'friend_request') return `/friends`;
    if (n.actorId) return `/profile/${n.actorId}`;
    return '#';
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-gray-900">{t("notifications")}</h1>
        <Button variant="ghost" className="text-orange-600 hover:text-orange-700 hover:bg-orange-50" onClick={handleMarkAll} disabled={markAllRead.isPending}>
          {t("markAllRead")}
        </Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden divide-y divide-gray-100">
        {notifications && notifications.length > 0 ? (
          notifications.map(n => (
            <Link
              key={n.id}
              href={getNotificationLink(n)}
              className={`flex items-start gap-4 p-4 transition-colors hover:bg-gray-50 ${!n.isRead ? 'bg-orange-50/30' : ''}`}
              onClick={() => {
                if (!n.isRead) {
                  markRead.mutate({ data: { notificationId: n.id } as any }, {
                    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/notifications'] })
                  });
                }
              }}
            >
              <div className="relative shrink-0 mt-1">
                <UserAvatar url={n.actor?.avatarUrl} name={n.actor?.displayName} className="w-14 h-14" />
                {getNotificationIcon(n.type)}
              </div>
              <div className="flex-1 pt-1">
                <p className="text-gray-800 text-[15px] leading-snug">
                  {getNotificationText(n.type, n.actor?.displayName || (lang === "id" ? "Seseorang" : "Someone"))}
                </p>
                <p className={`text-sm mt-1 ${!n.isRead ? 'text-orange-600 font-medium' : 'text-gray-500'}`}>
                  {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale })}
                </p>
              </div>
              {!n.isRead && <div className="w-3 h-3 bg-orange-500 rounded-full mt-3 shrink-0" />}
            </Link>
          ))
        ) : (
          <div className="py-16 text-center text-gray-500 flex flex-col items-center">
            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
              <Bell className="w-8 h-8 text-gray-300" />
            </div>
            {t("noNotifications")}
          </div>
        )}
      </div>
    </div>
  );
}
