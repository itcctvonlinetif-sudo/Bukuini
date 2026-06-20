import { useState, useRef } from "react";
import { authFetch } from "@/lib/auth-fetch";
import { useGetMe, useUpdateMe } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Camera, ImagePlus } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

const profileSchema = z.object({
  displayName: z.string().min(2),
  bio: z.string().optional(),
  location: z.string().optional(),
  website: z.string().url().optional().or(z.literal("")),
  avatarUrl: z.string().optional().or(z.literal("")),
  coverUrl: z.string().optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  instagram: z.string().optional().or(z.literal("")),
  tiktok: z.string().optional().or(z.literal("")),
  facebook: z.string().optional().or(z.literal("")),
  twitter: z.string().optional().or(z.literal("")),
  youtube: z.string().optional().or(z.literal("")),
});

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

function PhotoUploader({
  label,
  currentUrl,
  onUploaded,
  aspect,
}: {
  label: string;
  currentUrl?: string;
  onUploaded: (url: string) => void;
  aspect: "square" | "wide";
}) {
  const { t } = useLanguage();
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    setUploading(true);
    try {
      const uploadedUrl = await uploadFile(file);
      onUploaded(uploadedUrl);
    } catch {
      setPreview(null);
      alert(t("uploadError"));
    } finally {
      setUploading(false);
    }
  };

  const displayUrl = preview || currentUrl;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-700">{label}</p>
      <div
        className={`relative group cursor-pointer rounded-xl overflow-hidden border-2 border-dashed border-gray-200 hover:border-orange-400 transition-colors bg-gray-50 flex items-center justify-center ${aspect === "wide" ? "h-36" : "h-28 w-28"}`}
        onClick={() => inputRef.current?.click()}
      >
        {displayUrl ? (
          <>
            <img
              src={displayUrl}
              alt={label}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              {uploading ? (
                <Loader2 className="w-6 h-6 text-white animate-spin" />
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <Camera className="w-6 h-6 text-white" />
                  <span className="text-white text-xs font-medium">{t("changePhoto")}</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 text-gray-400 p-4">
            {uploading ? (
              <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
            ) : (
              <>
                <ImagePlus className="w-8 h-8" />
                <span className="text-xs text-center">{t("uploadPhoto")}</span>
              </>
            )}
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
}

export default function ProfileEdit() {
  const { t } = useLanguage();
  const { data: me, isLoading } = useGetMe();
  const updateMe = useUpdateMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    values: {
      displayName: me?.displayName || "",
      bio: me?.bio || "",
      location: me?.location || "",
      website: me?.website || "",
      avatarUrl: me?.avatarUrl || "",
      coverUrl: me?.coverUrl || "",
      phone: (me as any)?.phone || "",
      address: (me as any)?.address || "",
      instagram: (me as any)?.instagram || "",
      tiktok: (me as any)?.tiktok || "",
      facebook: (me as any)?.facebook || "",
      twitter: (me as any)?.twitter || "",
      youtube: (me as any)?.youtube || "",
    },
  });

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>;
  }

  const onSubmit = (values: z.infer<typeof profileSchema>) => {
    updateMe.mutate(
      { data: values as Parameters<typeof updateMe.mutate>[0]["data"] },
      {
        onSuccess: (data) => {
          toast({ title: t("profileUpdated"), description: t("profileUpdatedDesc") });
          setLocation(`/profile/${data.id}`);
        },
        onError: () => {
          toast({ title: t("failed"), description: t("failedDesc"), variant: "destructive" });
        }
      }
    );
  };

  return (
    <div className="max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-gray-900">{t("editProfileTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

              <PhotoUploader
                label={t("coverPhoto")}
                currentUrl={form.watch("coverUrl")}
                onUploaded={(url) => form.setValue("coverUrl", url)}
                aspect="wide"
              />

              <PhotoUploader
                label={t("profilePhoto")}
                currentUrl={form.watch("avatarUrl")}
                onUploaded={(url) => form.setValue("avatarUrl", url)}
                aspect="square"
              />

              <FormField
                control={form.control}
                name="displayName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("displayName")}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder={t("displayNamePlaceholder")} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("bio")}</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder={t("bioPlaceholder")} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("location")}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder={t("locationPlaceholder")} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="website"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("website")}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder={t("websitePlaceholder")} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="border-t border-gray-100 pt-5">
                <h3 className="font-semibold text-gray-900 mb-4">Kontak & Informasi Pribadi</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nomor Telepon</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="08xxxxxxxxxx" type="tel" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Alamat</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Kota, Provinsi" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="border-t border-gray-100 pt-5">
                <h3 className="font-semibold text-gray-900 mb-4">Media Sosial</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  {[
                    { name: "instagram" as const, label: "Instagram", placeholder: "@username" },
                    { name: "tiktok" as const, label: "TikTok", placeholder: "@username" },
                    { name: "facebook" as const, label: "Facebook", placeholder: "nama.pengguna" },
                    { name: "twitter" as const, label: "X (Twitter)", placeholder: "@username" },
                    { name: "youtube" as const, label: "YouTube", placeholder: "@channel atau URL" },
                  ].map(item => (
                    <FormField
                      key={item.name}
                      control={form.control}
                      name={item.name}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{item.label}</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder={item.placeholder} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button type="button" variant="outline" onClick={() => history.back()}>{t("cancel")}</Button>
                <Button type="submit" className="bg-orange-500 hover:bg-orange-600" disabled={updateMe.isPending}>
                  {updateMe.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {t("saveChanges")}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
