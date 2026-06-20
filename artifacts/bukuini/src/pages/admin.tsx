import { useState, useRef, useEffect } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { authFetch } from "@/lib/auth-fetch";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/user-avatar";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Trash2, Shield, ShieldOff, Settings, Users, Save, FolderOpen, Plus, X, ChevronDown, ChevronUp, Pencil, Check, ImagePlus } from "lucide-react";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

interface AdminUser {
  id: number;
  clerkId: string;
  displayName: string;
  username: string;
  bio?: string;
  avatarUrl?: string;
  location?: string;
  phone?: string;
  address?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  twitter?: string;
  youtube?: string;
  isAdmin: boolean;
  isOnboarded: boolean;
  createdAt: string;
}

interface SiteSettings {
  siteTitle?: string;
  siteLogoUrl?: string;
  [key: string]: string | undefined;
}

interface GroupMember {
  id: number;
  userId: number;
  title: string | null;
  user: { id: number; displayName: string; username: string; avatarUrl?: string | null } | null;
}

interface Group {
  id: number;
  name: string;
  avatarUrl?: string | null;
  createdAt: string;
  members: GroupMember[];
}

async function apiFetch(path: string, opts?: RequestInit) {
  const res = await authFetch(path, opts);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (res.status === 204) return null;
  return res.json();
}

