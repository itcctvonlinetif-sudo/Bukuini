import { useState, useEffect, useRef } from "react";
import { authFetch } from "@/lib/auth-fetch";
import {
  useListConversations,
  useGetConversationMessages,
  useSendConversationMessage,
  useCreateConversation,
  useListFriends,
  useGetMe,
} from "@workspace/api-client-react";
import { UserAvatar } from "@/components/user-avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Search, Edit, MessageCircle, X, Image, Loader2, ArrowLeft, Users } from "lucide-react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { useSearch } from "wouter";

async function uploadFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await authFetch("/api/upload", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Upload failed");
  const data = await res.json();
  return data.url as string;
}

type ConvItem = {
  id: number;
  isGroupChat: boolean;
  groupId: number | null;
  groupName: string | null;
  groupAvatarUrl: string | null;
  otherUser: { id: number; displayName: string; avatarUrl?: string; username: string } | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  createdAt: string;
};

function GroupAvatar({ name, avatarUrl, className }: { name?: string | null; avatarUrl?: string | null; className?: string }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name ?? "Group"} className={`rounded-full object-cover ${className}`} />;
  }
  const initials = (name ?? "G").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
  return (
    <div className={`rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-sm shrink-0 ${className}`}>
      {initials}
    </div>
  );
}

