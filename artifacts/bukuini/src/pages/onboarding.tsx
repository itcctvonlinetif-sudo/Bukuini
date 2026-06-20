import { useUpdateMe, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, User, MapPin, Phone, Instagram, Youtube, ChevronDown } from "lucide-react";
import { useState } from "react";

const onboardingSchema = z.object({
  displayName: z.string().min(2, "Nama minimal 2 karakter"),
  address: z.string().min(5, "Alamat lengkap wajib diisi"),
  phone: z.string().min(8, "Nomor telepon wajib diisi"),
  instagram: z.string().optional().or(z.literal("")),
  tiktok: z.string().optional().or(z.literal("")),
  facebook: z.string().optional().or(z.literal("")),
  twitter: z.string().optional().or(z.literal("")),
  youtube: z.string().optional().or(z.literal("")),
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

export default function Onboarding() {
  const { data: me } = useGetMe();
  const updateMe = useUpdateMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showSocial, setShowSocial] = useState(false);

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      displayName: me?.displayName || "",
      address: "",
      phone: "",
      instagram: "",
      tiktok: "",
      facebook: "",
      twitter: "",
      youtube: "",
    },
  });

  const onSubmit = (values: OnboardingValues) => {
    updateMe.mutate(
      {
        data: {
          ...values,
          isOnboarded: true,
        } as Parameters<typeof updateMe.mutate>[0]["data"],
      },
      {
        onSuccess: (data) => {
          // Update cache langsung — sinkron, tanpa menunggu refetch,
          // agar OnboardingGuard langsung melihat isOnboarded=true sebelum navigasi.
          queryClient.setQueryData(getGetMeQueryKey(), data);
          toast({ title: "Selamat datang di bukuini! 🎉", description: "Profil Anda telah berhasil dibuat." });
          const userId = (data as any)?.id ?? (me as any)?.id;
          setLocation(userId ? `/profile/${userId}` : "/feed");
        },
        onError: () => {
          toast({ title: "Gagal", description: "Terjadi kesalahan. Coba lagi.", variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-orange-500 rounded-2xl mb-4 shadow-lg shadow-orange-200">
            <span className="text-white text-2xl font-black">b</span>
          </div>
          <h1 className="text-3xl font-black text-gray-900 mb-2">Selamat Datang!</h1>
          <p className="text-gray-500">Lengkapi profil Anda untuk mulai terhubung dengan komunitas bukuini</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <User className="w-5 h-5 text-orange-500" />
                Informasi Pribadi
              </h2>
              <p className="text-sm text-gray-500">Semua field bertanda * wajib diisi.</p>

              <FormField
                control={form.control}
                name="displayName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nama Lengkap <span className="text-red-500">*</span></FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Masukkan nama lengkap Anda" />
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
                    <FormLabel className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gray-500" />
                      Alamat Lengkap <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Jl. Contoh No. 1, Kota, Provinsi" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-gray-500" />
                      Nomor Telepon <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="08xxxxxxxxxx" type="tel" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <button
                type="button"
                className="flex items-center gap-2 text-sm text-orange-600 font-medium hover:text-orange-700 transition-colors"
                onClick={() => setShowSocial(v => !v)}
              >
                <Instagram className="w-4 h-4" />
                Media Sosial (opsional)
                <ChevronDown className={`w-4 h-4 transition-transform ${showSocial ? "rotate-180" : ""}`} />
              </button>

              {showSocial && (
                <div className="space-y-4 pt-1 border-t border-gray-100">
                  {[
                    { name: "instagram" as const, label: "Instagram", placeholder: "@namapengguna" },
                    { name: "tiktok" as const, label: "TikTok", placeholder: "@namapengguna" },
                    { name: "facebook" as const, label: "Facebook", placeholder: "nama.pengguna atau URL profil" },
                    { name: "twitter" as const, label: "X (Twitter)", placeholder: "@namapengguna" },
                    { name: "youtube" as const, label: "YouTube", placeholder: "URL channel atau @handle" },
                  ].map((item) => (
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
              )}

              <Button
                type="submit"
                className="w-full bg-orange-500 hover:bg-orange-600 text-white h-11 rounded-xl font-semibold mt-2"
                disabled={updateMe.isPending}
              >
                {updateMe.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Mulai Sekarang! 🎉
              </Button>
            </form>
          </Form>
        </div>
      </div>
    </div>
  );
}
