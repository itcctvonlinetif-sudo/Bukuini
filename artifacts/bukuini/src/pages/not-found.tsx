import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6 text-center space-y-4">
          <div className="flex justify-center mb-2">
            <AlertCircle className="h-12 w-12 text-orange-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">404 — {t("pageNotFound")}</h1>
          <p className="text-sm text-gray-600">{t("pageNotFoundDesc")}</p>
          <Link href="/">
            <Button className="bg-orange-500 hover:bg-orange-600 text-white mt-2">{t("backHome")}</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
