import React, { useEffect } from 'react';
import { BarChart2, Users, Settings, LogOut, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { Avatar } from './ui/avatar';

interface MoreBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  activeView: string;
  onViewChange: (view: string) => void;
}

export default function MoreBottomSheet({ isOpen, onClose, activeView, onViewChange }: MoreBottomSheetProps) {
  const { user, logout } = useAuth();
  const { privacy, clearAllHistory } = useSettings();

  // Prevent background scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const menuItems = [
    {
      id: 'insights',
      label: 'Analytics',
      icon: BarChart2,
      view: 'insights'
    },
    {
      id: 'team',
      label: 'Team',
      icon: Users,
      view: 'team'
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      view: 'settings'
    }
  ];

  const handleItemClick = (view: string) => {
    onViewChange(view);
    onClose();
  };

  const handleSignOutClick = async () => {
    onClose();
    if (privacy.autoDeleteHistory) {
      await clearAllHistory();
    }
    await logout();
  };

  const displayName = user?.name
    ? user.name.replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
    : 'User';

  return (
    <div className="fixed inset-0 z-[1100] md:hidden font-sans">
      {/* Backdrop overlay */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Right Slide-Out Drawer */}
      <div
        className="absolute inset-y-0 right-0 w-72 max-w-[85vw] bg-[#111625] border-l border-white/10 px-5 py-6 flex flex-col z-[1200] shadow-2xl"
        style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom))' }}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between pb-5 border-b border-white/10 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              email={user?.email}
              name={user?.name}
              photoURL={user?.photoURL}
              size={38}
              className="rounded-xl flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{displayName}</p>
              <p className="text-xs text-slate-400 truncate">{user?.email || ''}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Menu Items */}
        <div className="space-y-1.5 flex-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.view;

            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.view)}
                className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all active:scale-[0.98] text-sm ${
                  isActive
                    ? 'bg-[#D95D24]/15 text-[#D95D24] border border-[#D95D24]/30 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-[#D95D24]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Divider line */}
        <div className="my-4 h-px bg-white/10" />

        {/* Sign Out Button */}
        <button
          onClick={handleSignOutClick}
          className="w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl text-rose-400 hover:bg-rose-500/10 active:bg-rose-500/20 transition-all border border-transparent text-sm font-semibold"
        >
          <LogOut className="w-5 h-5 text-rose-400" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
