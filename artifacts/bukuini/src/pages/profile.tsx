import { useParams, Link } from "wouter";
import { useGetUserById, useGetPostsByUser, useGetMe, getGetUserByIdQueryKey, getGetPostsByUserQueryKey, useSendFriendRequest, useRemoveFriend, useAcceptFriendRequest, useDeclineFriendRequest } from "@workspace/api-client-react";
import { PostCard } from "@/components/post-card";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { MapPin, Link as LinkIcon, Calendar, Edit, UserPlus, UserCheck, Clock, Phone, Home, Instagram, Youtube } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { enUS } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/i18n";

export default function Profile() {
  const { userId } = useParams<{ userId: string }>();
  const queryClient = useQueryClient();
  const { lang, t } = useLanguage();
  const dateLocale = lang === "id" ? idLocale : enUS;

  const { data: me } = useGetMe();
  const isOwnProfile = me?.id.toString() === userId;

  const { data: user, isLoading: isUserLoading } = useGetUserById(userId || "", {
    query: { enabled: !!userId, queryKey: getGetUserByIdQueryKey(userId || "") }
  });

  const { data: postsData, isLoading: isPostsLoading } = useGetPostsByUser(userId || "", {
    query: { enabled: !!userId, queryKey: getGetPostsByUserQueryKey(userId || "") }
  });

  const sendRequest = useSendFriendRequest();
  const acceptRequest = useAcceptFriendRequest();
  const declineRequest = useDeclineFriendRequest();
  const removeFriend = useRemoveFriend();

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: getGetUserByIdQueryKey(userId || "") });
    queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
  };

  const handleFriendAction = () => {
    if (!user) return;
    const friendRequestId = (user as any).friendRequestId as number | null;
    if (user.friendshipStatus === 'none' || !user.friendshipStatus) {
      sendRequest.mutate({ data: { toUserId: user.id } }, { onSuccess: invalidateQueries });
    } else if (user.friendshipStatus === 'friends' && friendRequestId) {
      removeFriend.mutate({ requestId: friendRequestId }, { onSuccess: invalidateQueries });
    } else if (user.friendshipStatus === 'pending_received' && friendRequestId) {
      acceptRequest.mutate({ requestId: friendRequestId }, { onSuccess: invalidateQueries });
    }
  };

  const renderFriendButton = () => {
    if (isOwnProfile) {
      return (
        <Link href="/profile/edit">
          <Button className="bg-gray-100 hover:bg-gray-200 text-gray-900 border border-gray-200">
            <Edit className="w-4 h-4 mr-2" />
            {t("editProfile")}
          </Button>
        </Link>
      );
    }
    if (user?.friendshipStatus === 'friends') {
      return (
        <Button variant="outline" className="text-gray-700" onClick={handleFriendAction} disabled={removeFriend.isPending}>
          <UserCheck className="w-4 h-4 mr-2 text-green-600" />
          {t("friendStatus")}
        </Button>
      );
    }
    if (user?.friendshipStatus === 'pending_sent') {
      return (
        <Button variant="outline" className="text-gray-500" disabled>
          <Clock className="w-4 h-4 mr-2" />
          {t("pendingSent")}
        </Button>
      );
    }
    if (user?.friendshipStatus === 'pending_received') {
      return (
        <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleFriendAction} disabled={acceptRequest.isPending}>
          {t("pendingReceived")}
        </Button>
      );
    }
    return (
      <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={handleFriendAction} disabled={sendRequest.isPending}>
        <UserPlus className="w-4 h-4 mr-2" />
        {t("sendRequest")}
      </Button>
    );
  };

  if (isUserLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="w-full h-64 rounded-b-xl" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <Skeleton className="w-32 h-32 rounded-full -mt-16 border-4 border-white" />
          <div className="mt-4 space-y-2">
            <Skeleton className="w-48 h-8" />
            <Skeleton className="w-32 h-4" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <div className="text-center py-20">{t("pageNotFound")}</div>;
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden pb-8">
      <div className="h-48 sm:h-64 md:h-80 w-full bg-gray-200 relative overflow-hidden">
        {user.coverUrl ? (
          <img src={user.coverUrl} alt={t("coverPhotoAlt")} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-orange-200 to-orange-400 opacity-50" />
        )}
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative flex justify-between items-end -mt-12 sm:-mt-16 mb-4">
          <UserAvatar
            url={user.avatarUrl}
            name={user.displayName}
            className="w-24 h-24 sm:w-32 sm:h-32 border-4 border-white shadow-md bg-white text-3xl"
          />
          <div className="pb-2">
            {renderFriendButton()}
          </div>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{user.displayName}</h1>
          <p className="text-gray-500 font-medium">@{user.username}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 className="font-bold text-gray-900 mb-3 text-lg">Intro</h3>
              {user.bio ? (
                <p className="text-gray-700 mb-4 whitespace-pre-wrap">{user.bio}</p>
              ) : (
                <p className="text-gray-400 italic mb-4">{lang === "id" ? "Belum ada bio." : "No bio yet."}</p>
              )}
              <div className="space-y-3 text-sm text-gray-600">
                {user.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span>{lang === "id" ? "Tinggal di" : "Lives in"} <strong className="text-gray-800">{user.location}</strong></span>
                  </div>
                )}
                {(user as any).address && (
                  <div className="flex items-center gap-2">
                    <Home className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-700">{(user as any).address}</span>
                  </div>
                )}
                {(user as any).phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-700">{(user as any).phone}</span>
                  </div>
                )}
                {user.website && (
                  <div className="flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-gray-400" />
                    <a href={user.website} target="_blank" rel="noreferrer" className="text-orange-600 hover:underline truncate">
                      {user.website.replace(/^https?:\/\//, '')}
                    </a>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span>
                    {lang === "id" ? "Bergabung" : "Joined"}{" "}
                    {format(new Date(user.createdAt), 'MMMM yyyy', { locale: dateLocale })}
                  </span>
                </div>
              </div>

              {((user as any).instagram || (user as any).tiktok || (user as any).facebook || (user as any).twitter || (user as any).youtube) && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Media Sosial</h4>
                  <div className="space-y-2 text-sm">
                    {(user as any).instagram && (
                      <a href={`https://instagram.com/${((user as any).instagram as string).replace('@', '')}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 text-pink-600 hover:underline">
                        <Instagram className="w-4 h-4" />
                        <span>{(user as any).instagram}</span>
                      </a>
                    )}
                    {(user as any).tiktok && (
                      <a href={`https://tiktok.com/@${((user as any).tiktok as string).replace('@', '')}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 text-gray-800 hover:underline">
                        <span className="w-4 h-4 text-center text-xs font-black shrink-0">TK</span>
                        <span>{(user as any).tiktok}</span>
                      </a>
                    )}
                    {(user as any).facebook && (
                      <a href={`https://facebook.com/${(user as any).facebook}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 text-blue-600 hover:underline">
                        <span className="w-4 h-4 text-center text-xs font-black shrink-0">FB</span>
                        <span>{(user as any).facebook}</span>
                      </a>
                    )}
                    {(user as any).twitter && (
                      <a href={`https://x.com/${((user as any).twitter as string).replace('@', '')}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 text-gray-900 hover:underline">
                        <span className="w-4 h-4 text-center text-xs font-black shrink-0">𝕏</span>
                        <span>{(user as any).twitter}</span>
                      </a>
                    )}
                    {(user as any).youtube && (
                      <a href={((user as any).youtube as string).startsWith('http') ? (user as any).youtube : `https://youtube.com/${(user as any).youtube}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 text-red-600 hover:underline">
                        <Youtube className="w-4 h-4" />
                        <span>{(user as any).youtube}</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-5 pt-5 border-t border-gray-200 flex justify-between text-center">
                <div>
                  <div className="font-bold text-xl text-gray-900">{user.friendCount || 0}</div>
                  <div className="text-xs text-gray-500">{t("friendsCount")}</div>
                </div>
                <div>
                  <div className="font-bold text-xl text-gray-900">{user.postCount || 0}</div>
                  <div className="text-xs text-gray-500">{t("posts")}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-4">
            <h3 className="font-bold text-gray-900 text-lg mb-2">{t("posts")}</h3>
            {isPostsLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-40 w-full rounded-xl" />
                <Skeleton className="h-40 w-full rounded-xl" />
              </div>
            ) : postsData?.posts && postsData.posts.length > 0 ? (
              postsData.posts.map(post => (
                <PostCard key={post.id} post={post} />
              ))
            ) : (
              <div className="text-center py-12 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-gray-500">{t("noPost")}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
