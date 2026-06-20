import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useListFriends, useListFriendRequests, useGetFriendSuggestions, useAcceptFriendRequest, useDeclineFriendRequest, useSendFriendRequest } from "@workspace/api-client-react";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/i18n";

export default function Friends() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("friends");
  const queryClient = useQueryClient();

  const { data: friends } = useListFriends();
  const { data: requests } = useListFriendRequests();
  const { data: suggestions } = useGetFriendSuggestions();

  const acceptRequest = useAcceptFriendRequest();
  const declineRequest = useDeclineFriendRequest();
  const sendRequest = useSendFriendRequest();

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
    queryClient.invalidateQueries({ queryKey: ['/api/friends/requests'] });
    queryClient.invalidateQueries({ queryKey: ['/api/friends/suggestions'] });
  };

  const handleAccept = (requestId: number) => {
    acceptRequest.mutate({ requestId }, { onSuccess: invalidateQueries });
  };

  const handleDecline = (requestId: number) => {
    declineRequest.mutate({ requestId }, { onSuccess: invalidateQueries });
  };

  const handleAdd = (userId: number) => {
    sendRequest.mutate({ data: { toUserId: userId } }, { onSuccess: invalidateQueries });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{t("friends")}</h1>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-white border border-gray-200 h-auto p-1 shadow-sm mb-6">
          <TabsTrigger value="friends" className="data-[state=active]:bg-gray-100 data-[state=active]:text-orange-600 rounded-md px-6 py-2">
            {t("myFriends")} {friends && friends.length > 0 && <span className="ml-2 bg-gray-200 text-gray-700 py-0.5 px-2 rounded-full text-xs">{friends.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="requests" className="data-[state=active]:bg-gray-100 data-[state=active]:text-orange-600 rounded-md px-6 py-2">
            {t("requests")} {requests && requests.length > 0 && <span className="ml-2 bg-orange-500 text-white py-0.5 px-2 rounded-full text-xs">{requests.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="suggestions" className="data-[state=active]:bg-gray-100 data-[state=active]:text-orange-600 rounded-md px-6 py-2">
            {t("suggestions")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="friends" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {friends && friends.length > 0 ? friends.map(friend => (
              <div key={friend.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex items-center gap-4">
                <Link href={`/profile/${friend.id}`}>
                  <UserAvatar url={friend.avatarUrl} name={friend.displayName} className="w-16 h-16" />
                </Link>
                <div className="flex-1 min-w-0">
                  <Link href={`/profile/${friend.id}`} className="font-semibold text-gray-900 hover:underline block truncate">
                    {friend.displayName}
                  </Link>
                  <p className="text-sm text-gray-500 truncate">@{friend.username}</p>
                </div>
              </div>
            )) : (
              <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-xl border border-gray-200">
                {t("noFriends")}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="requests" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {requests && requests.length > 0 ? requests.map(req => {
              const user = req.fromUser;
              if (!user) return null;
              return (
                <div key={req.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <Link href={`/profile/${user.id}`}>
                      <UserAvatar url={user.avatarUrl} name={user.displayName} className="w-16 h-16" />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link href={`/profile/${user.id}`} className="font-semibold text-gray-900 hover:underline block truncate">
                        {user.displayName}
                      </Link>
                      <p className="text-sm text-gray-500 truncate">@{user.username}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 w-full">
                    <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={() => handleAccept(req.id)} disabled={acceptRequest.isPending}>
                      {t("confirm")}
                    </Button>
                    <Button variant="outline" className="flex-1" onClick={() => handleDecline(req.id)} disabled={declineRequest.isPending}>
                      {t("delete")}
                    </Button>
                  </div>
                </div>
              );
            }) : (
              <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-xl border border-gray-200">
                {t("noRequests")}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="suggestions" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suggestions && suggestions.length > 0 ? suggestions.map(user => (
              <div key={user.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <Link href={`/profile/${user.id}`}>
                    <UserAvatar url={user.avatarUrl} name={user.displayName} className="w-16 h-16" />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link href={`/profile/${user.id}`} className="font-semibold text-gray-900 hover:underline block truncate">
                      {user.displayName}
                    </Link>
                    <p className="text-sm text-gray-500 truncate">@{user.username}</p>
                  </div>
                </div>
                <Button className="w-full bg-orange-50 hover:bg-orange-100 text-orange-600 border-none shadow-none" onClick={() => handleAdd(user.id)} disabled={sendRequest.isPending}>
                  {t("addFriend")}
                </Button>
              </div>
            )) : (
              <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-xl border border-gray-200">
                {t("noSuggestions")}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
