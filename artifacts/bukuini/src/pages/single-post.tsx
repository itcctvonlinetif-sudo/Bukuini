import { useParams } from "wouter";
import { useGetPost, useGetComments, useCreateComment, getGetCommentsQueryKey, getGetPostQueryKey } from "@workspace/api-client-react";
import { PostCard } from "@/components/post-card";
import { UserAvatar } from "@/components/user-avatar";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { enUS } from "date-fns/locale";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, Loader2 } from "lucide-react";
import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/lib/i18n";
import { useGetMe } from "@workspace/api-client-react";

export default function SinglePost() {
  const { postId } = useParams<{ postId: string }>();
  const { lang, t } = useLanguage();
  const locale = lang === "id" ? idLocale : enUS;
  const id = parseInt(postId, 10);

  const { data: me } = useGetMe();

  const { data: post, isLoading: isPostLoading } = useGetPost(id.toString(), {
    query: { enabled: !isNaN(id), queryKey: getGetPostQueryKey(id.toString()) }
  });

  const { data: comments, isLoading: isCommentsLoading } = useGetComments(id, {
    query: { enabled: !isNaN(id), queryKey: getGetCommentsQueryKey(id) }
  });

  const createComment = useCreateComment();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const createFnRef = useRef(createComment.mutate);
  createFnRef.current = createComment.mutate;

  const handleComment = () => {
    if (!content.trim() || isNaN(id)) return;
    createFnRef.current(
      { postId: id, data: { content: content.trim() } },
      {
        onSuccess: () => {
          setContent("");
          queryClient.invalidateQueries({ queryKey: getGetCommentsQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(id.toString()) });
        }
      }
    );
  };

  if (isPostLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <h2 className="text-2xl font-bold text-gray-900">{t("pageNotFound")}</h2>
        <p className="text-gray-500 mt-2">{t("pageNotFoundDesc")}</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <PostCard post={post} hideCommentLink />

      <Card className="shadow-sm border-gray-200">
        <CardContent className="p-4 space-y-6">
          <h3 className="font-bold text-gray-900 text-lg">{t("comment")}</h3>

          <div className="flex gap-3">
            <UserAvatar url={me?.avatarUrl} name={me?.displayName || "You"} className="w-8 h-8 shrink-0" />
            <div className="flex-1 flex gap-2">
              <Textarea
                placeholder={t("writeComment")}
                className="min-h-[40px] h-[40px] resize-none bg-gray-50 focus:bg-white py-2"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleComment();
                  }
                }}
              />
              <Button
                size="icon"
                className="h-10 w-10 shrink-0 bg-orange-500 hover:bg-orange-600 text-white rounded-full"
                onClick={handleComment}
                disabled={!content.trim() || createComment.isPending}
              >
                {createComment.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-4 mt-6">
            {isCommentsLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : comments && comments.length > 0 ? (
              comments.map(comment => (
                <div key={comment.id} className="flex gap-3">
                  <UserAvatar url={comment.author?.avatarUrl} name={comment.author?.displayName} className="w-8 h-8 shrink-0" />
                  <div className="flex-1 space-y-1">
                    <div className="bg-gray-100 rounded-2xl px-4 py-2.5 inline-block max-w-full">
                      <span className="font-semibold text-sm text-gray-900 block">{comment.author?.displayName}</span>
                      <p className="text-gray-800 text-sm whitespace-pre-wrap">{comment.content}</p>
                    </div>
                    <div className="text-xs text-gray-500 pl-2">
                      {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true, locale })}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500 text-center py-4">
                {lang === "id" ? "Belum ada komentar. Jadilah yang pertama!" : "No comments yet. Be the first!"}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
