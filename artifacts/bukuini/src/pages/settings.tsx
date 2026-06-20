import { useState } from "react";
import { useUser } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, Loader2, CheckCircle2, Eye, EyeOff } from "lucide-react";


export default function Settings() {
  const { user } = useUser();
  const { toast } = useToast();

  const email = user?.primaryEmailAddress?.emailAddress ?? "";

  const [newEmail, setNewEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailStep, setEmailStep] = useState<"idle" | "code" | "done">("idle");
  const [emailLoading, setEmailLoading] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [passwordDone, setPasswordDone] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const handleAddEmail = async () => {
    if (!newEmail.trim() || !user) return;
    setEmailLoading(true);
    try {
      const result = await user.createEmailAddress({ email: newEmail.trim() });
      await result.prepareVerification({ strategy: "email_code" });
      setEmailStep("code");
      toast({ description: "Kode verifikasi dikirim ke email baru." });
    } catch (e: any) {
      toast({ description: e?.errors?.[0]?.message || "Gagal mengirim kode verifikasi.", variant: "destructive" });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!user) return;
    setEmailLoading(true);
    try {
      const emailAddr = user.emailAddresses.find(e => e.emailAddress === newEmail.trim());
      if (!emailAddr) throw new Error("Email tidak ditemukan.");
      await emailAddr.attemptVerification({ code: emailCode.trim() });
      await user.update({ primaryEmailAddressId: emailAddr.id });
      setEmailStep("done");
      toast({ title: "Email berhasil diubah!", description: `Email utama kini: ${newEmail.trim()}` });
    } catch (e: any) {
      toast({ description: e?.errors?.[0]?.message || "Kode salah. Coba lagi.", variant: "destructive" });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user) return;
    if (newPassword.length < 8) {
      toast({ description: "Password baru minimal 8 karakter.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ description: "Konfirmasi password tidak cocok.", variant: "destructive" });
      return;
    }
    setPasswordLoading(true);
    try {
      await user.updatePassword({ newPassword });
      setPasswordDone(true);
      setNewPassword("");
      setConfirmPassword("");
      toast({ title: "Password berhasil diubah!" });
    } catch (e: any) {
      const msg = e?.errors?.[0]?.message || e?.message || "Gagal mengubah password.";
      toast({ description: msg, variant: "destructive" });
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pengaturan Akun</h1>
        <p className="text-gray-500 text-sm mt-1">Kelola email dan password akun Anda</p>
      </div>

      <Card className="shadow-sm border-gray-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Mail className="w-4 h-4 text-orange-500" />
            Alamat Email
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-xs text-gray-500 mb-1">Email aktif saat ini</p>
            <p className="font-semibold text-gray-900">{email || "—"}</p>
          </div>

          {emailStep === "idle" && (
            <div className="space-y-2">
              <Input
                type="email"
                placeholder="Email baru"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                disabled={emailLoading}
              />
              <Button
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                onClick={handleAddEmail}
                disabled={!newEmail.trim() || emailLoading}
              >
                {emailLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Ganti Email
              </Button>
            </div>
          )}

          {emailStep === "code" && (
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Masukkan kode verifikasi yang dikirim ke <b>{newEmail}</b></p>
              <Input
                placeholder="Kode 6 digit"
                value={emailCode}
                onChange={e => setEmailCode(e.target.value)}
                maxLength={6}
                disabled={emailLoading}
              />
              <Button
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                onClick={handleVerifyEmail}
                disabled={!emailCode.trim() || emailLoading}
              >
                {emailLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Verifikasi & Simpan
              </Button>
              <button className="text-sm text-gray-500 hover:text-orange-600 w-full text-center" onClick={() => setEmailStep("idle")}>
                ← Kembali
              </button>
            </div>
          )}

          {emailStep === "done" && (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 rounded-lg p-3">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p className="text-sm font-medium">Email berhasil diperbarui!</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-sm border-gray-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="w-4 h-4 text-orange-500" />
            Ganti Password
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {passwordDone ? (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 rounded-lg p-3">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p className="text-sm font-medium">Password berhasil diubah!</p>
            </div>
          ) : (
            <>
              <div className="relative">
                <Input
                  type={showNew ? "text" : "password"}
                  placeholder="Password baru (min. 8 karakter)"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  disabled={passwordLoading}
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  onClick={() => setShowNew(v => !v)}
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <Input
                type="password"
                placeholder="Konfirmasi password baru"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                disabled={passwordLoading}
              />
              <Button
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                onClick={handleChangePassword}
                disabled={!newPassword || !confirmPassword || passwordLoading}
              >
                {passwordLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Simpan Password Baru
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
