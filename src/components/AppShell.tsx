import React, { useState } from 'react';
import {
  BarChart3,
  Camera,
  ChefHat,
  Clock,
  Home,
  Menu,
  MessageSquare,
  Package,
  Recycle,
  Settings,
  Shield,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import { AppRoute } from '../types/sprout';
import { SproutLogo } from './SproutLogo';
import { DashboardView } from './DashboardView';
import { InventoryView } from './InventoryView';
import { ExpiryTrackerView } from './ExpiryTrackerView';
import { RecipeStudioView } from './RecipeStudioView';
import { AssistantView } from './AssistantView';
import { ScannerView } from './ScannerView';
import { WasteCentreView } from './WasteCentreView';
import { ShoppingListView } from './ShoppingListView';
import { FamilyView } from './FamilyView';
import { SustainabilityView } from './SustainabilityView';
import { ProfileSettingsView } from './ProfileSettingsView';
import { AdminView } from './AdminView';
import { FloatingAssistant } from './FloatingAssistant';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'inventory', label: 'Food Inventory', icon: Package },
  { id: 'expiry', label: 'Expiry Tracker', icon: Clock },
  { id: 'recipes', label: 'AI Recipe Studio', icon: ChefHat },
  { id: 'assistant', label: 'Sprout Assistant', icon: MessageSquare },
  { id: 'scanner', label: 'Smart Scanner', icon: Camera },
  { id: 'shopping', label: 'Shopping List', icon: ShoppingCart },
  { id: 'waste', label: 'Waste Centre', icon: Recycle },
  { id: 'family', label: 'Family & Sharing', icon: Users },
  { id: 'sustainability', label: 'Sustainability', icon: BarChart3 },
  { id: 'profile', label: 'Profile & Settings', icon: Settings },
  { id: 'admin', label: 'Admin Console', icon: Shield, adminOnly: true },
];

export const AppShell: React.FC = () => {
  const {
    route,
    setRoute,
    household,
    userProfile,
    isDemo,
    isAdmin,
    toast,
    clearToast,
    signInWithGoogle,
    exitDemoMode,
  } = useSprout();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((n) => !n.adminOnly || isAdmin);
  const currentTitle = visibleNav.find((n) => n.id === route)?.label || 'Dashboard';

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardView />;
      case 'inventory':
        return <InventoryView />;
      case 'expiry':
        return <ExpiryTrackerView />;
      case 'recipes':
        return <RecipeStudioView />;
      case 'assistant':
        return <AssistantView />;
      case 'scanner':
        return <ScannerView />;
      case 'waste':
        return <WasteCentreView />;
      case 'shopping':
        return <ShoppingListView />;
      case 'family':
        return <FamilyView />;
      case 'sustainability':
        return <SustainabilityView />;
      case 'profile':
        return <ProfileSettingsView />;
      case 'admin':
        return <AdminView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAF7] text-[#16221B] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E2E8E2] sticky top-0 h-screen">
        <div className="px-5 h-16 border-b border-[#EDF2ED] flex items-center gap-2.5">
          <SproutLogo size={32} />
          <div className="min-w-0">
            <span className="block text-base font-bold tracking-tight text-[#16221B] leading-none">
              Sprout
            </span>
            <span className="block text-[11px] text-[#54665B] truncate mt-0.5">
              Smart Food Saver
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1E4D35] text-white'
                    : 'text-[#43564B] hover:bg-[#F3F6F3] hover:text-[#16221B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EDF2ED] text-xs">
          <p className="font-semibold text-[#16221B] truncate">{userProfile?.displayName || 'Family Member'}</p>
          <p className="text-[11px] text-[#54665B] truncate mt-0.5">{household?.name || 'Household'}</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header (compact, well under 15% viewport height) */}
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-[#E2E8E2] h-14 px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <SproutLogo size={28} />
            <span className="text-sm font-bold text-[#16221B] truncate">{currentTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-lg border border-[#DCE4DC] text-[#16221B] cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        </header>

        {/* Demo Banner */}
        {isDemo && (
          <div className="bg-[#1E4D35] text-white px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>
              <strong>Demo Mode:</strong> Viewing sample Indian household data (not saved to Cloud Firestore).
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-3 py-1 rounded-md bg-white text-[#1E4D35] font-semibold hover:bg-[#E9F0EA] cursor-pointer whitespace-nowrap"
              >
                Sign In to Save Data
              </button>
              <button
                type="button"
                onClick={exitDemoMode}
                className="px-2.5 py-1 rounded-md border border-white/30 text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                Exit Demo
              </button>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div className="fixed top-4 right-4 z-50 max-w-sm bg-white border border-[#DCE4DC] shadow-md rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <span
              className={
                toast.type === 'error'
                  ? 'text-red-700 font-medium'
                  : toast.type === 'success'
                  ? 'text-[#1E4D35] font-medium'
                  : 'text-[#16221B]'
              }
            >
              {toast.message}
            </span>
            <button type="button" onClick={clearToast} className="text-[#54665B] hover:text-[#16221B] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Page Viewport */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20">
          {renderPage()}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#E2E8E2]">
            <div className="px-5 h-14 border-b border-[#EDF2ED] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SproutLogo size={28} />
                <span className="font-bold text-sm text-[#16221B]">Sprout</span>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-[#54665B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRoute(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      active ? 'bg-[#1E4D35] text-white' : 'text-[#43564B] hover:bg-[#F3F6F3]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      <FloatingAssistant />
    </div>
  );
};
