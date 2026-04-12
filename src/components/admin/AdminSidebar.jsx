import React from 'react';
import { 
  BarChart3, 
  Calendar, 
  Users, 
  MessageSquare, 
  UserPlus, 
  Image, 
  Settings, 
  LogOut,
  ChevronRight,
  LayoutDashboard,
  Home,
  Award
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';

const AdminSidebar = ({ activeTab, onTabChange, onLogout }) => {
  const { theme } = useTheme();

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'certificates', label: 'Certificates', icon: Award },
    { id: 'submissions', label: 'Join Requests', icon: UserPlus },
    { id: 'members', label: 'Team Members', icon: Users },
    { id: 'testimonials', label: 'Testimonials', icon: MessageSquare },
    { id: 'gallery', label: 'Gallery', icon: Image },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className={`w-64 h-screen flex flex-col overflow-y-auto ${
      theme === 'dark' 
        ? 'bg-gray-900' 
        : 'bg-white'
    }`}>
      {/* Logo Section */}
      <div className="p-6 flex items-center gap-3 border-b border-gray-800/10">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
          theme === 'dark' ? 'bg-neon-blue/20' : 'bg-blue-100'
        }`}>
          <BarChart3 className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} size={24} />
        </div>
        <div>
          <h2 className={`font-heading font-bold text-lg leading-tight ${
            theme === 'dark' ? 'text-white' : 'text-gray-900'
          }`}>
            Admin Panel
          </h2>
          <p className="text-[10px] font-body text-gray-500 uppercase tracking-widest">
            Bodh Script Club
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto scrollbar-hide">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all group scale-100 active:scale-95 ${
                isActive
                  ? (theme === 'dark' 
                      ? 'bg-neon-blue/10 text-neon-blue shadow-neon-blue/5' 
                      : 'bg-blue-50 text-blue-700 shadow-sm border border-blue-100')
                  : (theme === 'dark' 
                      ? 'text-gray-400 hover:bg-gray-800 hover:text-white' 
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900')
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon size={20} className={`transition-colors ${
                  isActive ? '' : 'group-hover:text-blue-500'
                }`} />
                <span className="font-body font-semibold text-sm">{item.label}</span>
              </div>
              {isActive && <ChevronRight size={14} className="animate-pulse" />}
            </button>
          );
        })}
      </nav>

      {/* Footer / Management Actions */}
      <div className="px-4 pb-6 mt-auto space-y-2">
        <div className={`pt-4 border-t ${
          theme === 'dark' ? 'border-gray-800' : 'border-gray-100'
        }`} />
        
        <Link
          to="/"
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group active:scale-95 ${
            theme === 'dark'
              ? 'text-gray-400 hover:bg-neon-blue/10 hover:text-neon-blue'
              : 'text-gray-600 hover:bg-blue-50 hover:text-blue-700'
          }`}
        >
          <Home size={20} className="group-hover:scale-110 transition-transform" />
          <span className="font-body font-semibold text-sm">View Public Site</span>
        </Link>

        <button
          onClick={onLogout}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group active:scale-95 ${
            theme === 'dark'
              ? 'text-red-400 hover:bg-red-500/10'
              : 'text-red-600 hover:bg-red-50'
          }`}
        >
          <LogOut size={20} className="group-hover:scale-110 transition-transform" />
          <span className="font-body font-semibold text-sm">Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default AdminSidebar;
