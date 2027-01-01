import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface RuntimeGuardsProps {
  activeView: string;
}

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

async function fireWebNotification(title: string, body: string, url = '/dashboard') {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192x192.png',
          badge: '/icons/icon-72x72.png',
          data: { url },
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icons/icon-192x192.png' });
  } catch (err) {
    console.warn('Web notification failed:', err);
  }
}

export function RuntimeGuards({ activeView }: RuntimeGuardsProps) {
  const { tasks, events, team } = useApp();
  const { notifications, privacy, security, clearAllHistory, isDark } = useSettings();
  const { logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const notifiedKeysRef = useRef<Set<string>>((() => {
    try {
      const raw = sessionStorage.getItem('auri_notified_keys');
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  })());

  const markNotified = (key: string) => {
    notifiedKeysRef.current.add(key);
    try {
      sessionStorage.setItem('auri_notified_keys', JSON.stringify(Array.from(notifiedKeysRef.current)));
    } catch {}
  };

  // 1. Dynamic viewport/body background & meta theme-color to eliminate white gap and match theme
  useEffect(() => {
    const bg = isDark ? '#0B0D18' : '#FAF8F5';
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const themeColor = isDark ? '#0B0D18' : activeView === 'chat' ? '#FAF8F5' : '#111625';
      metaTheme.setAttribute('content', themeColor);
    }
  }, [activeView, isDark]);

  // 2. Real-time notification triggers respecting each toggle
  useEffect(() => {
    if (!notifications.pushNotifications) return;

    const runChecks = () => {
      const now = new Date();
      const todayISO = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];

      // Task reminders & Overdue alerts
      for (const task of tasks) {
        if (task.completed || task.status === 'done' || !task.dueDate) continue;
        const dueStr = task.dueDate.split('T')[0];

        if (notifications.taskReminders && dueStr === todayISO) {
          const key = `task_due_${task.id}_${todayISO}`;
          if (!notifiedKeysRef.current.has(key)) {
            markNotified(key);
            fireWebNotification('Task Due Today', `"${task.title}" is due today.`, '/dashboard?tab=tasks');
            showToast(`Task due today: ${task.title}`, 'info');
          }
        } else if (notifications.overdueAlerts && dueStr < todayISO) {
          const key = `task_overdue_${task.id}_${todayISO}`;
          if (!notifiedKeysRef.current.has(key)) {
            markNotified(key);
            fireWebNotification('Overdue Task Alert', `"${task.title}" is overdue.`, '/dashboard?tab=tasks');
            showToast(`Overdue task: ${task.title}`, 'error');
          }
        }
      }

      // Calendar event reminders (within 30 mins)
      if (notifications.calendarReminders) {
        for (const ev of events) {
          const evDate = ev.date || todayISO;
          if (evDate !== todayISO || !ev.time) continue;
          const parsed = new Date(`${evDate} ${ev.time}`);
          if (isNaN(parsed.getTime())) continue;
          const diffMins = (parsed.getTime() - now.getTime()) / 60000;
          if (diffMins > 0 && diffMins <= 30) {
            const key = `event_${ev.id}_${todayISO}`;
            if (!notifiedKeysRef.current.has(key)) {
              markNotified(key);
              fireWebNotification(
                'Upcoming Event',
                `"${ev.title}" starts in ${Math.round(diffMins)} min.`,
                '/dashboard?tab=calendar'
              );
              showToast(`Upcoming: ${ev.title} in ${Math.round(diffMins)}m`, 'info');
            }
          }
        }
      }

      // Morning briefing notification (once per day after 8 AM)
      if (notifications.morningBriefing && now.getHours() >= 8) {
        const key = `morning_briefing_${todayISO}`;
        if (!notifiedKeysRef.current.has(key)) {
          markNotified(key);
          fireWebNotification(
            'Morning Briefing Ready',
            `You have ${tasks.filter(t => !t.completed).length} pending tasks today.`,
            '/dashboard?tab=briefing'
          );
        }
      }

      // Team task assignment alerts
      if (notifications.teamTaskAssignments && team.length > 0) {
        for (const member of team) {
          if (member.tasksTotal > 0) {
            const key = `team_assign_${member.id}_${member.tasksTotal}`;
            if (!notifiedKeysRef.current.has(key)) {
              markNotified(key);
            }
          }
        }
      }
    };

    runChecks();
    const interval = setInterval(runChecks, 60000);
    return () => clearInterval(interval);
  }, [tasks, events, team, notifications, showToast]);

  // 3. Auto-delete chat history on tab close / session end
  useEffect(() => {
    if (!privacy.autoDeleteHistory) return;
    const handleUnload = () => {
      localStorage.removeItem('ama_chat_sessions');
      localStorage.removeItem('ama_active_session_id');
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [privacy.autoDeleteHistory]);

  // 4. Session Timeout (15 minutes of inactivity)
  useEffect(() => {
    if (!security.sessionTimeout) return;

    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (privacy.autoDeleteHistory) {
          clearAllHistory();
        }
        showToast('Session timed out after 15 minutes of inactivity.', 'info');
        logout();
        navigate('/login', { replace: true });
      }, IDLE_TIMEOUT_MS);
    };

    const activityEvents = ['mousemove', 'keydown', 'touchstart', 'click', 'scroll'];
    activityEvents.forEach(evt => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      clearTimeout(timer);
      activityEvents.forEach(evt => window.removeEventListener(evt, resetTimer));
    };
  }, [security.sessionTimeout, privacy.autoDeleteHistory, clearAllHistory, logout, navigate, showToast]);

  return null;
}
