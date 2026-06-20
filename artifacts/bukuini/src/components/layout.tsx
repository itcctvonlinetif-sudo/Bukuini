import { useUser, useClerk } from "@clerk/react";
import { Link, useLocation } from "wouter";
import { Search, Home, Users, MessageCircle, Bell, LogOut, User, Settings, Shield } from "lucide-react";
import { UserAvatar } from "./user-avatar";
import { useListNotifications, useGetMe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { authFetch } from "@/lib/auth-fetch";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";

interface Conversation {
  id: number;
  unreadCount: number;
}

interface FriendRequest {
  id: number;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const [location, setLocation] = useLocation();
  const { data: notifications } = useListNotifications();
  const { data: me } = useGetMe();
  const [searchQuery, setSearchQuery] = useState("");
  const { lang, setLang, t } = useLanguage();

  const unreadNotifCount = notifications?.filter(n => !n.isRead).length || 0;

  const { data: conversations } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
    queryFn: async () => {
      const res = await authFetch("/api/conversations");
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 15000,
  });

  const { data: friendRequests } = useQuery<FriendRequest[]>({
    queryKey: ["/api/friends/requests"],
    queryFn: async () => {
      const res = await authFetch("/api/friends/requests");
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 30000,
  });

  const unreadMsgCount = conversations?.reduce((sum, c) => sum + (c.unreadCount || 0), 0) || 0;
  const pendingFriendCount = friendRequests?.length || 0;

  const isMsgPage = location === "/messages";
  const isFriendsPage = location === "/friends";

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(`/friends?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="sticky top-0 z-50 w-full bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6 flex-1">
            <Link href="/feed" className="flex items-center gap-2">
              <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold text-xl leading-none">
                B
              </div>
              <span className="text-xl font-bold text-orange-500 hidden sm:block">bukuini</span>
            </Link>

            <form onSubmit={handleSearch} className="flex-1 max-w-md hidden md:flex">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  type="search"
                  placeholder={t("searchPlaceholder")}
                  className="w-full pl-10 bg-gray-100 border-transparent focus:bg-white rounded-full"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </form>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            <NavItem href="/feed" icon={<Home />} label={t("home")} />
            <NavItem href="/friends" icon={<Users />} label={t("friends")} badge={isFriendsPage ? 0 : pendingFriendCount} />
            <NavItem href="/messages" icon={<MessageCircle />} label={t("messages")} badge={isMsgPage ? 0 : unreadMsgCount} />
            <NavItem href="/notifications" icon={<Bell />} label={t("notifications")} badge={unreadNotifCount} />

            <button
              onClick={() => setLang(lang === "id" ? "en" : "id")}
              className="hidden sm:flex items-center justify-center h-8 w-12 rounded-full border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-orange-600 transition-colors ml-1"
              title={lang === "id" ? "Switch to English" : "Ganti ke Indonesia"}
            >
              {lang === "id" ? "EN" : "ID"}
            </button>

            <div className="ml-2 pl-2 border-l border-gray-200">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full h-10 w-10 p-0">
                    <UserAvatar url={user?.imageUrl} name={user?.fullName || user?.firstName} className="h-9 w-9" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{me?.displayName || user?.fullName}</p>
                      <p className="text-xs leading-none text-muted-foreground">{me?.username}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {me && (
                    <DropdownMenuItem onClick={() => setLocation(`/profile/${me.id}`)} className="cursor-pointer">
                      <User className="mr-2 h-4 w-4" />
                      <span>{t("myProfile")}</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => setLocation("/profile/edit")} className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>{t("editProfile")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLocation("/settings")} className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Pengaturan Akun</span>
                  </DropdownMenuItem>
                  {(me as any)?.isAdmin && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setLocation("/admin")} className="cursor-pointer text-orange-600 focus:text-orange-600">
                        <Shield className="mr-2 h-4 w-4" />
                        <span>Admin Dashboard</span>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setLang(lang === "id" ? "en" : "id")}
                    className="cursor-pointer sm:hidden"
                  >
                    <span className="mr-2 font-bold text-sm">{lang === "id" ? "EN" : "ID"}</span>
                    <span>{lang === "id" ? "Switch to English" : "Ganti ke Indonesia"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="sm:hidden" />
                  <DropdownMenuItem onClick={() => signOut()} className="cursor-pointer text-red-600 focus:text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>{t("signOut")}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}

function NavItem({ href, icon, label, badge }: { href: string; icon: React.ReactNode; label: string; badge?: number }) {
  const [location] = useLocation();
  const isActive = location === href || location.startsWith(href + '/');

  return (
    <Link href={href} className={`relative flex items-center justify-center h-12 w-12 sm:w-16 rounded-lg transition-colors ${isActive ? 'text-orange-500' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'}`}>
      <span className="sr-only">{label}</span>
      <div className="relative">
        {icon}
        {badge !== undefined && badge > 0 && (
          <Badge className="absolute -top-2 -right-2 px-1.5 min-w-5 h-5 flex items-center justify-center bg-red-500 text-white rounded-full text-xs">
            {badge > 99 ? '99+' : badge}
          </Badge>
        )}
      </div>
      {isActive && (
        <div className="absolute bottom-0 left-2 right-2 h-1 bg-orange-500 rounded-t-full" />
      )}
    </Link>
  );
}
