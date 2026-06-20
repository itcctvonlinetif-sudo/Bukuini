import { useState, useRef } from "react";
import { authFetch } from "@/lib/auth-fetch";
import { useGetFeed, useCreatePost, useGetMe, getGetFeedQueryKey, useGetFriendSuggestions, useSendFriendRequest } from "@workspace/api-client-react";
import { PostCard } from "@/components/post-card";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Image as ImageIcon, Send, Loader2, MessageCircle, X, Users } from "lucide-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useLocation } from "wouter";
import { useLanguage } from "@/lib/i18n";

interface GroupMember {
  id: number;
  userId: number;
  title: string | null;
  user: { id: number; displayName: string; username: string; avatarUrl?: string | null } | null;
}

interface UserGroup {
  id: number;
  name: string;
  avatarUrl?: string | null;
  myTitle: string | null;
  members: GroupMember[];
}

const GROUP_COLORS = [
  "bg-orange-500", "bg-blue-500", "bg-emerald-500", "bg-purple-500",
  "bg-pink-500", "bg-indigo-500", "bg-teal-500", "bg-rose-500",
];

function groupColor(id: number) {
  return GROUP_COLORS[id % GROUP_COLORS.length];
}

function GroupIcon({ group }: { group: UserGroup }) {
  if (group.avatarUrl) {
    return (
      <img
        src={group.avatarUrl}
        alt={group.name}
        className="w-12 h-12 rounded-2xl object-cover shadow-sm"
      />
    );
  }
  return (
    <div className={`w-12 h-12 rounded-2xl ${groupColor(group.id)} flex items-center justify-center text-white font-black text-lg shadow-sm`}>
      {group.name.charAt(0).toUpperCase()}
    </div>
  );
}