export default function AdminDashboard() {
  const { data: me, isLoading: meLoading } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"users" | "groups" | "settings">("users");
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [uploadingLandingImg, setUploadingLandingImg] = useState<string | null>(null);
  const logoUploadRef = useRef<HTMLInputElement>(null);
  const bgImgUploadRef = useRef<HTMLInputElement>(null);

  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupAvatarUrl, setNewGroupAvatarUrl] = useState<string | null>(null);
  const [uploadingGroupAvatar, setUploadingGroupAvatar] = useState(false);
  const [expandedGroupId, setExpandedGroupId] = useState<number | null>(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [addingToGroupId, setAddingToGroupId] = useState<number | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [memberTitle, setMemberTitle] = useState("");
  const [editingMember, setEditingMember] = useState<{ id: number; title: string } | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<number | null>(null);
  const groupAvatarRef = useRef<HTMLInputElement>(null);
  const groupAvatarRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const { data: users, isLoading: usersLoading } = useQuery<AdminUser[]>({
    queryKey: ["/api/admin/users"],
    queryFn: () => apiFetch("/api/admin/users"),
    enabled: !!me?.isAdmin,
  });

  const { data: groups, isLoading: groupsLoading } = useQuery<Group[]>({
    queryKey: ["/api/admin/groups"],
    queryFn: () => apiFetch("/api/admin/groups"),
    enabled: !!me?.isAdmin,
  });

  const { data: settings, isLoading: settingsLoading } = useQuery<SiteSettings>({
    queryKey: ["/api/admin/settings"],
    queryFn: () => apiFetch("/api/admin/settings"),
    enabled: !!me?.isAdmin,
  });

  useEffect(() => {
    if (settings && !settingsLoaded) {
      setSettingsForm(Object.fromEntries(Object.entries(settings).filter(([, v]) => v !== undefined)) as Record<string, string>);
      setSettingsLoaded(true);
    }
  }, [settings, settingsLoaded]);

  const deleteUser = useMutation({
    mutationFn: (userId: number) => apiFetch(`/api/admin/users/${userId}`, { method: "DELETE" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] }); toast({ title: "Pengguna dihapus." }); },
    onError: () => toast({ title: "Gagal menghapus pengguna.", variant: "destructive" }),
  });

  const toggleAdmin = useMutation({
    mutationFn: ({ userId, isAdmin }: { userId: number; isAdmin: boolean }) =>
      apiFetch(`/api/admin/users/${userId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isAdmin }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] }); toast({ title: "Status admin diperbarui." }); },
    onError: () => toast({ title: "Gagal memperbarui admin.", variant: "destructive" }),
  });

  const saveSettings = useMutation({
    mutationFn: (data: Record<string, string>) =>
      apiFetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/landing-settings"] });
      if (saved) setSettingsForm(saved);
      toast({ title: "Pengaturan disimpan." });
    },
    onError: () => toast({ title: "Gagal menyimpan pengaturan.", variant: "destructive" }),
  });

  const uploadLandingImage = async (file: File, key: string) => {
    setUploadingLandingImg(key);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await authFetch("/api/upload", { method: "POST", body: form });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setSettingsForm(prev => ({ ...prev, [key]: data.url as string }));
    } catch {
      toast({ title: "Gagal upload gambar.", variant: "destructive" });
    } finally {
      setUploadingLandingImg(null);
    }
  };

  const sf = (key: string) => settingsForm[key] ?? "";
  const updateSf = (key: string, val: string) => setSettingsForm(prev => ({ ...prev, [key]: val }));

  const createGroup = useMutation({
    mutationFn: ({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) =>
      apiFetch("/api/admin/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, avatarUrl }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/groups"] }); setNewGroupName(""); setNewGroupAvatarUrl(null); toast({ title: "Grup dibuat." }); },
    onError: () => toast({ title: "Gagal membuat grup.", variant: "destructive" }),
  });

  const updateGroupAvatar = useMutation({
    mutationFn: ({ groupId, avatarUrl }: { groupId: number; avatarUrl: string | null }) =>
      apiFetch(`/api/admin/groups/${groupId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ avatarUrl }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/groups"] }); toast({ title: "Foto grup diperbarui." }); },
    onError: () => toast({ title: "Gagal memperbarui foto grup.", variant: "destructive" }),
  });

  const uploadGroupAvatarFile = async (file: File): Promise<string> => {
    const form = new FormData();
    form.append("file", file);
    const res = await authFetch("/api/upload", { method: "POST", body: form });
    if (!res.ok) throw new Error("Upload failed");
    const data = await res.json();
    return data.url as string;
  };

  const deleteGroup = useMutation({
    mutationFn: (groupId: number) => apiFetch(`/api/admin/groups/${groupId}`, { method: "DELETE" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/groups"] }); setExpandedGroupId(null); toast({ title: "Grup dihapus." }); },
    onError: () => toast({ title: "Gagal menghapus grup.", variant: "destructive" }),
  });

  const addMember = useMutation({
    mutationFn: ({ groupId, userId, title }: { groupId: number; userId: number; title: string }) =>
      apiFetch(`/api/admin/groups/${groupId}/members`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, title }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/groups"] });
      setSelectedUserId(null); setMemberTitle(""); setMemberSearch(""); setAddingToGroupId(null);
      toast({ title: "Anggota ditambahkan." });
    },
    onError: (e: any) => toast({ title: e.message?.includes("409") ? "Pengguna sudah ada di grup." : "Gagal menambahkan anggota.", variant: "destructive" }),
  });

  const removeMember = useMutation({
    mutationFn: ({ groupId, memberId }: { groupId: number; memberId: number }) =>
      apiFetch(`/api/admin/groups/${groupId}/members/${memberId}`, { method: "DELETE" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/groups"] }); toast({ title: "Anggota dihapus." }); },
    onError: () => toast({ title: "Gagal menghapus anggota.", variant: "destructive" }),
  });

  const updateMemberTitle = useMutation({
    mutationFn: ({ groupId, memberId, title }: { groupId: number; memberId: number; title: string }) =>
      apiFetch(`/api/admin/groups/${groupId}/members/${memberId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/admin/groups"] }); setEditingMember(null); toast({ title: "Jabatan diperbarui." }); },
    onError: () => toast({ title: "Gagal memperbarui jabatan.", variant: "destructive" }),
  });

  if (meLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>;
  }

  if (!me?.isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Shield className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Akses Ditolak</h2>
        <p className="text-gray-500">Anda tidak memiliki izin untuk mengakses halaman ini.</p>
      </div>
    );
  }

  const filteredUsers = users?.filter(u =>
    u.displayName.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.phone?.includes(search) ||
    u.address?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredSearchUsers = users?.filter(u =>
    (u.displayName.toLowerCase().includes(memberSearch.toLowerCase()) ||
    u.username.toLowerCase().includes(memberSearch.toLowerCase())) &&
    memberSearch.trim().length > 0
  ).slice(0, 8);

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center">
          <Shield className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-500">Kelola platform bukuini</p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {[
          { key: "users", label: "Pengguna", icon: Users },
          { key: "groups", label: "Grup", icon: FolderOpen },
          { key: "settings", label: "Pengaturan Situs", icon: Settings },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as "users" | "groups" | "settings")}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === key ? "border-orange-500 text-orange-600" : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <Input
              placeholder="Cari pengguna, nomor telepon, atau alamat..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="max-w-sm"
            />
            <div className="text-sm text-gray-500">{filteredUsers?.length ?? 0} pengguna terdaftar</div>
          </div>

          {usersLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>
          ) : (
            <div className="grid gap-3">
              {filteredUsers?.map(user => (
                <Card key={user.id} className="border-gray-200">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <UserAvatar url={user.avatarUrl} name={user.displayName} className="w-12 h-12 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900">{user.displayName}</span>
                          <span className="text-gray-500 text-sm">@{user.username}</span>
                          {user.isAdmin && <span className="bg-orange-100 text-orange-700 text-xs font-semibold px-2 py-0.5 rounded-full">Admin</span>}
                          {!user.isOnboarded && <span className="bg-yellow-100 text-yellow-700 text-xs font-semibold px-2 py-0.5 rounded-full">Belum onboarding</span>}
                        </div>
                        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 mt-2 text-sm text-gray-600">
                          {user.phone && <div><span className="text-gray-400">📞</span> {user.phone}</div>}
                          {user.address && <div><span className="text-gray-400">📍</span> {user.address}</div>}
                          {user.instagram && <div><span className="text-gray-400">Instagram:</span> {user.instagram}</div>}
                          {user.tiktok && <div><span className="text-gray-400">TikTok:</span> {user.tiktok}</div>}
                          {user.facebook && <div><span className="text-gray-400">Facebook:</span> {user.facebook}</div>}
                          {user.twitter && <div><span className="text-gray-400">X:</span> {user.twitter}</div>}
                          {user.youtube && <div><span className="text-gray-400">YouTube:</span> {user.youtube}</div>}
                        </div>
                        {user.bio && <p className="mt-2 text-sm text-gray-500 line-clamp-2">{user.bio}</p>}
                        <div className="text-xs text-gray-400 mt-2">
                          Bergabung {format(new Date(user.createdAt), "d MMMM yyyy", { locale: idLocale })}
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        <Button
                          size="sm" variant="outline"
                          onClick={() => toggleAdmin.mutate({ userId: user.id, isAdmin: !user.isAdmin })}
                          disabled={toggleAdmin.isPending || user.id === me?.id}
                          className="text-xs"
                        >
                          {user.isAdmin ? <><ShieldOff className="w-3.5 h-3.5 mr-1" /> Hapus Admin</> : <><Shield className="w-3.5 h-3.5 mr-1" /> Jadikan Admin</>}
                        </Button>
                        <Button
                          size="sm" variant="outline"
                          onClick={() => { if (confirm(`Hapus akun ${user.displayName}?`)) deleteUser.mutate(user.id); }}
                          disabled={deleteUser.isPending || user.id === me?.id}
                          className="text-xs text-red-600 hover:text-red-700 hover:border-red-300"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" /> Hapus
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "groups" && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 flex-wrap">
            <input
              ref={groupAvatarRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploadingGroupAvatar(true);
                try {
                  const url = await uploadGroupAvatarFile(file);
                  setNewGroupAvatarUrl(url);
                } catch {
                  toast({ title: "Gagal upload foto.", variant: "destructive" });
                } finally {
                  setUploadingGroupAvatar(false);
                  if (groupAvatarRef.current) groupAvatarRef.current.value = "";
                }
              }}
            />
            <button
              type="button"
              onClick={() => groupAvatarRef.current?.click()}
              disabled={uploadingGroupAvatar}
              className="w-12 h-12 rounded-xl border-2 border-dashed border-gray-300 hover:border-orange-400 flex items-center justify-center shrink-0 overflow-hidden relative bg-gray-50"
              title="Upload foto grup"
            >
              {uploadingGroupAvatar ? (
                <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              ) : newGroupAvatarUrl ? (
                <>
                  <img src={newGroupAvatarUrl} alt="preview" className="w-full h-full object-cover absolute inset-0" />
                  <button
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                    onClick={e => { e.stopPropagation(); setNewGroupAvatarUrl(null); }}
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </>
              ) : (
                <ImagePlus className="w-5 h-5 text-gray-400" />
              )}
            </button>
            <Input
              placeholder="Nama grup baru (contoh: 2027, Kelas A, ...)"
              value={newGroupName}
              onChange={e => setNewGroupName(e.target.value)}
              className="max-w-sm"
              onKeyDown={e => { if (e.key === "Enter" && newGroupName.trim()) createGroup.mutate({ name: newGroupName.trim(), avatarUrl: newGroupAvatarUrl }); }}
            />
            <Button
              onClick={() => newGroupName.trim() && createGroup.mutate({ name: newGroupName.trim(), avatarUrl: newGroupAvatarUrl })}
              disabled={!newGroupName.trim() || createGroup.isPending}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              {createGroup.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1" /> Buat Grup</>}
            </Button>
          </div>

          {groupsLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>
          ) : !groups?.length ? (
            <div className="text-center py-12 text-gray-500">
              <FolderOpen className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="font-medium">Belum ada grup.</p>
              <p className="text-sm">Buat grup pertama di atas.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map(group => {
                const isExpanded = expandedGroupId === group.id;
                const isAddingHere = addingToGroupId === group.id;

                return (
                  <Card key={group.id} className="border-gray-200 overflow-hidden">
                    <div
                      className="flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                      onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                    >
                      <div className="relative group/avatar shrink-0">
                        {group.avatarUrl ? (
                          <img src={group.avatarUrl} alt={group.name} className="w-10 h-10 rounded-xl object-cover" />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center text-white font-black text-lg">
                            {group.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <input
                          ref={el => { groupAvatarRefs.current[group.id] = el; }}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const url = await uploadGroupAvatarFile(file);
                              updateGroupAvatar.mutate({ groupId: group.id, avatarUrl: url });
                            } catch {
                              toast({ title: "Gagal upload foto.", variant: "destructive" });
                            } finally {
                              if (groupAvatarRefs.current[group.id]) groupAvatarRefs.current[group.id]!.value = "";
                            }
                          }}
                        />
                        <button
                          className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity"
                          title="Ganti foto"
                          onClick={e => { e.stopPropagation(); groupAvatarRefs.current[group.id]?.click(); }}
                        >
                          <ImagePlus className="w-4 h-4 text-white" />
                        </button>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-gray-900">{group.name}</div>
                        <div className="text-sm text-gray-500">{group.members.length} anggota</div>
                      </div>
                      <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                        {confirmDeleteGroupId === group.id ? (
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-red-600 font-medium">Hapus?</span>
                            <Button size="sm" variant="destructive" className="h-7 px-2 text-xs"
                              onClick={() => { deleteGroup.mutate(group.id); setConfirmDeleteGroupId(null); }}
                              disabled={deleteGroup.isPending}
                            >Ya</Button>
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs"
                              onClick={() => setConfirmDeleteGroupId(null)}
                            >Batal</Button>
                          </div>
                        ) : (
                          <Button
                            size="sm" variant="outline"
                            className="text-xs text-red-600 hover:border-red-300 hover:text-red-700"
                            onClick={e => { e.stopPropagation(); setConfirmDeleteGroupId(group.id); }}
                            disabled={deleteGroup.isPending}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-gray-100 p-4 space-y-4 bg-gray-50">
                        {group.members.length > 0 && (
                          <div className="space-y-2">
                            {group.members.map(member => (
                              <div key={member.id} className="flex items-center gap-3 bg-white rounded-xl px-3 py-2 border border-gray-100">
                                <UserAvatar url={member.user?.avatarUrl} name={member.user?.displayName} className="w-9 h-9 shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <div className="font-semibold text-sm text-gray-900 truncate">{member.user?.displayName}</div>
                                  {editingMember?.id === member.id ? (
                                    <div className="flex items-center gap-1 mt-1">
                                      <Input
                                        value={editingMember.title}
                                        onChange={e => setEditingMember({ id: member.id, title: e.target.value })}
                                        className="h-6 text-xs px-2 py-0"
                                        placeholder="Jabatan/gelar"
                                        autoFocus
                                      />
                                      <Button size="icon" className="h-6 w-6 bg-orange-500 hover:bg-orange-600 text-white"
                                        onClick={() => updateMemberTitle.mutate({ groupId: group.id, memberId: member.id, title: editingMember.title })}
                                        disabled={updateMemberTitle.isPending}
                                      >
                                        <Check className="w-3 h-3" />
                                      </Button>
                                      <Button size="icon" variant="outline" className="h-6 w-6"
                                        onClick={() => setEditingMember(null)}
                                      >
                                        <X className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <button
                                      className="text-xs text-gray-500 hover:text-orange-500 flex items-center gap-1 mt-0.5"
                                      onClick={() => setEditingMember({ id: member.id, title: member.title || "" })}
                                    >
                                      <Pencil className="w-2.5 h-2.5" />
                                      {member.title || <span className="italic">Tambah jabatan</span>}
                                    </button>
                                  )}
                                </div>
                                <Button
                                  size="icon" variant="ghost" className="h-7 w-7 text-gray-400 hover:text-red-500 shrink-0"
                                  onClick={() => removeMember.mutate({ groupId: group.id, memberId: member.id })}
                                  disabled={removeMember.isPending}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}

                        {isAddingHere ? (
                          <div className="bg-white rounded-xl border border-orange-200 p-3 space-y-3">
                            <div className="text-sm font-semibold text-gray-700">Tambah Anggota ke "{group.name}"</div>
                            <div className="relative">
                              <Input
                                placeholder="Cari nama pengguna..."
                                value={memberSearch}
                                onChange={e => { setMemberSearch(e.target.value); setSelectedUserId(null); }}
                                autoFocus
                              />
                              {filteredSearchUsers && filteredSearchUsers.length > 0 && !selectedUserId && (
                                <div className="absolute top-full left-0 right-0 z-10 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                                  {filteredSearchUsers.map(u => (
                                    <button
                                      key={u.id}
                                      className="flex items-center gap-2 w-full px-3 py-2 hover:bg-orange-50 text-left"
                                      onClick={() => { setSelectedUserId(u.id); setMemberSearch(u.displayName); }}
                                    >
                                      <UserAvatar url={u.avatarUrl} name={u.displayName} className="w-7 h-7" />
                                      <div>
                                        <div className="text-sm font-medium">{u.displayName}</div>
                                        <div className="text-xs text-gray-500">@{u.username}</div>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                            <Input
                              placeholder="Jabatan/gelar (opsional, mis: Ketua, Anggota)"
                              value={memberTitle}
                              onChange={e => setMemberTitle(e.target.value)}
                            />
                            <div className="flex gap-2">
                              <Button
                                className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                                disabled={!selectedUserId || addMember.isPending}
                                onClick={() => selectedUserId && addMember.mutate({ groupId: group.id, userId: selectedUserId, title: memberTitle })}
                              >
                                {addMember.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Tambahkan"}
                              </Button>
                              <Button variant="outline" onClick={() => { setAddingToGroupId(null); setMemberSearch(""); setSelectedUserId(null); setMemberTitle(""); }}>
                                Batal
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            className="w-full border-dashed border-orange-300 text-orange-600 hover:bg-orange-50"
                            onClick={() => setAddingToGroupId(group.id)}
                          >
                            <Plus className="w-4 h-4 mr-2" /> Tambah Anggota
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "settings" && (
        <div className="max-w-2xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Editor Halaman Depan</h2>
              <p className="text-sm text-gray-500">Ubah semua konten halaman login/landing page</p>
            </div>
            <Button
              onClick={() => saveSettings.mutate(settingsForm)}
              disabled={saveSettings.isPending}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              {saveSettings.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Simpan Semua
            </Button>
          </div>

          {settingsLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>
          ) : (
            <>
              {/* Logo & Branding */}
              <Card className="border-gray-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold flex items-center gap-2">🎨 Logo & Branding</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Nama Situs (tab browser)</label>
                    <Input value={sf("siteTitle")} placeholder="bukuini" onChange={e => updateSf("siteTitle", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Teks Logo di Header</label>
                    <Input value={sf("landing_logo_text")} placeholder="bukuini" onChange={e => updateSf("landing_logo_text", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Logo (gambar)</label>
                    <div className="flex items-center gap-3">
                      {sf("landing_logo_url") && (
                        <img src={sf("landing_logo_url")} alt="logo" className="w-12 h-12 object-contain rounded-lg border border-gray-200 p-1 bg-white" />
                      )}
                      <div className="flex-1 space-y-2">
                        <Input value={sf("landing_logo_url")} placeholder="https://... atau upload di bawah" onChange={e => updateSf("landing_logo_url", e.target.value)} />
                        <input ref={logoUploadRef} type="file" accept="image/*" className="hidden"
                          onChange={e => { const f = e.target.files?.[0]; if (f) uploadLandingImage(f, "landing_logo_url"); }} />
                        <Button type="button" size="sm" variant="outline" disabled={uploadingLandingImg === "landing_logo_url"}
                          onClick={() => logoUploadRef.current?.click()}>
                          {uploadingLandingImg === "landing_logo_url" ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <ImagePlus className="w-3 h-3 mr-1" />}
                          Upload Logo
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400">Kosongkan untuk pakai huruf "B" orange default.</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Warna Utama (primary)</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={sf("landing_primary_color") || "#f97316"}
                        onChange={e => updateSf("landing_primary_color", e.target.value)}
                        className="w-10 h-10 rounded border border-gray-200 cursor-pointer" />
                      <Input value={sf("landing_primary_color")} placeholder="#f97316" onChange={e => updateSf("landing_primary_color", e.target.value)} className="max-w-xs" />
                    </div>
                    <p className="text-xs text-gray-400">Warna tombol, teks highlight, dan aksen utama.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Background */}
              <Card className="border-gray-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold">🖼️ Background Halaman</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Warna Background</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={sf("landing_bg_color") || "#ffffff"}
                        onChange={e => updateSf("landing_bg_color", e.target.value)}
                        className="w-10 h-10 rounded border border-gray-200 cursor-pointer" />
                      <Input value={sf("landing_bg_color")} placeholder="#ffffff" onChange={e => updateSf("landing_bg_color", e.target.value)} className="max-w-xs" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Gambar Background</label>
                    <div className="flex items-center gap-3">
                      {sf("landing_bg_image") && (
                        <img src={sf("landing_bg_image")} alt="bg" className="w-20 h-12 object-cover rounded-lg border border-gray-200" />
                      )}
                      <div className="flex-1 space-y-2">
                        <Input value={sf("landing_bg_image")} placeholder="https://... atau upload" onChange={e => updateSf("landing_bg_image", e.target.value)} />
                        <input ref={bgImgUploadRef} type="file" accept="image/*" className="hidden"
                          onChange={e => { const f = e.target.files?.[0]; if (f) uploadLandingImage(f, "landing_bg_image"); }} />
                        <div className="flex gap-2">
                          <Button type="button" size="sm" variant="outline" disabled={uploadingLandingImg === "landing_bg_image"}
                            onClick={() => bgImgUploadRef.current?.click()}>
                            {uploadingLandingImg === "landing_bg_image" ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <ImagePlus className="w-3 h-3 mr-1" />}
                            Upload Gambar
                          </Button>
                          {sf("landing_bg_image") && (
                            <Button type="button" size="sm" variant="ghost" className="text-red-500" onClick={() => updateSf("landing_bg_image", "")}>
                              <X className="w-3 h-3 mr-1" /> Hapus
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400">Gambar background hero section. Kosongkan untuk warna polos.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Hero Section */}
              <Card className="border-gray-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold">📝 Bagian Hero (Judul Utama)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Judul Baris 1</label>
                    <Input value={sf("landing_hero_title")} placeholder="Tempat kumpul" onChange={e => updateSf("landing_hero_title", e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Teks Highlight (warna primer)</label>
                    <Input value={sf("landing_hero_highlight")} placeholder="orang Indonesia." onChange={e => updateSf("landing_hero_highlight", e.target.value)} />
                    <p className="text-xs text-gray-400">Teks ini tampil dengan warna utama (orange).</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Warna Teks Judul</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={sf("landing_hero_title_color") || "#111827"}
                        onChange={e => updateSf("landing_hero_title_color", e.target.value)}
                        className="w-10 h-10 rounded border border-gray-200 cursor-pointer" />
                      <Input value={sf("landing_hero_title_color")} placeholder="#111827" onChange={e => updateSf("landing_hero_title_color", e.target.value)} className="max-w-xs" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Paragraf Deskripsi</label>
                    <textarea
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-400 bg-gray-50"
                      rows={3}
                      value={sf("landing_hero_desc")}
                      placeholder="Bukuini adalah ruang sosial yang hangat..."
                      onChange={e => updateSf("landing_hero_desc", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Warna Teks Deskripsi</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={sf("landing_hero_desc_color") || "#4b5563"}
                        onChange={e => updateSf("landing_hero_desc_color", e.target.value)}
                        className="w-10 h-10 rounded border border-gray-200 cursor-pointer" />
                      <Input value={sf("landing_hero_desc_color")} placeholder="#4b5563" onChange={e => updateSf("landing_hero_desc_color", e.target.value)} className="max-w-xs" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* CTA Button */}
              <Card className="border-gray-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold">🎯 Tombol Ajakan (CTA)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Teks Tombol</label>
                    <Input value={sf("landing_btn_text")} placeholder="Mulai Sekarang — Gratis" onChange={e => updateSf("landing_btn_text", e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700">Warna Background Tombol</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={sf("landing_btn_bg") || "#f97316"}
                          onChange={e => updateSf("landing_btn_bg", e.target.value)}
                          className="w-10 h-10 rounded border border-gray-200 cursor-pointer" />
                        <Input value={sf("landing_btn_bg")} placeholder="#f97316" onChange={e => updateSf("landing_btn_bg", e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700">Warna Teks Tombol</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={sf("landing_btn_color") || "#ffffff"}
                          onChange={e => updateSf("landing_btn_color", e.target.value)}
                          className="w-10 h-10 rounded border border-gray-200 cursor-pointer" />
                        <Input value={sf("landing_btn_color")} placeholder="#ffffff" onChange={e => updateSf("landing_btn_color", e.target.value)} />
                      </div>
                    </div>
                  </div>
                  <div className="pt-1">
                    <p className="text-xs text-gray-500 mb-2">Preview tombol:</p>
                    <button
                      style={{ backgroundColor: sf("landing_btn_bg") || "#f97316", color: sf("landing_btn_color") || "#ffffff" }}
                      className="px-6 py-2.5 rounded-lg text-sm font-semibold shadow"
                    >
                      {sf("landing_btn_text") || "Mulai Sekarang — Gratis"}
                    </button>
                  </div>
                </CardContent>
              </Card>

              {/* Features Section */}
              <Card className="border-gray-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold">💡 Bagian Fitur</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Judul Seksi</label>
                    <Input value={sf("landing_why_title")} placeholder="Mengapa bergabung dengan bukuini?" onChange={e => updateSf("landing_why_title", e.target.value)} />
                  </div>
                  {[1, 2, 3].map(n => (
                    <div key={n} className="border border-gray-100 rounded-xl p-4 space-y-3 bg-gray-50/50">
                      <div className="text-xs font-bold text-gray-500 uppercase tracking-wide">Fitur {n}</div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Judul</label>
                        <Input value={sf(`landing_feat${n}_title`)} placeholder={["Komunitas Hangat", "Khas Indonesia", "Obrolan Real-time"][n - 1]}
                          onChange={e => updateSf(`landing_feat${n}_title`, e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Deskripsi</label>
                        <textarea
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                          rows={2}
                          value={sf(`landing_feat${n}_desc`)}
                          placeholder={["Bertemu dengan teman lama dan baru...", "Platform yang mengerti budaya...", "Tetap terhubung dengan pesan instan..."][n - 1]}
                          onChange={e => updateSf(`landing_feat${n}_desc`, e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Footer */}
              <Card className="border-gray-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold">📜 Footer</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Teks Footer</label>
                    <Input value={sf("landing_footer_text")} placeholder="Dibuat dengan sepenuh hati" onChange={e => updateSf("landing_footer_text", e.target.value)} />
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end pb-8">
                <Button
                  onClick={() => saveSettings.mutate(settingsForm)}
                  disabled={saveSettings.isPending}
                  size="lg"
                  className="bg-orange-500 hover:bg-orange-600 text-white px-8"
                >
                  {saveSettings.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Simpan Semua Perubahan
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