export default function Messages() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const search = useSearch();

  const { data: conversationsRaw } = useListConversations();
  const conversations = conversationsRaw as ConvItem[] | undefined;
  const { data: friends } = useListFriends();
  const { data: me } = useGetMe();

  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [friendSearch, setFriendSearch] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: messagesData, refetch } = useGetConversationMessages(
    activeConvId?.toString() || "",
    { query: { enabled: !!activeConvId, refetchInterval: 2000 } }
  );

  const sendMessage = useSendConversationMessage();
  const createConversation = useCreateConversation();
  const sendFnRef = useRef(sendMessage.mutate);
  sendFnRef.current = sendMessage.mutate;
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const userId = params.get("userId");
    if (userId && conversations) {
      const conv = conversations.find(c => !c.isGroupChat && c.otherUser?.id === parseInt(userId));
      if (conv) {
        setActiveConvId(conv.id);
        setMobileView("chat");
      } else {
        handleStartChat(parseInt(userId));
      }
    } else if (conversations && conversations.length > 0 && !activeConvId) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, search]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesData]);

  useEffect(() => {
    if (messagesData && activeConvId) {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    }
  }, [messagesData]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && !pendingImageUrl) || !activeConvId) return;

    const payload: { content?: string; imageUrl?: string } = {};
    if (content.trim()) payload.content = content.trim();
    if (pendingImageUrl) payload.imageUrl = pendingImageUrl;

    sendFnRef.current(
      { conversationId: activeConvId.toString(), data: payload as Parameters<typeof sendFnRef.current>[0]["data"] },
      {
        onSuccess: () => {
          setContent("");
          setPendingImageUrl(null);
          refetch();
          queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
        },
      }
    );
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await uploadFile(file);
      setPendingImageUrl(url);
    } catch {
      toast({ description: "Gagal mengunggah gambar. Coba lagi.", variant: "destructive" });
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleStartChat = (friendId: number) => {
    createConversation.mutate(
      { data: { otherUserId: friendId } },
      {
        onSuccess: (conv) => {
          queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
          setActiveConvId(conv.id);
          setMobileView("chat");
          setShowNewChat(false);
          setFriendSearch("");
        },
      }
    );
  };

  const handleSelectConv = (convId: number) => {
    setActiveConvId(convId);
    setMobileView("chat");
  };

  const activeConv = conversations?.find((c) => c.id === activeConvId);
  const filteredFriends = friends?.filter((f) =>
    f.displayName?.toLowerCase().includes(friendSearch.toLowerCase()) ||
    f.username?.toLowerCase().includes(friendSearch.toLowerCase())
  );

  const isGroupChat = activeConv?.isGroupChat ?? false;
  const isAdminMonitoring = isGroupChat && me?.isAdmin &&
    !conversations?.find(c => c.id === activeConvId && c.isGroupChat);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden h-[calc(100dvh-8rem)] flex relative">
      {showNewChat && (
        <div className="absolute inset-0 z-20 bg-black/30 flex items-start justify-center pt-16">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">Pesan Baru</h3>
              <button
                onClick={() => { setShowNewChat(false); setFriendSearch(""); }}
                className="text-gray-400 hover:text-gray-700 rounded-full p-1 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 border-b border-gray-100">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  autoFocus
                  className="pl-9 bg-gray-50 border-transparent rounded-full h-9"
                  placeholder="Cari teman..."
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
              {filteredFriends && filteredFriends.length > 0 ? (
                filteredFriends.map((friend) => (
                  <button
                    key={friend.id}
                    onClick={() => handleStartChat(friend.id)}
                    disabled={createConversation.isPending}
                    className="w-full flex items-center gap-3 p-3 hover:bg-orange-50 text-left transition-colors"
                  >
                    <UserAvatar url={friend.avatarUrl} name={friend.displayName} className="w-10 h-10 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{friend.displayName}</p>
                      <p className="text-sm text-gray-500 truncate">@{friend.username}</p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-6 text-center text-sm text-gray-500">
                  {friends?.length === 0 ? "Belum punya teman. Tambahkan teman dulu!" : "Tidak ada hasil."}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Conversation list */}
      <div className={`${mobileView === "chat" ? "hidden md:flex" : "flex"} w-full md:w-80 flex-shrink-0 border-r border-gray-200 flex-col bg-white`}>
        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white z-10">
          <h2 className="text-xl font-bold text-gray-900">{t("chats")}</h2>
          <Button
            variant="ghost"
            size="icon"
            className="text-orange-500 rounded-full hover:bg-orange-50"
            onClick={() => setShowNewChat(true)}
            title="Pesan baru"
          >
            <Edit className="w-5 h-5" />
          </Button>
        </div>
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input className="pl-9 bg-gray-50 border-transparent rounded-full h-9" placeholder={t("searchMessage")} />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations?.map((conv) => (
            <button
              key={conv.id}
              onClick={() => handleSelectConv(conv.id)}
              className={`w-full flex items-center gap-3 p-3 transition-colors text-left ${activeConvId === conv.id ? "bg-orange-50" : "hover:bg-gray-50"}`}
            >
              <div className="w-12 h-12 shrink-0 relative">
                {conv.isGroupChat ? (
                  <>
                    <GroupAvatar name={conv.groupName} avatarUrl={conv.groupAvatarUrl} className="w-12 h-12" />
                    <div className="absolute -bottom-0.5 -right-0.5 bg-orange-500 rounded-full p-0.5">
                      <Users className="w-2.5 h-2.5 text-white" />
                    </div>
                  </>
                ) : (
                  <UserAvatar url={conv.otherUser?.avatarUrl} name={conv.otherUser?.displayName} className="w-12 h-12" />
                )}
                {conv.unreadCount > 0 && activeConvId !== conv.id && (
                  <span className="absolute -top-1 -left-1 bg-orange-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center rounded-full px-1 shadow-sm ring-2 ring-white">
                    {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-0.5">
                  <p className={`font-semibold truncate ${conv.unreadCount && activeConvId !== conv.id ? "text-gray-900" : "text-gray-800"}`}>
                    {conv.isGroupChat ? conv.groupName : conv.otherUser?.displayName}
                  </p>
                  {conv.lastMessageAt && (
                    <span className={`text-xs shrink-0 ml-2 ${conv.unreadCount && activeConvId !== conv.id ? "text-orange-500 font-semibold" : "text-gray-500"}`}>
                      {format(new Date(conv.lastMessageAt), "HH:mm")}
                    </span>
                  )}
                </div>
                <div className="flex items-center">
                  <p className={`text-sm truncate flex-1 ${conv.unreadCount && activeConvId !== conv.id ? "text-gray-900 font-semibold" : "text-gray-500"}`}>
                    {conv.lastMessage || t("startNewChat")}
                  </p>
                </div>
              </div>
            </button>
          ))}
          {(!conversations || conversations.length === 0) && (
            <div className="p-8 text-center">
              <p className="text-gray-500 text-sm mb-3">{t("noConversations")}</p>
              <Button
                size="sm"
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-full px-4"
                onClick={() => setShowNewChat(true)}
              >
                Mulai Chat
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Chat panel */}
      <div className={`${mobileView === "list" ? "hidden md:flex" : "flex"} flex-1 flex-col bg-gray-50/50 relative`}>
        {activeConvId && activeConv ? (
          <>
            <div className="h-14 border-b border-gray-200 bg-white flex items-center px-4 gap-3 sticky top-0 z-10">
              <button
                className="md:hidden text-gray-500 hover:text-gray-800 p-1 -ml-1 rounded-full"
                onClick={() => setMobileView("list")}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              {activeConv.isGroupChat ? (
                <>
                  <div className="relative shrink-0">
                    <GroupAvatar name={activeConv.groupName} avatarUrl={activeConv.groupAvatarUrl} className="w-9 h-9" />
                    <div className="absolute -bottom-0.5 -right-0.5 bg-orange-500 rounded-full p-0.5">
                      <Users className="w-2 h-2 text-white" />
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{activeConv.groupName}</h3>
                    <p className="text-xs text-gray-500">Group Chat</p>
                  </div>
                </>
              ) : (
                <>
                  <UserAvatar url={activeConv.otherUser?.avatarUrl} name={activeConv.otherUser?.displayName} className="w-9 h-9" />
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{activeConv.otherUser?.displayName}</h3>
                  </div>
                </>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messagesData?.messages.map((msg) => {
                const isMine = msg.sender?.id === me?.id;
                const hasImage = !!(msg as any).imageUrl;
                const imageUrl = (msg as any).imageUrl as string | undefined;
                const showSender = isGroupChat && !isMine;
                return (
                  <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"} gap-2`}>
                    {showSender && (
                      <UserAvatar
                        url={(msg as any).sender?.avatarUrl}
                        name={(msg as any).sender?.displayName}
                        className="w-7 h-7 shrink-0 mt-1"
                      />
                    )}
                    <div className={`max-w-[75%] ${showSender ? "" : isGroupChat ? "ml-9" : ""}`}>
                      {showSender && (
                        <p className="text-xs text-gray-500 font-medium mb-1 ml-1">
                          {(msg as any).sender?.displayName}
                        </p>
                      )}
                      <div className={`rounded-2xl overflow-hidden ${isMine ? "bg-orange-500 text-white rounded-br-sm" : "bg-white border border-gray-200 text-gray-900 rounded-bl-sm"}`}>
                        {hasImage && imageUrl && (
                          <a href={imageUrl} target="_blank" rel="noreferrer">
                            <img
                              src={imageUrl}
                              alt="Gambar pesan"
                              className="w-full max-w-[260px] object-cover rounded-xl"
                            />
                          </a>
                        )}
                        {msg.content && (
                          <div className="px-4 py-2">
                            <p className="whitespace-pre-wrap text-[15px]">{msg.content}</p>
                          </div>
                        )}
                        <div className={`text-[11px] px-4 pb-2 text-right ${isMine ? "text-orange-100" : "text-gray-400"}`}>
                          {format(new Date(msg.createdAt), "HH:mm")}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 bg-white border-t border-gray-200 space-y-2">
              {pendingImageUrl && (
                <div className="flex items-center gap-2 bg-orange-50 rounded-xl p-2 border border-orange-200">
                  <img src={pendingImageUrl} alt="Preview" className="w-12 h-12 object-cover rounded-lg shrink-0" />
                  <span className="text-sm text-gray-700 flex-1 truncate">Gambar siap dikirim</span>
                  <button onClick={() => setPendingImageUrl(null)} className="text-gray-400 hover:text-red-500 p-1">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              <form onSubmit={handleSend} className="flex gap-2 items-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                  className="hidden"
                  onChange={handleImagePick}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-gray-500 hover:text-orange-500 hover:bg-orange-50 shrink-0"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                  title="Kirim foto/video"
                >
                  {uploadingImage ? <Loader2 className="w-5 h-5 animate-spin" /> : <Image className="w-5 h-5" />}
                </Button>
                <Input
                  className="flex-1 rounded-full bg-gray-100 border-transparent focus-visible:ring-orange-500 px-4"
                  placeholder={isGroupChat && me?.isAdmin && !conversations?.find(c => c.id === activeConvId && c.isGroupChat && !c.isGroupChat)
                    ? "Anda memantau group ini sebagai admin..."
                    : t("typeMessage")}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e as any);
                    }
                  }}
                />
                <Button
                  type="submit"
                  size="icon"
                  className="rounded-full bg-orange-500 hover:bg-orange-600 text-white shrink-0"
                  disabled={(!content.trim() && !pendingImageUrl) || sendMessage.isPending}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <MessageCircle className="w-10 h-10 text-gray-400" />
            </div>
            <p className="mb-3">{t("selectConversation")}</p>
            <Button
              size="sm"
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-full px-5"
              onClick={() => setShowNewChat(true)}
            >
              Mulai Chat Baru
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
