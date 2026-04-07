import { useEffect, useState } from 'react';
import { Users, Github, Linkedin, Twitter, Search } from 'lucide-react';
import { gsap } from 'gsap';
import Footer from '../components/Footer';
import LazyImage from '../components/LazyImage';
import { membersAPI } from '../utils/api';
import { useTheme } from '../context/ThemeContext';
import { fetchWithCache } from '../utils/cache';

const Members = () => {
  const [members, setMembers] = useState([]);
  const [selectedRole, setSelectedRole] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();

  useEffect(() => {
    fetchMembers();
  }, []);

  useEffect(() => {
    if (members.length > 0) {
      gsap.fromTo('.member-card',
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: 'power3.out' }
      );
    }
  }, [members, selectedRole]);

  const fetchMembers = async () => {
    try {
      const { data } = await fetchWithCache('members-list', () => membersAPI.getAll(), 15 * 60 * 1000);
      let list = Array.isArray(data) ? data : (data?.data ?? data?.members ?? []);
      list = list.map(m => ({ ...m, _id: m._id || m.id }));
      if (list.length > 0) {
        setMembers(list);
      } else {
        setMembers(demoMembers);
      }
    } catch (error) {
      console.error('Error fetching members:', error);
      setMembers(demoMembers);
    } finally {
      setLoading(false);
    }
  };



  // Centralized role order — position ke hisaab se sort hoga hamesha
  const ROLE_ORDER = {
    'hos': 1,
    'hod': 2,
    'faculty-incharge': 3,
    'faculty-member': 4,
    'president': 5,
    'secretary': 6,
    'anchor': 7,
    'media-team': 8,
    'event-coordinator': 9,
    'coordinator': 10,
    'technical-lead': 11,
    'developer': 12,
  };

  const getRoleOrder = (role) => ROLE_ORDER[role] ?? 99;

  const getRoleDisplay = (role) => {
    const roleMap = {
      'faculty-incharge': 'Faculty',
      'faculty-member': 'Faculty',
      'hod': 'HOD',
      'hos': 'HOS',
      'president': 'President',
      'secretary': 'Secretary',
      'anchor': 'Anchor',
      'media-team': 'Media Team',
      'vice-president': 'Vice President',
      'coordinator': 'Coordinator',
      'event-coordinator': 'Event Coordinator',
      'technical-lead': 'Technical Lead',
      'developer': 'Developer',
      'designer': 'Designer',
      'content-writer': 'Content Writer',
      'social-media-manager': 'Social Media Manager'
    };

    // Return mapped role, or fallback to capitalizing the custom role string
    if (roleMap[role]) return roleMap[role];
    if (role === 'other') return 'Team Member';

    // Format custom role (e.g. "my custom role" -> "My Custom Role")
    return role.split(' ').map(word =>
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  };

  const demoMembers = [
    {
      _id: 0,
      name: 'Dr. Rajesh Kumar',
      role: 'faculty-incharge',
      image: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400',
      linkedin: 'https://linkedin.com',
      order: 0
    },
    {
      _id: 1,
      name: 'Bharat Kumar',
      role: 'president',
      image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      order: 1
    },
    {
      _id: 2,
      name: 'Vikram Malhotra',
      role: 'vice-president',
      image: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      twitter: 'https://twitter.com',
      order: 2
    },
    {
      _id: 3,
      name: 'Harshika Sharma',
      role: 'event-coordinator',
      image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
      linkedin: 'https://linkedin.com',
      order: 3
    },
    {
      _id: 4,
      name: 'Deepak Sodhi',
      role: 'event-coordinator',
      image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      order: 4
    },
    {
      _id: 5,
      name: 'Priya Verma',
      role: 'technical-lead',
      image: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      twitter: 'https://twitter.com',
      order: 5
    },
    {
      _id: 6,
      name: 'Rahul Singh',
      role: 'developer',
      image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      order: 6
    },
    {
      _id: 7,
      name: 'Arjun Patel',
      role: 'developer',
      image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      order: 7
    },
    {
      _id: 8,
      name: 'Aditya Sharma',
      role: 'developer',
      image: 'https://images.unsplash.com/photo-1463453091185-61582044d556?w=400',
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      order: 8
    },
    {
      _id: 9,
      name: 'Ananya Gupta',
      role: 'designer',
      image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
      linkedin: 'https://linkedin.com',
      twitter: 'https://twitter.com',
      order: 9
    },
    {
      _id: 10,
      name: 'Riya Kapoor',
      role: 'designer',
      image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400',
      linkedin: 'https://linkedin.com',
      order: 10
    },
    {
      _id: 11,
      name: 'Sneha Reddy',
      role: 'content-writer',
      image: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=400',
      linkedin: 'https://linkedin.com',
      order: 11
    },
    {
      _id: 12,
      name: 'Kavya Nair',
      role: 'social-media-manager',
      image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400',
      linkedin: 'https://linkedin.com',
      twitter: 'https://twitter.com',
      order: 12
    },
  ];

  const roleFilters = [
    { id: 'all', label: 'All Members' },
    { id: 'faculty', label: 'Faculty Member', roles: ['faculty-incharge', 'faculty-member', 'hod', 'hos'] },
    { id: 'coordinator', label: 'Coordinator', roles: ['president', 'secretary', 'anchor', 'media-team', 'vice-president', 'event-coordinator', 'coordinator'] },
    { id: 'technical', label: 'Technical Team', roles: ['technical-lead', 'developer'] },
  ];

  // Sort helper — ROLE_ORDER ke hisaab se
  const sortByRole = (a, b) => getRoleOrder(a.role) - getRoleOrder(b.role);

  const getFilteredMembers = () => {
    if (selectedRole === 'all') {
      return [...members].sort(sortByRole);
    }

    const filter = roleFilters.find(f => f.id === selectedRole);
    if (filter?.roles) {
      return members.filter(m => filter.roles.includes(m.role)).sort(sortByRole);
    }

    return members.filter(m => m.role === selectedRole).sort(sortByRole);
  };

  const filteredMembers = getFilteredMembers();
  const searchedMembers = searchQuery
    ? filteredMembers.filter(m =>
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        getRoleDisplay(m.role).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : filteredMembers;

  // All known roles (for grouping/others)
  const knownRoles = ['faculty-incharge', 'faculty-member', 'hod', 'hos', 'president', 'secretary', 'anchor', 'media-team', 'vice-president', 'coordinator', 'event-coordinator', 'technical-lead', 'developer'];

  // Group members by role for better organization — sorted within each group
  const groupedMembers = {
    faculty: searchedMembers.filter(m => ['hos', 'hod', 'faculty-incharge', 'faculty-member'].includes(m.role)).sort(sortByRole),
    coordinators: searchedMembers.filter(m => ['president', 'secretary', 'anchor', 'media-team', 'vice-president', 'event-coordinator', 'coordinator'].includes(m.role)).sort(sortByRole),
    technical: searchedMembers.filter(m => ['technical-lead', 'developer'].includes(m.role)).sort(sortByRole),
    others: searchedMembers.filter(m => !knownRoles.includes(m.role)).sort(sortByRole),
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-black' : 'bg-white'
        }`}>
        <div className="text-center">
          <div className={`w-16 h-16 border-4 border-t-transparent rounded-full animate-spin mx-auto mb-4 ${theme === 'dark' ? 'border-neon-blue' : 'border-blue-600'
            }`}></div>
          <div className={`text-2xl font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
            }`}>Loading team members...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-black' : 'bg-white'}`}>
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 relative overflow-hidden">
        <div className={`absolute inset-0 ${theme === 'dark'
          ? 'bg-gradient-radial from-neon-blue/10 via-transparent to-transparent'
          : 'bg-gradient-radial from-blue-100/30 via-transparent to-transparent'
          }`}></div>

        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-3 mb-6">

            <h1 className={`text-6xl md:text-8xl font-heading font-bold animate-float ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
              }`}>
              Meet The Team
            </h1>
          </div>
          <p className={`text-xl md:text-2xl font-body max-w-3xl mx-auto ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
            }`}>
            The passionate individuals driving innovation and excellence
          </p>
        </div>
      </section>

      {/* Role Filter */}
      <section className="px-4 pb-8">
        <div className="max-w-7xl mx-auto">
          {/* Search Bar */}
          <div className="max-w-md mx-auto mb-8">
            <div className="relative">
              <Search className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`} size={20} />
              <input
                type="text"
                placeholder="Search members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-12 pr-4 py-3 rounded-xl border font-body transition-all duration-300 ${theme === 'dark'
                  ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan focus:ring-2 focus:ring-neon-cyan/20'
                  : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                  } focus:outline-none`}
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
            {roleFilters.map((filter) => (
              <button
                key={filter.id}
                onClick={() => setSelectedRole(filter.id)}
                className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-body font-medium transition-all duration-300 ${selectedRole === filter.id
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                  : theme === 'dark'
                    ? 'glass-effect text-gray-300 hover:text-white hover:bg-gray-800/50'
                    : 'bg-white border border-gray-200 text-gray-700 hover:text-gray-900 shadow-sm hover:shadow-md'
                  }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Members Grid - Organized by Role */}
      <section className="py-12 px-4">
        <div className="max-w-7xl mx-auto space-y-16">
          {selectedRole === 'all' ? (
            <>
              {/* Faculty Member */}
              {groupedMembers.faculty.length > 0 && (
                <div>
                  <h2 className={`text-4xl font-heading font-bold mb-8 text-center ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
                    }`}>
                    Faculty Member
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {groupedMembers.faculty.map((member) => (
                      <MemberCard key={member._id} member={member} getRoleDisplay={getRoleDisplay} theme={theme} />
                    ))}
                  </div>
                </div>
              )}

              {/* Coordinators */}
              {groupedMembers.coordinators.length > 0 && (
                <div>
                  <h2 className={`text-4xl font-heading font-bold mb-8 text-center ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
                    }`}>
                    Coordinator
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {groupedMembers.coordinators.map((member) => (
                      <MemberCard key={member._id} member={member} getRoleDisplay={getRoleDisplay} theme={theme} />
                    ))}
                  </div>
                </div>
              )}

              {/* Technical Team */}
              {groupedMembers.technical.length > 0 && (
                <div>
                  <h2 className={`text-4xl font-heading font-bold mb-8 text-center ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
                    }`}>
                    Technical Team
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {groupedMembers.technical.map((member) => (
                      <MemberCard key={member._id} member={member} getRoleDisplay={getRoleDisplay} theme={theme} />
                    ))}
                  </div>
                </div>
              )}

              {/* Other Members */}
              {groupedMembers.others.length > 0 && (
                <div>
                  <h2 className={`text-4xl font-heading font-bold mb-8 text-center ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
                    }`}>
                    Other Members
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {groupedMembers.others.map((member) => (
                      <MemberCard key={member._id} member={member} getRoleDisplay={getRoleDisplay} theme={theme} />
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {filteredMembers.map((member) => (
                <MemberCard key={member._id} member={member} getRoleDisplay={getRoleDisplay} theme={theme} />
              ))}
            </div>
          )}

          {filteredMembers.length === 0 && (
            <div className="text-center py-20">
              <p className={`text-xl font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                }`}>No members found with this role.</p>
            </div>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
};

const MemberCard = ({ member, getRoleDisplay, theme }) => {
  return (
    <div className={`member-card group relative overflow-hidden rounded-2xl aspect-[3/4] cursor-pointer border ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200 shadow-md hover:shadow-lg'
      }`}>
      {/* Member Image */}
      <LazyImage
        src={member.image || 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?w=400'}
        alt={member.name}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
      />

      {/* Gradient Overlay - Always visible on mobile, hover on desktop */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-transparent md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
        <div className="absolute bottom-0 left-0 right-0 p-6">
          {/* Name and Role */}
          <h3 className="text-2xl font-heading font-bold text-white mb-2">
            {member.name}
          </h3>
          <p className={`font-body text-sm mb-4 ${theme === 'dark' ? 'text-neon-cyan' : 'text-cyan-300'
            }`}>
            {getRoleDisplay(member.role)}
          </p>

          {/* Social Links */}
          <div className="flex items-center gap-3">
            {member.github && (
              <a
                href={member.github}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${theme === 'dark'
                  ? 'glass-effect hover:bg-neon-blue/20'
                  : 'bg-white/20 hover:bg-white/40'
                  }`}
                onClick={(e) => e.stopPropagation()}
              >
                <Github size={18} className="text-white" />
              </a>
            )}
            {member.linkedin && (
              <a
                href={member.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${theme === 'dark'
                  ? 'glass-effect hover:bg-neon-blue/20'
                  : 'bg-white/20 hover:bg-white/40'
                  }`}
                onClick={(e) => e.stopPropagation()}
              >
                <Linkedin size={18} className="text-white" />
              </a>
            )}
            {member.twitter && (
              <a
                href={member.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${theme === 'dark'
                  ? 'glass-effect hover:bg-neon-blue/20'
                  : 'bg-white/20 hover:bg-white/40'
                  }`}
                onClick={(e) => e.stopPropagation()}
              >
                <Twitter size={18} className="text-white" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Role Badge */}
      <div className="absolute top-4 right-4">
        <span className={`px-3 py-1 rounded-full text-xs font-mono ${theme === 'dark'
          ? 'glass-effect text-neon-purple'
          : 'bg-white/90 text-purple-700 border border-purple-200'
          }`}>
          {getRoleDisplay(member.role)}
        </span>
      </div>
    </div>
  );
};

export default Members;
