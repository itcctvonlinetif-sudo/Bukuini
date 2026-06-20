import { useState, useRef, useEffect } from "react";
import { authFetch } from "@/lib/auth-fetch";
import { Post, useLikePost, useCreateComment, useDeletePost, getGetFeedQueryKey, getGetPostsByUserQueryKey, getGetPostQueryKey, useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { UserAvatar } from "./user-avatar";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Heart, MessageCircle, Share2, MoreHorizontal, Send, Loader2, Pencil, Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "wouter";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface Comment {
  id: number;
  content: string;
  createdAt: string;
  author?: { id: number; displayName: string; avatarUrl?: string; username: string };
}

interface PostCardProps {
  post: Post;
  hideCommentLink?: boolean;
}

export function PostCard({ post, hideCommentLink }: PostCardProps) {
  const queryClient = useQueryClient();
  const likePost = useLikePost();
  const deletePost = useDeletePost();
  const createComment = useCreateComment();
  const { toast } = useToast();
  const { data: me } = useGetMe();
  const likeFnRef = useRef(likePost.mutate);
  likeFnRef.current = likePost.mutate;

  const isOwn = me?.id === post.authorId;
  const isAdmin = me?.isAdmin === true;

  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content || "");
  const [editSaving, setEditSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const { data: commentsData, isLoading: commentsLoading, refetch: refetchComments } = useQuery<Comment[]>({
    queryKey: [`/api/posts/${post.id}/comments`],
    queryFn: async () => {
      const res = await authFetch(`/api/posts/${post.id}/comments`);
      if (!res.ok) throw new Error("Failed to fetch comments");
      return res.json();
    },
    enabled: showComments,
  });

  const comments = commentsData ?? [];

  const handleLike = () => {
    const wasLiked = post.isLiked;
    const patchData = (old: unknown) => {
      if (!old || typeof old !== "object") return old;
      const data = old as Record<string, unknown>;
      if (Array.isArray(data.posts)) {
        return {
          ...data,
          posts: (data.posts as Post[]).map((p) =>
            p.id === post.id
              ? { ...p, isLiked: !wasLiked, likeCount: wasLiked ? p.likeCount - 1 : p.likeCount + 1 }
              : p
          ),
        };
      }
      if ((data as Post).id === post.id) {
        return { ...data, isLiked: !wasLiked, likeCount: wasLiked ? post.likeCount - 1 : post.likeCount + 1 };
      }
      return old;
    };
    queryClient.setQueriesData({ queryKey: getGetFeedQueryKey() }, patchData);
    queryClient.setQueriesData({ queryKey: getGetPostsByUserQueryKey(post.authorId.toString()) }, patchData);
    queryClient.setQueryData(getGetPostQueryKey(post.id.toString()), patchData);
    likeFnRef.current({ postId: post.id });
  };

  const handleShare = () => {
    const url = `${window.location.origin}/post/${post.id}`;
    navigator.clipboard.writeText(url).then(() => {
      toast({ description: "Link postingan disalin ke clipboard!" });
    }).catch(() => {
      toast({ description: `Link: /post/${post.id}`, variant: "destructive" });
    });
  };

  const handleDelete = async () => {
    try {
      const res = await authFetch(`/api/posts/${post.id}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 204) throw new Error();
      queryClient.setQueriesData({ queryKey: getGetFeedQueryKey() }, (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        const data = old as Record<string, unknown>;
        if (Array.isArray(data.posts)) {
          return { ...data, posts: (data.posts as Post[]).filter(p => p.id !== post.id) };
        }
        return old;
      });
      queryClient.setQueriesData({ queryKey: getGetPostsByUserQueryKey(post.authorId.toString()) }, (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        const data = old as Record<string, unknown>;
        if (Array.isArray(data.posts)) {
          return { ...data, posts: (data.posts as Post[]).filter(p => p.id !== post.id) };
        }
        return old;
      });
      setMenuOpen(false);
      setConfirmDelete(false);
      toast({ description: "Postingan dihapus." });
    } catch {
      toast({ description: "Gagal menghapus postingan.", variant: "destructive" });
    }
  };

  const handleStartEdit = () => {
    setMenuOpen(false);
    setEditContent(post.content || "");
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) return;
    setEditSaving(true);
    try {
      const res = await authFetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editContent.trim() }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      const patchData = (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        const data = old as Record<string, unknown>;
        if (Array.isArray(data.posts)) {
          return { ...data, posts: (data.posts as Post[]).map(p => p.id === post.id ? { ...p, content: updated.content } : p) };
        }
        if ((data as Post).id === post.id) return { ...data, content: updated.content };
        return old;
      };
      queryClient.setQueriesData({ queryKey: getGetFeedQueryKey() }, patchData);
      queryClient.setQueriesData({ queryKey: getGetPostsByUserQueryKey(post.authorId.toString()) }, patchData);
      queryClient.setQueryData(getGetPostQueryKey(post.id.toString()), patchData);
      setEditing(false);
      toast({ description: "Postingan diperbarui." });
    } catch {
      toast({ description: "Gagal menyimpan perubahan.", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDownload = () => {
    setMenuOpen(false);
    if (!post.imageUrl) return;
    const a = document.createElement("a");
    a.href = post.imageUrl;
    a.download = `bukuini-photo-${post.id}.jpg`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    createComment.mutate(
      { postId: post.id, data: { content: commentText.trim() } },
      {
        onSuccess: () => {
          setCommentText("");
          refetchComments();
          queryClient.setQueriesData({ queryKey: getGetFeedQueryKey() }, (old: unknown) => {
            if (!old || typeof old !== "object") return old;
            const data = old as Record<string, unknown>;
            if (Array.isArray(data.posts)) {
              return {
                ...data,
                posts: (data.posts as Post[]).map(p =>
                  p.id === post.id ? { ...p, commentCount: p.commentCount + 1 } : p
                ),
              };
            }
            return old;
          });
        },
        onError: () => toast({ description: "Gagal mengirim komentar.", variant: "destructive" }),
      }
    );
  };

  return (
    <Card className="w-full mb-4 shadow-sm border-gray-200 overflow-hidden">
      <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href={`/profile/${post.authorId}`} className="shrink-0">
            <UserAvatar url={post.author?.avatarUrl} name={post.author?.displayName} className="w-10 h-10 hover:opacity-80 transition-opacity" />
          </Link>
          <div className="flex flex-col">
            <Link href={`/profile/${post.authorId}`} className="font-semibold text-gray-900 hover:underline">
              {post.author?.displayName}
            </Link>
            <span className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true, locale: idLocale })}
            </span>
          </div>
        </div>

        <div className="relative" ref={menuRef}>
          <Button
            variant="ghost"
            size="icon"
            className="text-gray-500 rounded-full"
            onClick={() => setMenuOpen(v => !v)}
          >
            <MoreHorizontal className="h-5 w-5" />
          </Button>
          {menuOpen && (
            <div className="absolute right-0 top-10 z-50 bg-white rounded-xl shadow-lg border border-gray-100 py-1 min-w-[180px]">
              {confirmDelete ? (
                <div className="px-4 py-3 space-y-2">
                  <p className="text-sm font-medium text-gray-800">Hapus postingan ini?</p>
                  {isAdmin && !isOwn && (
                    <p className="text-xs text-orange-600 font-medium">⚠ Hapus sebagai admin</p>
                  )}
                  <div className="flex gap-2">
                    <button
                      className="flex-1 text-xs bg-red-500 hover:bg-red-600 text-white rounded-lg py-1.5 font-semibold transition-colors"
                      onClick={handleDelete}
                    >
                      Ya, Hapus
                    </button>
                    <button
                      className="flex-1 text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg py-1.5 font-semibold transition-colors"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {isOwn && (
                    <button
                      className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={handleStartEdit}
                    >
                      <Pencil className="w-4 h-4 text-gray-400" />
                      Edit postingan
                    </button>
                  )}
                  {post.imageUrl && (
                    <button
                      className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={handleDownload}
                    >
                      <Download className="w-4 h-4 text-gray-400" />
                      Unduh foto/video
                    </button>
                  )}
                  {(isOwn || isAdmin) && (
                    <button
                      className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="w-4 h-4" />
                      Hapus postingan
                    </button>
                  )}
                  {!isOwn && !isAdmin && !post.imageUrl && (
                    <div className="px-4 py-2.5 text-sm text-gray-400">Tidak ada aksi</div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-2">
        {editing ? (
          <div className="space-y-2">
            <Textarea
              className="min-h-[80px] bg-gray-50 border-gray-200 resize-none focus:bg-white text-sm"
              value={editContent}
              onChange={e => setEditContent(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="outline" onClick={() => setEditing(false)} disabled={editSaving}>
                Batal
              </Button>
              <Button
                size="sm"
                className="bg-orange-500 hover:bg-orange-600 text-white"
                onClick={handleSaveEdit}
                disabled={!editContent.trim() || editSaving}
              >
                {editSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-gray-800 whitespace-pre-wrap">{post.content}</p>
        )}
        {post.imageUrl && (
          <div className="mt-3 -mx-4 sm:mx-0 sm:rounded-lg overflow-hidden border border-gray-100">
            <img src={post.imageUrl} alt="Post attachment" className="w-full h-auto object-cover max-h-[500px]" loading="lazy" />
          </div>
        )}
      </CardContent>

      {(post.likeCount > 0 || post.commentCount > 0) && (
        <div className="px-4 py-1 text-sm text-gray-500 flex items-center gap-1 border-t border-gray-50">
          {post.likeCount > 0 && (
            <>
              <Heart className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
              <span>{post.likeCount} suka</span>
            </>
          )}
          {post.commentCount > 0 && (
            <button
              className="ml-auto hover:underline text-gray-500"
              onClick={() => setShowComments(v => !v)}
            >
              {post.commentCount} komentar
            </button>
          )}
        </div>
      )}

      <CardFooter className="p-2 border-t border-gray-100 flex items-center justify-between">
        <Button
          variant="ghost"
          className={`flex-1 flex items-center gap-2 rounded-md ${post.isLiked ? "text-orange-600 hover:text-orange-700 hover:bg-orange-50" : "text-gray-600 hover:text-gray-900"}`}
          onClick={handleLike}
          disabled={likePost.isPending}
        >
          <Heart className={`h-5 w-5 ${post.isLiked ? "fill-current" : ""}`} />
          <span>Suka</span>
        </Button>

        <Button
          variant="ghost"
          className={`flex-1 flex items-center gap-2 rounded-md ${showComments ? "text-orange-600 hover:bg-orange-50" : "text-gray-600 hover:text-gray-900"}`}
          onClick={() => setShowComments(prev => !prev)}
        >
          <MessageCircle className={`h-5 w-5 ${showComments ? "fill-orange-100" : ""}`} />
          <span>Komentar</span>
        </Button>

        <Button
          variant="ghost"
          className="flex-1 flex items-center gap-2 rounded-md text-gray-600 hover:text-gray-900"
          onClick={handleShare}
        >
          <Share2 className="h-5 w-5" />
          <span>Bagikan</span>
        </Button>
      </CardFooter>

      {showComments && (
        <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-3 space-y-3">
          {commentsLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin text-orange-400" />
            </div>
          ) : comments.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-2">Belum ada komentar. Jadilah yang pertama!</p>
          ) : (
            <div className="space-y-3">
              {comments.map(comment => (
                <div key={comment.id} className="flex gap-3 items-start">
                  <UserAvatar
                    url={comment.author?.avatarUrl}
                    name={comment.author?.displayName}
                    className="w-8 h-8 shrink-0"
                  />
                  <div className="bg-white rounded-2xl rounded-tl-sm px-3 py-2 shadow-sm border border-gray-100 flex-1 min-w-0">
                    <Link href={`/profile/${comment.author?.id}`} className="font-semibold text-sm text-gray-900 hover:underline">
                      {comment.author?.displayName}
                    </Link>
                    <p className="text-sm text-gray-700 mt-0.5 whitespace-pre-wrap">{comment.content}</p>
                    <span className="text-[11px] text-gray-400 mt-1 block">
                      {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true, locale: idLocale })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmitComment} className="flex gap-2 items-center pt-1">
            <Input
              className="flex-1 rounded-full bg-white border-gray-200 text-sm h-9 px-4 focus-visible:ring-orange-400"
              placeholder="Tulis komentar..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              disabled={createComment.isPending}
            />
            <Button
              type="submit"
              size="icon"
              className="rounded-full bg-orange-500 hover:bg-orange-600 text-white shrink-0 h-9 w-9"
              disabled={!commentText.trim() || createComment.isPending}
            >
              {createComment.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </form>

          {!hideCommentLink && post.commentCount > 3 && (
            <Link href={`/post/${post.id}`} className="text-xs text-orange-600 hover:underline font-medium block text-center">
              Lihat semua {post.commentCount} komentar →
            </Link>
          )}
        </div>
      )}
    </Card>
  );
}
