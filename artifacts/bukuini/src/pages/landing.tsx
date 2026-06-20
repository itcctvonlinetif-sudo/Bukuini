import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Users, MessageCircle, Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";

interface LandingSettings {
  siteTitle?: string;
  landing_logo_text?: string;
  landing_logo_url?: string;
  landing_primary_color?: string;
  landing_bg_color?: string;
  landing_bg_image?: string;
  landing_hero_title?: string;
  landing_hero_highlight?: string;
  landing_hero_title_color?: string;
  landing_hero_desc?: string;
  landing_hero_desc_color?: string;
  landing_btn_text?: string;
  landing_btn_bg?: string;
  landing_btn_color?: string;
  landing_why_title?: string;
  landing_feat1_title?: string;
  landing_feat1_desc?: string;
  landing_feat2_title?: string;
  landing_feat2_desc?: string;
  landing_feat3_title?: string;
  landing_feat3_desc?: string;
  landing_footer_text?: string;
}

export default function Landing() {
  const { lang, setLang, t } = useLanguage();

  const { data: ls = {} as LandingSettings } = useQuery<LandingSettings>({
    queryKey: ["/api/landing-settings"],
    queryFn: async () => {
      const res = await fetch("/api/landing-settings");
      if (!res.ok) return {} as LandingSettings;
      return res.json();
    },
    staleTime: 60_000,
  });

  const primaryColor = ls.landing_primary_color || "#f97316";
  const logoText = ls.landing_logo_text || "bukuini";
  const heroTitle = ls.landing_hero_title || (lang === "id" ? "Tempat kumpul" : "The place where");
  const heroHighlight = ls.landing_hero_highlight || (lang === "id" ? "orang Indonesia." : "Indonesians gather.");
  const heroTitleColor = ls.landing_hero_title_color || "#111827";
  const heroDesc = ls.landing_hero_desc || t("appDesc");
  const heroDescColor = ls.landing_hero_desc_color || "#4b5563";
  const btnText = ls.landing_btn_text || t("startFree");
  const btnBg = ls.landing_btn_bg || primaryColor;
  const btnColor = ls.landing_btn_color || "#ffffff";
  const whyTitle = ls.landing_why_title || t("whyJoin");
  const feat1Title = ls.landing_feat1_title || t("featureWarm");
  const feat1Desc = ls.landing_feat1_desc || t("featureWarmDesc");
  const feat2Title = ls.landing_feat2_title || t("featureIndo");
  const feat2Desc = ls.landing_feat2_desc || t("featureIndoDesc");
  const feat3Title = ls.landing_feat3_title || t("featureChat");
  const feat3Desc = ls.landing_feat3_desc || t("featureChatDesc");
  const footerText = ls.landing_footer_text || t("footerMade");

  const bgStyle: React.CSSProperties = {};
  if (ls.landing_bg_image) {
    bgStyle.backgroundImage = `url(${ls.landing_bg_image})`;
    bgStyle.backgroundSize = "cover";
    bgStyle.backgroundPosition = "center";
  } else if (ls.landing_bg_color) {
    bgStyle.backgroundColor = ls.landing_bg_color;
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: ls.landing_bg_color || "#ffffff" }}>
      <header className="px-6 h-20 flex items-center justify-between border-b border-gray-100 bg-white/90 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-2">
          {ls.landing_logo_url ? (
            <img src={ls.landing_logo_url} alt={logoText} className="w-10 h-10 object-contain" />
          ) : (
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xl leading-none"
              style={{ backgroundColor: primaryColor }}
            >
              {logoText.charAt(0).toUpperCase()}
            </div>
          )}
          <span className="text-2xl font-bold tracking-tight" style={{ color: primaryColor }}>{logoText}</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLang(lang === "id" ? "en" : "id")}
            className="flex items-center justify-center h-8 w-12 rounded-full border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
            style={{ hover: { color: primaryColor } } as React.CSSProperties}
          >
            {lang === "id" ? "EN" : "ID"}
          </button>
          <Link href="/sign-in">
            <Button variant="ghost" className="text-gray-600 font-medium hover:bg-gray-50">{t("signIn")}</Button>
          </Link>
          <Link href="/sign-up">
            <Button className="text-white font-medium shadow-sm" style={{ backgroundColor: primaryColor }}>
              {t("signUp")}
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div
          className="relative"
          style={bgStyle}
        >
          {ls.landing_bg_image && (
            <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px]" />
          )}
          <div className="relative max-w-6xl mx-auto px-6 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <h1 className="text-5xl md:text-6xl font-extrabold leading-tight tracking-tight" style={{ color: heroTitleColor }}>
                {heroTitle}
                <br />
                <span style={{ color: primaryColor }}>{heroHighlight}</span>
              </h1>
              <p className="text-xl leading-relaxed max-w-lg" style={{ color: heroDescColor }}>
                {heroDesc}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <Link href="/sign-up">
                  <button
                    className="w-full sm:w-auto text-lg h-14 px-8 rounded-lg font-semibold shadow-md transition-opacity hover:opacity-90"
                    style={{ backgroundColor: btnBg, color: btnColor }}
                  >
                    {btnText}
                  </button>
                </Link>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 rounded-[3rem] blur-3xl opacity-30 transform rotate-3" style={{ backgroundColor: primaryColor + "66" }}></div>
              <div className="relative bg-white border border-gray-100 shadow-2xl rounded-2xl overflow-hidden">
                <div className="bg-gray-50 border-b border-gray-100 p-4 flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-400"></div>
                    <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                    <div className="w-3 h-3 rounded-full bg-green-400"></div>
                  </div>
                </div>
                <div className="p-6 space-y-6">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold shrink-0" style={{ backgroundColor: primaryColor + "22", color: primaryColor }}>
                      AD
                    </div>
                    <div className="space-y-2 w-full">
                      <div className="flex items-center gap-2">
                        <div className="h-4 bg-gray-200 rounded w-24"></div>
                        <div className="h-3 bg-gray-100 rounded w-16"></div>
                      </div>
                      <div className="h-3 bg-gray-200 rounded w-full"></div>
                      <div className="h-3 bg-gray-200 rounded w-5/6"></div>
                      <div className="h-32 bg-gray-100 rounded-lg w-full mt-2"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 py-20 mt-12">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-gray-900">{whyTitle}</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              <FeatureCard primaryColor={primaryColor} icon={<Users className="w-8 h-8" style={{ color: primaryColor }} />} title={feat1Title} desc={feat1Desc} />
              <FeatureCard primaryColor={primaryColor} icon={<Globe className="w-8 h-8" style={{ color: primaryColor }} />} title={feat2Title} desc={feat2Desc} />
              <FeatureCard primaryColor={primaryColor} icon={<MessageCircle className="w-8 h-8" style={{ color: primaryColor }} />} title={feat3Title} desc={feat3Desc} />
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-gray-100 py-8 text-center text-gray-500">
        <p>&copy; {new Date().getFullYear()} {logoText}. {footerText}</p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, desc, primaryColor }: { icon: React.ReactNode; title: string; desc: string; primaryColor: string }) {
  return (
    <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 text-center flex flex-col items-center">
      <div className="w-16 h-16 rounded-full flex items-center justify-center mb-6" style={{ backgroundColor: primaryColor + "1a" }}>
        {icon}
      </div>
      <h3 className="text-xl font-semibold text-gray-900 mb-3">{title}</h3>
      <p className="text-gray-600 leading-relaxed">{desc}</p>
    </div>
  );
}
