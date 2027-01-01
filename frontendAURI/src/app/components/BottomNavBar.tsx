import React, { useState, useEffect } from 'react';
import { Home, Mail, ClipboardList, Sparkles, Calendar } from 'lucide-react';
import { API_BASE } from '../utils/config';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';

interface BottomNavBarProps {
  activeView: string;
  onViewChange: (view: string) => void;
}

export default function BottomNavBar({ activeView, onViewChange }: BottomNavBarProps) {
  const { tasks } = useApp();
  const { isDark } = useSettings();
  const [unreadEmails, setUnreadEmails] = useState<number>(0);

  // Live pending task count synced directly from AppContext
  const pendingTasksCount = tasks.filter(t => !t.completed && t.status !== 'done').length;

  // Periodically fetch unread email count
  useEffect(() => {
    const fetchBadgeStats = async () => {
      const token = localStorage.getItem('ama_token') || localStorage.getItem('authToken');
      if (!token) {
        setUnreadEmails(0);
        return;
      }

      try {
        const briefRes = await fetch(`${API_BASE}/api/dashboard/briefing`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        if (briefRes.ok) {
          const data = await briefRes.json();
          setUnreadEmails(typeof data.unreadEmails === 'number' ? data.unreadEmails : 0);
        }
      } catch (err) {
        console.warn('Failed to fetch badge counts:', err);
      }
    };

    fetchBadgeStats();
    const interval = setInterval(fetchBadgeStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const tabs = [
    {
      id: 'briefing',
      label: 'Briefing',
      icon: Home,
    },
    {
      id: 'email',
      label: 'Inbox',
      icon: Mail,
      badge: unreadEmails > 0 ? unreadEmails : null,
    },
    {
      id: 'chat',
      label: 'Auri',
      icon: Sparkles,
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: ClipboardList,
      badge: pendingTasksCount > 0 ? pendingTasksCount : null,
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: Calendar,
    }
  ];

  return (
    <>
    <style>{`
      @media (min-width: 768px) {
        .mobile-bottom-nav { display: none !important; }
      }
    `}</style>
    <nav
      aria-label="Primary mobile navigation"
      className="mobile-bottom-nav md:hidden select-none font-sans"
      style={{
        position: 'fixed',
        bottom: 'calc(20px + env(safe-area-inset-bottom))',
        left: '16px',
        right: '16px',
        zIndex: 50,
        borderRadius: '9999px',
        background: isDark ? '#181C2E' : '#F8F9FA',
        border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.06)',
        boxShadow: isDark ? '0 4px 20px rgba(0, 0, 0, 0.35)' : '0 4px 20px rgba(0, 0, 0, 0.08)',
        display: 'flex',
        justifyContent: 'space-around',
        alignItems: 'center',
        padding: '6px',
      }}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeView === tab.id;
        const activeBg = isDark ? 'rgba(255, 255, 255, 0.12)' : '#E5E5EA';
        const activeColor = isDark ? '#F8FAFC' : '#111625';
        const inactiveColor = isDark ? '#94A3B8' : '#64748B';

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onViewChange(tab.id)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '3px',
              padding: '8px 12px',
              borderRadius: '9999px',
              background: isActive ? activeBg : 'transparent',
              color: isActive ? activeColor : inactiveColor,
              border: 'none',
              cursor: 'pointer',
              transition: 'background 0.2s ease, color 0.2s ease',
              flex: 1,
              minWidth: 0,
            }}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon
                style={{
                  width: 22,
                  height: 22,
                  strokeWidth: isActive ? 2.1 : 1.8,
                  color: isActive ? activeColor : inactiveColor,
                }}
              />

              {tab.badge !== null && tab.badge !== undefined && (
                <span
                  style={{
                    position: 'absolute',
                    top: -5,
                    right: -8,
                    background: '#D95D24',
                    color: '#FFFFFF',
                    fontSize: '9px',
                    fontWeight: 700,
                    borderRadius: '9999px',
                    height: '16px',
                    minWidth: '16px',
                    padding: '0 4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: `1.5px solid ${isDark ? '#181C2E' : '#F8F9FA'}`,
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </div>

            <span
              style={{
                fontSize: '12px',
                fontWeight: 600,
                lineHeight: 1.1,
                letterSpacing: '-0.01em',
                color: isActive ? activeColor : inactiveColor,
                whiteSpace: 'nowrap',
              }}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
    </>
  );
}
