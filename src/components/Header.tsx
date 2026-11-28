import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, 
  Bell, 
  Menu, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Info, 
  ChevronDown, 
  User, 
  LogOut,
  Database,
  Sun,
  Moon,
  Check
} from 'lucide-react';
import { NotificationItem, UserProfile, NavigationPage } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { useTheme } from '../context/ThemeContext';
import { fetchGatewayHealth } from '../services/api';
import { TelemetryModal } from './TelemetryModal';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  notifications: NotificationItem[];
  userProfile: UserProfile;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (page: NavigationPage) => void;
  isolatedDbName?: string;
  tenantId?: string;
  tenantName?: string;
  isolationZone?: string;
  onSignOut?: () => void;
  onDismissNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileMenu,
  notifications,
  userProfile,
  searchQuery,
  onSearchChange,
  onNavigate,
  isolatedDbName,
  tenantId,
  tenantName,
  isolationZone,
  onSignOut,
  onDismissNotification,
  onClearAllNotifications
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showTelemetryModal, setShowTelemetryModal] = useState(false);
  const [telemetryLatency, setTelemetryLatency] = useState<number | null>(null);
  const [isGatewayHealthy, setIsGatewayHealthy] = useState<boolean | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter(n => !n.read).length;
  const { theme, isDark, toggleTheme } = useTheme();

  useEffect(() => {
    let isMounted = true;
    fetchGatewayHealth().then(res => {
      if (isMounted) {
        setTelemetryLatency(res.latencyMs);
        setIsGatewayHealthy(res.health.status === 'healthy');
      }
    }).catch(() => {
      if (isMounted) {
        setIsGatewayHealthy(false);
      }
    });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getNotifIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 size={16} color="var(--success)" />;
      case 'warning':
        return <AlertTriangle size={16} color="var(--warning)" />;
      case 'security':
        return <ShieldCheck size={16} color="var(--primary)" />;
      default:
        return <Info size={16} color="var(--info)" />;
    }
  };

  return (
    <header className="top-header">
      <div className="header-left">
        <button 
          type="button" 
          className="mobile-menu-toggle" 
          onClick={onOpenMobileMenu}
          aria-label="Open sidebar menu"
        >
          <Menu size={20} />
        </button>

        <div className="header-search">
          <Search size={16} className="header-search-icon" />
          <input 
            type="text" 
            placeholder="Search tenants, transactions, ledger hash..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="header-right">
        {/* Clickable Live Gateway & Enclave Telemetry Pill */}
        <button 
          type="button" 
          className="telemetry-header-pill"
          onClick={() => setShowTelemetryModal(true)}
          title="Click to inspect live Gateway capabilities, Enclave DB status, and latency telemetry"
        >
          <span className={`telemetry-pulse-dot ${isGatewayHealthy === false ? 'degraded' : 'healthy'}`} />
          <Database size={13} className="telemetry-pill-icon" />
          <span className="telemetry-pill-db">{isolatedDbName ? `DB: ${isolatedDbName}` : 'SIMULATION MODE'}</span>
          {telemetryLatency !== null && (
            <span className="telemetry-latency-tag">
              {telemetryLatency}ms
            </span>
          )}
        </button>

        {/* Theme Toggle Button */}
        <ThemeToggle />

        {/* Notifications Dropdown */}
        <div style={{ position: 'relative' }} ref={notifRef}>
          <button 
            type="button" 
            className="icon-button" 
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="View notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="icon-badge-dot" />}
          </button>

          {showNotifications && (
            <div className="notifications-dropdown">
              <div className="notifications-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span>System Notifications</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    ({unreadCount} unread)
                  </span>
                </div>
                {notifications.length > 0 && onClearAllNotifications && (
                  <button 
                    type="button" 
                    onClick={onClearAllNotifications}
                    style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Clear All
                  </button>
                )}
              </div>
              <div className="notifications-list">
                {notifications.length === 0 ? (
                  <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <CheckCircle2 size={32} color="var(--success)" style={{ margin: '0 auto 0.6rem', display: 'block', opacity: 0.85 }} />
                    <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>All Caught Up!</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      No active notifications in your enclave stream.
                    </div>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div key={item.id} className={`notification-item ${!item.read ? 'unread' : ''}`}>
                      <div style={{ marginTop: '2px' }}>
                        {getNotifIcon(item.type)}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-main)' }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {item.message}
                        </div>
                        <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          {item.timestamp}
                        </div>
                      </div>

                      {/* Overlapping Double Exposure "Read" Overlay */}
                      <div className="notification-read-overlay">
                        <button
                          type="button"
                          className="notification-read-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onDismissNotification) {
                              onDismissNotification(item.id);
                            }
                          }}
                          title="Mark as read and remove notification"
                        >
                          <Check size={14} strokeWidth={2.6} />
                          <span>Read</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div style={{ 
                padding: '0.6rem', 
                textAlign: 'center', 
                borderTop: '1px solid var(--border-subtle)', 
                backgroundColor: 'var(--bg-surface-alt)' 
              }}>
                <button 
                  type="button" 
                  style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}
                  onClick={() => {
                    setShowNotifications(false);
                    onNavigate('security');
                  }}
                >
                  View Full Audit Logs →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div style={{ position: 'relative' }} ref={profileRef}>
          <button 
            type="button" 
            className="user-profile-btn"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
          >
            <div className="user-avatar">
              {userProfile.name.split(' ').map(n => n[0]).join('')}
            </div>
            <div className="user-info">
              <span className="user-name">{userProfile.name}</span>
              <span className="user-role">{userProfile.role}</span>
            </div>
            <ChevronDown size={14} color="var(--text-muted)" />
          </button>

          {showProfileMenu && (
            <div className="notifications-dropdown" style={{ width: '230px', right: 0 }}>
              <div style={{ padding: '0.875rem 1rem', borderBottom: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {userProfile.name}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                  {userProfile.email}
                </div>
                <div style={{ 
                  marginTop: '0.4rem', 
                  fontSize: '0.6875rem', 
                  color: 'var(--primary)',
                  fontWeight: 600,
                  backgroundColor: 'var(--primary-light)',
                  padding: '0.15rem 0.4rem',
                  borderRadius: '4px',
                  display: 'inline-block'
                }}>
                  {userProfile.securityClearance}
                </div>
              </div>

              <div style={{ padding: '0.4rem' }}>
                <button 
                  type="button" 
                  className="nav-item" 
                  style={{ color: 'var(--text-secondary)' }}
                  onClick={() => {
                    setShowProfileMenu(false);
                    onNavigate('settings');
                  }}
                >
                  <User size={15} />
                  <span>Profile & Preferences</span>
                </button>
                <button 
                  type="button" 
                  className="nav-item" 
                  style={{ color: 'var(--text-secondary)' }}
                  onClick={() => {
                    setShowProfileMenu(false);
                    onNavigate('security');
                  }}
                >
                  <ShieldCheck size={15} />
                  <span>Security Status</span>
                </button>
                <button 
                  type="button" 
                  className="nav-item" 
                  style={{ color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}
                  onClick={toggleTheme}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {isDark ? <Sun size={15} color="#f59e0b" /> : <Moon size={15} color="var(--primary)" />}
                    <span>{isDark ? 'Switch to Light' : 'Switch to Dark'}</span>
                  </span>
                  <span style={{ 
                    fontSize: '0.6875rem', 
                    padding: '0.1rem 0.4rem', 
                    borderRadius: '4px', 
                    backgroundColor: 'var(--bg-surface-alt)', 
                    border: '1px solid var(--border-subtle)',
                    textTransform: 'uppercase'
                  }}>
                    {theme}
                  </span>
                </button>
              </div>

              <div style={{ padding: '0.4rem', borderTop: '1px solid var(--border-subtle)' }}>
                <button 
                  type="button" 
                  className="nav-item" 
                  style={{ color: 'var(--danger)' }}
                  onClick={() => {
                    setShowProfileMenu(false);
                    if (onSignOut) {
                      onSignOut();
                    }
                  }}
                >
                  <LogOut size={15} />
                  <span>Sign Out of Enclave</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Gateway & Enclave Telemetry Modal */}
      <TelemetryModal
        isOpen={showTelemetryModal}
        onClose={() => setShowTelemetryModal(false)}
        tenantId={tenantId}
        tenantName={tenantName}
        isolatedDbName={isolatedDbName}
        isolationZone={isolationZone}
        userProfile={userProfile}
      />
    </header>
  );
};
