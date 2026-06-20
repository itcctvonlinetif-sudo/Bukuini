import { Avatar, AvatarImage, AvatarFallback as RadixAvatarFallback } from "@/components/ui/avatar";

export function getInitials(name?: string | null) {
  if (!name) return "?";
  return name.substring(0, 2).toUpperCase();
}

interface UserAvatarProps {
  url?: string | null;
  name?: string | null;
  className?: string;
}

export function UserAvatar({ url, name, className }: UserAvatarProps) {
  return (
    <Avatar className={className}>
      <AvatarImage src={url || undefined} alt={name || "User"} />
      <RadixAvatarFallback className="bg-orange-100 text-orange-700 font-medium">
        {getInitials(name)}
      </RadixAvatarFallback>
    </Avatar>
  );
}
