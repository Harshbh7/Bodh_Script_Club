import React from 'react';
import { Plus, Edit, Trash2, Github, Linkedin, ExternalLink } from 'lucide-react';

const MembersTable = ({ 
  members, 
  theme, 
  onCreate, 
  onEdit, 
  onDelete 
}) => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Team Management
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Add or update club members, roles, and social profiles.
          </p>
        </div>
        <button
          onClick={() => onCreate('member')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-body font-bold transition-all ${
            theme === 'dark'
              ? 'bg-neon-blue text-white shadow-neon hover:shadow-neon-lg'
              : 'bg-blue-600 text-white shadow-lg hover:bg-blue-700'
          }`}
        >
          <Plus size={20} />
          Add Member
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {members.length > 0 ? (
          members.map((member) => (
            <div 
              key={member._id} 
              className={`rounded-2xl p-5 border transition-all hover:translate-y-[-4px] ${
                theme === 'dark' 
                  ? 'bg-gray-900/50 border-gray-800' 
                  : 'bg-white border-gray-200'
              } shadow-sm`}
            >
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-4">
                  <img 
                    src={member.image || 'https://via.placeholder.com/150'} 
                    alt={member.name}
                    className={`w-24 h-24 rounded-2xl object-cover border-4 ${
                      theme === 'dark' ? 'border-gray-800' : 'border-gray-50'
                    } shadow-md`}
                  />
                </div>
                <h3 className={`text-lg font-heading font-bold mb-1 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {member.name}
                </h3>
                <p className={`text-xs font-body font-semibold uppercase tracking-wider mb-3 ${
                  theme === 'dark' ? 'text-neon-cyan' : 'text-blue-600'
                }`}>
                  {(() => {
                    const roleMap = {
                      'faculty-incharge': 'Faculty',
                      'faculty-member': 'Faculty',
                      'hod': 'HOD',
                      'hos': 'HOS',
                      'president': 'President',
                      'secretary': 'Secretary',
                      'anchor': 'Anchor',
                      'media-team': 'Media Team',
                      'vice-president': 'Vice President'
                    };
                    if (member.role === 'other') return member.customRole;
                    return roleMap[member.role] || member.role?.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
                  })()}
                </p>

                <div className="flex items-center gap-2 mb-4">
                  {member.github && (
                    <a href={member.github} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-gray-500/10 hover:bg-gray-500/20 text-gray-500 transition-all">
                      <Github size={16} />
                    </a>
                  )}
                  {member.linkedin && (
                    <a href={member.linkedin} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition-all">
                      <Linkedin size={16} />
                    </a>
                  )}
                  {member.portfolio && (
                    <a href={member.portfolio} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-500 transition-all">
                      <ExternalLink size={16} />
                    </a>
                  )}
                </div>

                <div className="w-full grid grid-cols-2 gap-2 mt-2">
                  <button
                    onClick={() => onEdit(member, 'member')}
                    className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-heading font-bold uppercase transition-all ${
                      theme === 'dark' ? 'bg-gray-800 text-white hover:bg-gray-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <Edit size={14} />
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(member._id || member.id, 'member', member.name)}
                    className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-heading font-bold uppercase transition-all ${
                      theme === 'dark' ? 'bg-red-500/10 text-red-400 border border-red-500/30' : 'bg-red-50 text-red-600 border border-red-200'
                    }`}
                  >
                    <Trash2 size={14} />
                    Del
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <Users size={48} className="mx-auto text-gray-500 mb-4 opacity-20" />
            <p className="text-gray-500 font-body">No members found.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MembersTable;
