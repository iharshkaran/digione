import { cn } from "@/lib/utils";
import { LayoutDashboard, UserRound, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";

export type PartnerTab = "dashboard" | "profile" | "product";

interface PartnerNavProps {
  activeTab: PartnerTab;
  onTabChange: (tab: PartnerTab) => void;
}

const TABS: {
  key: PartnerTab;
  label: string;
  icon: React.ElementType;
}[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "profile",
    label: "Profile",
    icon: UserRound,
  },
  {
    key: "product",
    label: "Product",
    icon: Package,
  },
];

export default function PartnerNav({
  activeTab,
  onTabChange,
}: PartnerNavProps) {
  const navigate = useNavigate();
  const routeForTab = (tab: PartnerTab) => tab === "dashboard" ? "/seller" : tab === "product" ? "/seller/products" : "/seller/profile";

  return (
    <header className="border-b bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-16 items-center justify-end py-2">

          {/* Navigation */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {TABS.map((tab) => {
              const Icon = tab.icon;

              return (
                <Button
                  key={tab.key}
                  variant={activeTab === tab.key ? "default" : "ghost"}
                  size="sm"
                  onClick={() => { onTabChange(tab.key); navigate(routeForTab(tab.key)); }}
                  className={cn(
                    "gap-2",
                    activeTab === tab.key && "shadow-sm"
                  )}
                >
                  <Icon className="h-4 w-4" />

                  {tab.label}
                </Button>
              );
            })}
          </div>

        </div>
      </div>
    </header>
  );
}
