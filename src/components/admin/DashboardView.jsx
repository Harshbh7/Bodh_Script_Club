import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area, Legend 
} from 'recharts';
import { 
  Users, 
  Calendar, 
  MessageSquare, 
  TrendingUp, 
  Award,
  Clock,
  LayoutDashboard
} from 'lucide-react';

const DashboardView = ({ 
  events, 
  submissions, 
  members, 
  testimonials, 
  theme 
}) => {
  // 1. Data Processing for Charts
  const chartColors = theme === 'dark' 
    ? ['#06b6d4', '#4f46e5', '#8b5cf6', '#ec4899', '#f59e0b'] 
    : ['#0891b2', '#4338ca', '#7c3aed', '#db2777', '#d97706'];

  // Event Registration Data
  const eventData = (events || []).map(event => ({
    name: event?.title?.substring(0, 15) + '...',
    registrations: Number(event?.registrationCount || 0)
  })).sort((a, b) => b.registrations - a.registrations).slice(0, 5);

  // Department Distribution (Aggregated from all submissions)
  const calculateDepartmentDistribution = () => {
    if (!submissions || !Array.isArray(submissions) || submissions.length === 0) {
      return [
        { name: 'BCA', value: 0 },
        { name: 'B.Tech', value: 0 },
        { name: 'MCA', value: 0 },
        { name: 'Others', value: 0 }
      ];
    }

    const counts = {};
    submissions.forEach(sub => {
      if (!sub) return;
      const dept = (sub.course || sub.department || 'Others').toUpperCase();
      counts[dept] = (counts[dept] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value: Number(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  };

  const departmentData = calculateDepartmentDistribution();

  // Stats Summary
  const stats = [
    { label: 'Total Registrations', value: events.reduce((acc, ev) => acc + (ev.registrationCount || 0), 0), icon: Users, color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { label: 'Active Events', value: events.filter(e => e.status === 'upcoming').length, icon: Calendar, color: 'text-green-500', bg: 'bg-green-500/10' },
    { label: 'Membership Requests', value: submissions.filter(s => s.status === 'pending').length, icon: Award, color: 'text-purple-500', bg: 'bg-purple-500/10' },
    { label: 'Pending Reviews', value: testimonials.filter(t => t.status === 'pending').length, icon: MessageSquare, color: 'text-orange-500', bg: 'bg-orange-500/10' }
  ];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className={`p-4 rounded-xl border shadow-xl ${
          theme === 'dark' ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200 text-gray-900'
        }`}>
          <p className="font-heading font-bold mb-1">{label}</p>
          <p className="text-sm font-body text-blue-500 flex items-center gap-2">
            <Users size={14} />
            {payload[0].value} Registrations
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8 animate-fadeIn pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-2xl font-heading font-bold flex items-center gap-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            <LayoutDashboard className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
            Dashboard Overview
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Track club growth and student engagement.
          </p>
        </div>
        <div className={`text-xs font-body px-3 py-1 rounded-full border ${
          theme === 'dark' ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-gray-100 border-gray-200 text-gray-500'
        }`}>
          Real-time Sync Active
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div 
              key={i} 
              className={`p-6 rounded-2xl border transition-all hover:shadow-lg ${
                theme === 'dark' ? 'bg-gray-900/50 border-gray-800 shadow-neon-blue/5' : 'bg-white border-gray-200 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-xl ${stat.bg}`}>
                  <Icon className={stat.color} size={24} />
                </div>
                <div className={`p-1.5 rounded-lg text-[10px] font-heading font-bold uppercase tracking-widest ${
                  theme === 'dark' ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-400'
                }`}>
                  Live
                </div>
              </div>
              <h3 className={`text-3xl font-heading font-bold mb-1 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                {stat.value}
              </h3>
              <p className={`text-sm font-body font-semibold ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'}`}>
                {stat.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Registration Chart */}
        <div className={`p-6 rounded-3xl border flex flex-col ${
          theme === 'dark' ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-gray-200'
        } shadow-sm min-h-[450px]`}>
          <div className="flex items-center justify-between mb-8">
            <h3 className={`font-heading font-bold text-lg ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              Top Events by Registrations
            </h3>
            <TrendingUp size={20} className="text-neon-cyan" />
          </div>
          
          <div style={{ width: '100%' }}>
            {eventData.length > 0 ? (
              <div style={{ padding: '8px 0' }}>
                {eventData.map((item, index) => {
                  const maxVal = Math.max(...eventData.map(d => d.registrations), 1);
                  const pct = Math.round((item.registrations / maxVal) * 100);
                  return (
                    <div key={index} style={{ marginBottom: 18 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: theme === 'dark' ? '#d1d5db' : '#374151', maxWidth: '70%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.name}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: chartColors[index % chartColors.length] }}>
                          {item.registrations}
                        </span>
                      </div>
                      <div style={{ background: theme === 'dark' ? '#1f2937' : '#f3f4f6', borderRadius: 8, height: 12, overflow: 'hidden' }}>
                        <div style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: chartColors[index % chartColors.length],
                          borderRadius: 8,
                          transition: 'width 0.8s ease'
                        }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center opacity-40" style={{ height: 220 }}>
                <Calendar size={48} className="mb-4" />
                <p className="font-body text-sm text-center">No registration data to display yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Department Distribution */}
        <div className={`p-6 rounded-3xl border flex flex-col ${
          theme === 'dark' ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-gray-200'
        } shadow-sm min-h-[450px]`}>
          <div className="flex items-center justify-between mb-8">
            <h3 className={`font-heading font-bold text-lg ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              Department Distribution
            </h3>
            <div className={`p-2 rounded-xl scale-75 ${theme === 'dark' ? 'bg-neon-purple/20' : 'bg-purple-100'}`}>
              <Users className={theme === 'dark' ? 'text-neon-purple' : 'text-purple-600'} />
            </div>
          </div>
          
          <div style={{ width: '100%' }}>
            {departmentData.length > 0 && departmentData.some(d => d.value > 0) ? (() => {
              const total = departmentData.reduce((s, d) => s + d.value, 0);
              // Build SVG donut slices
              const size = 180;
              const cx = size / 2;
              const cy = size / 2;
              const outerR = 75;
              const innerR = 45;
              let cumAngle = -Math.PI / 2;
              const slices = departmentData.map((d, i) => {
                const frac = d.value / total;
                const angle = frac * 2 * Math.PI;
                const x1 = cx + outerR * Math.cos(cumAngle);
                const y1 = cy + outerR * Math.sin(cumAngle);
                cumAngle += angle;
                const x2 = cx + outerR * Math.cos(cumAngle);
                const y2 = cy + outerR * Math.sin(cumAngle);
                const xi1 = cx + innerR * Math.cos(cumAngle - angle);
                const yi1 = cy + innerR * Math.sin(cumAngle - angle);
                const xi2 = cx + innerR * Math.cos(cumAngle);
                const yi2 = cy + innerR * Math.sin(cumAngle);
                const large = frac > 0.5 ? 1 : 0;
                const path = `M ${xi1} ${yi1} L ${x1} ${y1} A ${outerR} ${outerR} 0 ${large} 1 ${x2} ${y2} L ${xi2} ${yi2} A ${innerR} ${innerR} 0 ${large} 0 ${xi1} ${yi1} Z`;
                return { path, color: chartColors[i % chartColors.length], name: d.name, value: d.value, pct: Math.round(frac * 100) };
              });
              return (
                <div>
                  {/* Donut SVG */}
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
                    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                      {slices.map((s, i) => (
                        <path key={i} d={s.path} fill={s.color} opacity={0.9} />
                      ))}
                      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="22" fontWeight="bold"
                        fill={theme === 'dark' ? '#fff' : '#111827'}>{total}</text>
                      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10"
                        fill={theme === 'dark' ? '#9ca3af' : '#6b7280'}>Total</text>
                    </svg>
                  </div>
                  {/* Legend + bars */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {slices.map((s, i) => (
                      <div key={i}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                            <span style={{ fontSize: 12, fontWeight: 600, color: theme === 'dark' ? '#d1d5db' : '#374151' }}>{s.name}</span>
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, color: s.color }}>{s.value} ({s.pct}%)</span>
                        </div>
                        <div style={{ background: theme === 'dark' ? '#1f2937' : '#f3f4f6', borderRadius: 6, height: 6, overflow: 'hidden' }}>
                          <div style={{ width: `${s.pct}%`, height: '100%', background: s.color, borderRadius: 6, transition: 'width 0.8s ease' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })() : (
              <div className="flex flex-col items-center justify-center opacity-40" style={{ height: 220 }}>
                <Users size={48} className="mb-4" />
                <p className="font-body text-sm text-center">No student data available</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardView;
