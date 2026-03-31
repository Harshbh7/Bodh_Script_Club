import React, { useState, useEffect } from 'react';
import {
  Settings, User, Moon, Sun, Lock, Save, RefreshCw,
  CheckCircle, AlertCircle, Shield, Globe, Info,
  Eye, EyeOff, Mail, Palette, Server, ChevronRight,
  Database, Zap, Code2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { aboutAPI } from '../../utils/api';
import { auth } from '../../../lib/firebase';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';

/* ─── helpers ─── */
const cls = (...args) => args.filter(Boolean).join(' ');

const inputBase = (theme, extra = '') =>
  cls(
    'w-full px-4 py-3 rounded-xl border text-sm font-body transition-all focus:outline-none',
    theme === 'dark'
      ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
      : 'bg-white border-gray-200 text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100',
    extra
  );

const StatusBadge = ({ ok, theme }) => (
  <span className={cls(
    'inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full',
    ok
      ? theme === 'dark' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
      : theme === 'dark' ? 'bg-red-500/15 text-red-400' : 'bg-red-100 text-red-700'
  )}>
    <span className={cls('w-1.5 h-1.5 rounded-full', ok ? 'bg-emerald-400' : 'bg-red-400')} />
    {ok ? 'Active' : 'Inactive'}
  </span>
);

const Alert = ({ type, msg }) => {
  const ok = type === 'success';
  return (
    <div className={cls(
      'flex items-start gap-3 px-4 py-3 rounded-xl border text-sm font-body mt-4',
      ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
    )}>
      {ok ? <CheckCircle size={16} className="mt-0.5 shrink-0 text-emerald-500" />
           : <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />}
      {msg}
    </div>
  );
};

const SaveBtn = ({ loading, disabled, label = 'Save Changes', loadingLabel = 'Saving...' }) => (
  <button
    type="submit"
    disabled={loading || disabled}
    className={cls(
      'mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200',
      loading || disabled
        ? 'opacity-50 cursor-not-allowed bg-indigo-500 text-white'
        : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5'
    )}
  >
    {loading ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
    {loading ? loadingLabel : label}
  </button>
);

/* ─── TABS CONFIG ─── */
const TABS = [
  { id: 'profile',    label: 'Profile',     icon: User },
  { id: 'appearance', label: 'Appearance',  icon: Palette },
  { id: 'security',   label: 'Security',    icon: Lock },
  { id: 'site',       label: 'Site Config', icon: Globe },
  { id: 'system',     label: 'System',      icon: Server },
];

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════════════ */
const AdminSettings = ({ theme }) => {
  const { user } = useAuth();
  const { toggleTheme } = useTheme();
  const dk = theme === 'dark';

  const [activeTab, setActiveTab] = useState('profile');

  /* password state */
  const [pwd, setPwd] = useState({ current: '', new: '', confirm: '' });
  const [showPwd, setShowPwd] = useState({ current: false, new: false, confirm: false });
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdMsg, setPwdMsg] = useState(null);

  /* about state */
  const [about, setAbout] = useState({ clubName: '', tagline: '', description: '', email: '', phone: '' });
  const [aboutLoading, setAboutLoading] = useState(false);
  const [aboutMsg, setAboutMsg] = useState(null);
  const [fetchingAbout, setFetchingAbout] = useState(true);

  useEffect(() => {
    aboutAPI.get()
      .then(({ data }) => setAbout({
        clubName: data.clubName || '',
        tagline: data.tagline || '',
        description: data.description || '',
        email: data.email || '',
        phone: data.phone || '',
      }))
      .catch(() => {})
      .finally(() => setFetchingAbout(false));
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMsg(null);
    if (pwd.new.length < 6) return setPwdMsg({ type: 'error', msg: 'Password must be at least 6 characters.' });
    if (pwd.new !== pwd.confirm) return setPwdMsg({ type: 'error', msg: 'Passwords do not match.' });
    setPwdLoading(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, pwd.current);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, pwd.new);
      setPwdMsg({ type: 'success', msg: 'Password updated successfully!' });
      setPwd({ current: '', new: '', confirm: '' });
    } catch (err) {
      const msg = (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential')
        ? 'Current password is incorrect.' : (err.message || 'Failed to update password.');
      setPwdMsg({ type: 'error', msg });
    } finally { setPwdLoading(false); }
  };

  const handleAboutSave = async (e) => {
    e.preventDefault();
    setAboutMsg(null);
    setAboutLoading(true);
    try {
      await aboutAPI.update(about);
      setAboutMsg({ type: 'success', msg: 'Site information saved!' });
    } catch {
      setAboutMsg({ type: 'error', msg: 'Failed to save. Please try again.' });
    } finally { setAboutLoading(false); }
  };

  const toggleEye = (f) => setShowPwd(p => ({ ...p, [f]: !p[f] }));

  const avatar = (user?.name || user?.email || 'A')[0].toUpperCase();

  /* ── shared card wrapper ── */
  const Card = ({ children, className = '' }) => (
    <div className={cls(
      'rounded-2xl border p-6',
      dk ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-gray-200 shadow-sm',
      className
    )}>{children}</div>
  );

  const Label = ({ children }) => (
    <label className={cls('block text-xs font-semibold uppercase tracking-wider mb-2',
      dk ? 'text-gray-500' : 'text-gray-400')}>
      {children}
    </label>
  );

  const PwdInput = ({ field, placeholder }) => (
    <div className="relative">
      <input
        type={showPwd[field] ? 'text' : 'password'}
        value={pwd[field]}
        onChange={e => setPwd(p => ({ ...p, [field]: e.target.value }))}
        placeholder={placeholder}
        className={inputBase(theme, 'pr-11')}
      />
      <button type="button" onClick={() => toggleEye(field)}
        className={cls('absolute right-3 top-1/2 -translate-y-1/2 transition-colors',
          dk ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600')}>
        {showPwd[field] ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );

  /* ══════════ RENDER ══════════ */
  return (
    <div className="max-w-4xl mx-auto pb-16">

      {/* ── Page Header ── */}
      <div className="mb-8">
        <h2 className={cls('text-2xl font-heading font-bold flex items-center gap-2',
          dk ? 'text-white' : 'text-gray-900')}>
          <Settings size={22} className={dk ? 'text-indigo-400' : 'text-indigo-600'} />
          System Settings
        </h2>
        <p className={cls('text-sm font-body mt-1', dk ? 'text-gray-500' : 'text-gray-400')}>
          Manage profile, appearance, security, and site configuration.
        </p>
      </div>

      {/* ── Tab Bar ── */}
      <div className={cls(
        'flex gap-1 p-1 rounded-2xl mb-8 overflow-x-auto scrollbar-hide',
        dk ? 'bg-gray-900/70 border border-gray-800' : 'bg-gray-100 border border-gray-200'
      )}>
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cls(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-200 flex-shrink-0',
                active
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20'
                  : dk
                    ? 'text-gray-400 hover:text-white hover:bg-white/5'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-white'
              )}
            >
              <Icon size={15} />
              {label}
            </button>
          );
        })}
      </div>

      {/* ══ TAB: PROFILE ══ */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <Card>
            {/* Avatar + info */}
            <div className="flex items-center gap-5 mb-6 pb-6 border-b border-dashed" style={{ borderColor: dk ? '#1f2937' : '#e5e7eb' }}>
              <div className={cls(
                'w-16 h-16 rounded-2xl flex items-center justify-center text-3xl font-bold border-2 shrink-0',
                dk ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400' : 'bg-indigo-100 border-indigo-300 text-indigo-600'
              )}>
                {avatar}
              </div>
              <div>
                <p className={cls('font-heading font-bold text-xl', dk ? 'text-white' : 'text-gray-900')}>
                  {user?.name || 'Admin'}
                </p>
                <p className={cls('text-sm font-body flex items-center gap-1.5 mt-1', dk ? 'text-gray-400' : 'text-gray-500')}>
                  <Mail size={13} /> {user?.email}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={cls('inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full',
                    dk ? 'bg-indigo-500/15 text-indigo-400' : 'bg-indigo-100 text-indigo-700')}>
                    <Shield size={10} /> Administrator
                  </span>
                  <StatusBadge ok={true} theme={theme} />
                </div>
              </div>
            </div>

            {/* Read-only fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Display Name</Label>
                <input readOnly value={user?.name || '—'} className={inputBase(theme, 'cursor-not-allowed opacity-60')} />
              </div>
              <div>
                <Label>Email Address</Label>
                <input readOnly value={user?.email || '—'} className={inputBase(theme, 'cursor-not-allowed opacity-60')} />
              </div>
            </div>
            <p className={cls('mt-4 text-xs font-body px-3 py-2 rounded-lg border',
              dk ? 'bg-gray-800/60 border-gray-700 text-gray-500' : 'bg-gray-50 border-gray-200 text-gray-400')}>
              ℹ️ Profile name and email are managed via Firebase Authentication and cannot be changed here.
            </p>
          </Card>
        </div>
      )}

      {/* ══ TAB: APPEARANCE ══ */}
      {activeTab === 'appearance' && (
        <div className="space-y-4">
          <Card>
            <h3 className={cls('font-heading font-bold text-base mb-5', dk ? 'text-white' : 'text-gray-900')}>
              Theme Preferences
            </h3>

            {/* Dark / Light toggle row */}
            <div className={cls(
              'flex items-center justify-between p-4 rounded-xl border',
              dk ? 'bg-gray-800/60 border-gray-700' : 'bg-gray-50 border-gray-200'
            )}>
              <div className="flex items-center gap-3">
                <div className={cls('p-2.5 rounded-xl', dk ? 'bg-indigo-500/10' : 'bg-yellow-100')}>
                  {dk ? <Moon size={18} className="text-indigo-400" /> : <Sun size={18} className="text-yellow-500" />}
                </div>
                <div>
                  <p className={cls('text-sm font-semibold', dk ? 'text-white' : 'text-gray-900')}>
                    {dk ? 'Dark Mode' : 'Light Mode'}
                  </p>
                  <p className={cls('text-xs font-body', dk ? 'text-gray-500' : 'text-gray-400')}>
                    Currently using {dk ? 'dark' : 'light'} theme
                  </p>
                </div>
              </div>
              <button
                onClick={toggleTheme}
                className={cls(
                  'relative inline-flex h-7 w-13 items-center rounded-full transition-all duration-300 focus:outline-none',
                  dk ? 'bg-indigo-600' : 'bg-gray-300'
                )}
                style={{ width: 52 }}
              >
                <span className={cls(
                  'inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-all duration-300',
                  dk ? 'translate-x-6' : 'translate-x-1'
                )} />
              </button>
            </div>

            {/* Theme preview tiles */}
            <div className="grid grid-cols-2 gap-4 mt-5">
              {[
                { label: 'Light', dark: false },
                { label: 'Dark', dark: true },
              ].map(t => (
                <button
                  key={t.label}
                  onClick={t.dark === dk ? undefined : toggleTheme}
                  className={cls(
                    'rounded-xl border-2 p-4 text-left transition-all duration-200',
                    t.dark === dk
                      ? 'border-indigo-500 shadow-md shadow-indigo-500/20'
                      : 'border-gray-200 hover:border-indigo-300 dark:border-gray-700'
                  )}
                  style={{ background: t.dark ? '#0f172a' : '#f8fafc' }}
                >
                  <div className="flex gap-1.5 mb-3">
                    {['#ef4444', '#f59e0b', '#22c55e'].map(c => (
                      <span key={c} className="w-3 h-3 rounded-full" style={{ background: c }} />
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-2 rounded-full w-3/4" style={{ background: t.dark ? '#1e293b' : '#e2e8f0' }} />
                    <div className="h-2 rounded-full w-1/2"  style={{ background: t.dark ? '#1e293b' : '#e2e8f0' }} />
                  </div>
                  <p className={cls('text-xs font-semibold mt-3', t.dark ? 'text-gray-300' : 'text-gray-600')}>
                    {t.label} Mode
                  </p>
                  {t.dark === dk && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-500 mt-1">
                      <CheckCircle size={10} /> Active
                    </span>
                  )}
                </button>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ══ TAB: SECURITY ══ */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-3 mb-6">
              <div className={cls('p-2.5 rounded-xl', dk ? 'bg-rose-500/10' : 'bg-rose-50')}>
                <Lock size={18} className={dk ? 'text-rose-400' : 'text-rose-600'} />
              </div>
              <div>
                <h3 className={cls('font-heading font-bold', dk ? 'text-white' : 'text-gray-900')}>Change Password</h3>
                <p className={cls('text-xs font-body', dk ? 'text-gray-500' : 'text-gray-400')}>
                  Use a strong password with letters, numbers & symbols
                </p>
              </div>
            </div>

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <Label>Current Password</Label>
                <PwdInput field="current" placeholder="Enter your current password" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>New Password</Label>
                  <PwdInput field="new" placeholder="Min. 6 characters" />
                </div>
                <div>
                  <Label>Confirm New Password</Label>
                  <PwdInput field="confirm" placeholder="Re-enter new password" />
                </div>
              </div>

              {/* Strength indicator */}
              {pwd.new && (
                <div>
                  <p className={cls('text-xs font-semibold mb-1.5', dk ? 'text-gray-500' : 'text-gray-400')}>
                    Password Strength
                  </p>
                  <div className="flex gap-1">
                    {[1,2,3,4].map(i => {
                      const score = [pwd.new.length >= 6, pwd.new.length >= 10, /[A-Z]/.test(pwd.new) && /[0-9]/.test(pwd.new), /[^A-Za-z0-9]/.test(pwd.new)];
                      const filledCount = score.filter(Boolean).length;
                      const colors = ['bg-red-500','bg-orange-400','bg-yellow-400','bg-emerald-500'];
                      return <div key={i} className={cls('h-1.5 flex-1 rounded-full transition-all', i <= filledCount ? colors[filledCount - 1] : dk ? 'bg-gray-800' : 'bg-gray-200')} />;
                    })}
                  </div>
                </div>
              )}

              {pwdMsg && <Alert type={pwdMsg.type} msg={pwdMsg.msg} />}
              <SaveBtn
                loading={pwdLoading}
                disabled={!pwd.current || !pwd.new || !pwd.confirm}
                label="Update Password"
                loadingLabel="Updating..."
              />
            </form>
          </Card>

          {/* Security info */}
          <Card>
            <h3 className={cls('font-heading font-bold mb-4', dk ? 'text-white' : 'text-gray-900')}>Security Info</h3>
            <div className="space-y-3">
              {[
                { label: 'Authentication Provider', value: 'Firebase Auth', ok: true },
                { label: 'Session Management', value: 'JWT Token', ok: true },
                { label: 'HTTPS', value: 'Enforced', ok: true },
              ].map(({ label, value, ok }) => (
                <div key={label} className={cls(
                  'flex items-center justify-between py-3 border-b last:border-0',
                  dk ? 'border-gray-800' : 'border-gray-100'
                )}>
                  <span className={cls('text-sm font-body', dk ? 'text-gray-400' : 'text-gray-500')}>{label}</span>
                  <div className="flex items-center gap-2">
                    <span className={cls('text-sm font-semibold', dk ? 'text-gray-300' : 'text-gray-700')}>{value}</span>
                    <StatusBadge ok={ok} theme={theme} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ══ TAB: SITE CONFIG ══ */}
      {activeTab === 'site' && (
        <Card>
          <div className="flex items-center gap-3 mb-6">
            <div className={cls('p-2.5 rounded-xl', dk ? 'bg-sky-500/10' : 'bg-sky-50')}>
              <Globe size={18} className={dk ? 'text-sky-400' : 'text-sky-600'} />
            </div>
            <div>
              <h3 className={cls('font-heading font-bold', dk ? 'text-white' : 'text-gray-900')}>Site Configuration</h3>
              <p className={cls('text-xs font-body', dk ? 'text-gray-500' : 'text-gray-400')}>
                Update club name, tagline, and contact info
              </p>
            </div>
          </div>

          {fetchingAbout ? (
            <div className={cls('flex items-center gap-2 py-8 justify-center', dk ? 'text-gray-500' : 'text-gray-400')}>
              <RefreshCw size={16} className="animate-spin" />
              <span className="text-sm font-body">Loading site data...</span>
            </div>
          ) : (
            <form onSubmit={handleAboutSave}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label>Club Name</Label>
                  <input value={about.clubName}
                    onChange={e => setAbout(p => ({ ...p, clubName: e.target.value }))}
                    placeholder="Bodh Script Club" className={inputBase(theme)} />
                </div>
                <div>
                  <Label>Tagline</Label>
                  <input value={about.tagline}
                    onChange={e => setAbout(p => ({ ...p, tagline: e.target.value }))}
                    placeholder="Tech Community & Coding Events" className={inputBase(theme)} />
                </div>
                <div>
                  <Label>Contact Email</Label>
                  <input value={about.email} type="email"
                    onChange={e => setAbout(p => ({ ...p, email: e.target.value }))}
                    placeholder="contact@bodhscriptclub.com" className={inputBase(theme)} />
                </div>
                <div>
                  <Label>Contact Phone</Label>
                  <input value={about.phone}
                    onChange={e => setAbout(p => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 XXXXXXXXXX" className={inputBase(theme)} />
                </div>
              </div>
              <div>
                <Label>Short Description</Label>
                <textarea
                  value={about.description}
                  onChange={e => setAbout(p => ({ ...p, description: e.target.value }))}
                  rows={4}
                  placeholder="A short description about the club..."
                  className={inputBase(theme, 'resize-none')}
                />
              </div>
              {aboutMsg && <Alert type={aboutMsg.type} msg={aboutMsg.msg} />}
              <SaveBtn loading={aboutLoading} />
            </form>
          )}
        </Card>
      )}

      {/* ══ TAB: SYSTEM ══ */}
      {activeTab === 'system' && (
        <div className="space-y-6">
          <Card>
            {/* Version badge */}
            <div className={cls(
              'flex items-center justify-between p-4 rounded-xl mb-6',
              dk ? 'bg-gradient-to-r from-indigo-600/10 to-purple-600/10 border border-indigo-500/20'
                 : 'bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200'
            )}>
              <div className="flex items-center gap-3">
                <Zap size={20} className={dk ? 'text-indigo-400' : 'text-indigo-600'} />
                <div>
                  <p className={cls('font-bold text-sm', dk ? 'text-white' : 'text-gray-900')}>Bodh Admin v2.0.0</p>
                  <p className={cls('text-xs', dk ? 'text-gray-500' : 'text-gray-400')}>Latest stable release</p>
                </div>
              </div>
              <StatusBadge ok theme={theme} />
            </div>

            <h3 className={cls('font-heading font-bold mb-4 text-sm uppercase tracking-wider', dk ? 'text-gray-500' : 'text-gray-400')}>
              Stack
            </h3>

            <div className="space-y-1">
              {[
                { icon: Code2,    label: 'Frontend',   value: 'React 18 + Vite + TailwindCSS' },
                { icon: Server,   label: 'Backend',    value: 'Node.js + Express.js' },
                { icon: Database, label: 'Database',   value: 'Firebase Firestore' },
                { icon: Shield,   label: 'Auth',       value: 'Firebase Authentication' },
                { icon: Globe,    label: 'Storage',    value: 'ImageKit CDN' },
                { icon: Zap,      label: 'Deployment', value: 'Vercel' },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className={cls(
                  'flex items-center gap-3 py-3 px-4 rounded-xl transition-colors',
                  dk ? 'hover:bg-white/3' : 'hover:bg-gray-50'
                )}>
                  <div className={cls('p-1.5 rounded-lg', dk ? 'bg-gray-800' : 'bg-gray-100')}>
                    <Icon size={14} className={dk ? 'text-gray-400' : 'text-gray-500'} />
                  </div>
                  <span className={cls('text-sm font-body flex-1', dk ? 'text-gray-400' : 'text-gray-500')}>{label}</span>
                  <span className={cls('text-sm font-semibold', dk ? 'text-gray-300' : 'text-gray-700')}>{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default AdminSettings;