function GroupsWidget() {
  const [selectedGroup, setSelectedGroup] = useState<UserGroup | null>(null);
  const [, setLocation] = useLocation();

  const { data: myGroups, isLoading: myLoading } = useQuery<UserGroup[]>({
    queryKey: ["/api/users/me/groups"],
    queryFn: async () => {
      const res = await authFetch("/api/users/me/groups");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: allGroups, isLoading: allLoading } = useQuery<UserGroup[]>({
    queryKey: ["/api/groups/all"],
    queryFn: async () => {
      const res = await authFetch("/api/groups/all");
      if (!res.ok) return null as unknown as UserGroup[];
      return res.json();
    },
  });

  const isLoading = myLoading || allLoading;
  const isAdmin = Array.isArray(allGroups) && allGroups !== null;
  const groups = isAdmin ? allGroups! : (myGroups ?? []);

  if (isLoading) return null;
  if (!groups || groups.length === 0) return null;

  return (
    <>
      <Card className="shadow-sm border-gray-200">
        <CardContent className="p-5">
          <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-orange-500" />
            {isAdmin ? "Semua Grup" : "Grupku"}
          </h3>

          <div className="flex flex-wrap gap-3">
            {groups.map(group => (
              <button
                key={group.id}
                onClick={() => setSelectedGroup(group)}
                className="flex flex-col items-center gap-1.5 group"
                title={group.name}
              >
                <div className="group-hover:scale-110 transition-transform">
                  <GroupIcon group={group} />
                </div>
                <span className="text-xs text-gray-600 font-medium max-w-[52px] truncate">{group.name}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelectedGroup(null)}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[80vh] overflow-hidden flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className={`${selectedGroup.avatarUrl ? "bg-gray-900" : groupColor(selectedGroup.id)} p-5 text-white`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {selectedGroup.avatarUrl && (
                    <img src={selectedGroup.avatarUrl} alt={selectedGroup.name} className="w-12 h-12 rounded-xl object-cover" />
                  )}
                  <div>
                    <div className="text-2xl font-black">{selectedGroup.name}</div>
                    <div className="text-sm opacity-80">{selectedGroup.members.length} anggota</div>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedGroup(null)}
                  className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {selectedGroup.myTitle && (
                <div className="mt-2 inline-block bg-white/20 text-white text-xs font-semibold px-3 py-1 rounded-full">
                  {selectedGroup.myTitle}
                </div>
              )}
            </div>

            <div className="overflow-y-auto flex-1 p-4 space-y-3">
              {selectedGroup.members.map(member => (
                <div key={member.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 transition-colors">
                  <Link href={`/profile/${member.userId}`} onClick={() => setSelectedGroup(null)}>
                    <UserAvatar url={member.user?.avatarUrl} name={member.user?.displayName} className="w-10 h-10 shrink-0 hover:opacity-90 transition-opacity" />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link href={`/profile/${member.userId}`} onClick={() => setSelectedGroup(null)}>
                      <div className="font-semibold text-sm text-gray-900 hover:text-orange-600 transition-colors truncate">
                        {member.user?.displayName}
                      </div>
                    </Link>
                    {member.title && (
                      <div className="text-xs text-gray-500 truncate">{member.title}</div>
                    )}
                  </div>
                  <button
                    className="shrink-0 w-8 h-8 bg-orange-100 hover:bg-orange-200 text-orange-600 rounded-full flex items-center justify-center transition-colors"
                    title="Kirim pesan"
                    onClick={() => {
                      setSelectedGroup(null);
                      setLocation(`/messages?userId=${member.userId}`);
                    }}
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function Feed() {
  const { t } = useLanguage();
  const { data: me } = useGetMe();
  const { data: feedData, isLoading: isFeedLoading } = useGetFeed({});
  const { data: suggestions } = useGetFriendSuggestions();

  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [sentRequests, setSentRequests] = useState<Set<number>>(new Set());

  const createPost = useCreatePost();
  const sendRequest = useSendFriendRequest();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePost = () => {
    if (!content.trim() && !imageUrl) return;
    createPost.mutate(
      { data: { content: content.trim(), imageUrl: imageUrl ?? undefined } },
      {
        onSuccess: () => {
          setContent("");
          setImageUrl(null);
          queryClient.invalidateQueries({ queryKey: ['/api/feed'] });
          queryClient.invalidateQueries({ queryKey: ['/api/users/me/stats'] });
        }
      }
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await authFetch("/api/upload", { method: "POST", body: form });
      if (!res.ok) throw new Error("Upload gagal");
      const data = await res.json() as { url: string };
      setImageUrl(data.url);
    } catch {
      alert("Gagal mengunggah foto. Coba lagi.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddFriend = (userId: number) => {
    setSentRequests(prev => new Set(prev).add(userId));
    sendRequest.mutate(
      { data: { toUserId: userId } },
      {
        onError: () => {
          setSentRequests(prev => { const s = new Set(prev); s.delete(userId); return s; });
        },
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['/api/friends/suggestions'] });
        }
      }
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-6">
        <Card className="shadow-sm border-gray-200">
          <CardContent className="p-4">
            <div className="flex gap-4">
              <UserAvatar url={me?.avatarUrl} name={me?.displayName} className="w-10 h-10 shrink-0" />
              <div className="flex-1 space-y-3">
                <Textarea
                  placeholder={`${t("whatsOnMind")}, ${me?.displayName?.split(' ')[0] || ''}?`}
                  className="min-h-[80px] bg-gray-50 border-transparent focus:bg-white resize-none text-base"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
                {imageUrl && (
                  <div className="relative inline-block">
                    <img src={imageUrl} alt="preview" className="max-h-48 rounded-lg object-cover border border-gray-200" />
                    <button
                      onClick={() => setImageUrl(null)}
                      className="absolute top-1 right-1 bg-black/60 rounded-full p-0.5 text-white hover:bg-black/80"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <Button
                    variant="ghost"
                    className="text-gray-500 hover:text-orange-600 hover:bg-orange-50 -ml-2"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                  >
                    {isUploading ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <ImageIcon className="h-5 w-5 mr-2" />}
                    {t("photoVideo")}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <Button
                    className="bg-orange-500 hover:bg-orange-600 text-white"
                    onClick={handlePost}
                    disabled={(!content.trim() && !imageUrl) || createPost.isPending}
                  >
                    {createPost.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                    {t("post")}
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {isFeedLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="p-4 space-y-4">
                <div className="flex gap-4 items-center">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-20 w-full" />
              </Card>
            ))
          ) : feedData?.posts && feedData.posts.length > 0 ? (
            feedData.posts.map(post => (
              <PostCard key={post.id} post={post} />
            ))
          ) : (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">{t("noPost")}</h3>
              <p className="text-gray-500 mt-1">{t("noPostDesc")}</p>
            </div>
          )}
        </div>
      </div>

      <div className="hidden lg:block lg:col-span-4 space-y-6">
        <div className="sticky top-24 space-y-6">
          <GroupsWidget />

          <Card className="shadow-sm border-gray-200">
            <CardContent className="p-5">
              <h3 className="font-bold text-gray-900 mb-4">{t("mightKnow")}</h3>
              <div className="space-y-4">
                {suggestions?.length ? suggestions.slice(0, 5).map(user => {
                  const sent = sentRequests.has(user.id);
                  return (
                    <div key={user.id} className="flex items-center gap-3">
                      <Link href={`/profile/${user.id}`} className="shrink-0">
                        <UserAvatar url={user.avatarUrl} name={user.displayName} className="w-10 h-10" />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link href={`/profile/${user.id}`} className="font-medium text-sm text-gray-900 hover:underline truncate block">
                          {user.displayName}
                        </Link>
                        <p className="text-xs text-gray-500 truncate">@{user.username}</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className={`shrink-0 h-8 px-3 rounded-full border-orange-200 ${sent ? "text-gray-400 border-gray-200" : "text-orange-600 hover:bg-orange-50"}`}
                        onClick={() => !sent && handleAddFriend(user.id)}
                        disabled={sent}
                      >
                        {sent ? t("pendingSent") : t("add")}
                      </Button>
                    </div>
                  );
                }) : (
                  <p className="text-sm text-gray-500 text-center py-4">{t("noSuggestion")}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
