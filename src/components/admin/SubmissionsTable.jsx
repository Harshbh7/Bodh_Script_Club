import React from 'react';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  Trash2, 
  Download, 
  UserPlus 
} from 'lucide-react';

const SubmissionsTable = ({ 
  submissions, 
  theme, 
  onUpdateStatus, 
  onDelete, 
  onPromote, 
  onExport 
}) => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Join Requests
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Manage and review membership applications for Bodh Script Club.
          </p>
        </div>
        <button
          onClick={onExport}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-body font-semibold transition-all ${
            theme === 'dark'
              ? 'bg-neon-blue/10 text-neon-blue border border-neon-blue/30 hover:bg-neon-blue/20'
              : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
          }`}
        >
          <Download size={18} />
          Export CSV
        </button>
      </div>

      <div className={`overflow-hidden rounded-2xl border ${
        theme === 'dark' ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-gray-200'
      } shadow-sm`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}>
                <th className={`p-4 font-heading font-bold text-sm ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Student Info</th>
                <th className={`p-4 font-heading font-bold text-sm ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Reason to Join</th>
                <th className={`p-4 font-heading font-bold text-sm ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Status</th>
                <th className={`p-4 font-heading font-bold text-sm ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/10">
              {submissions.length > 0 ? (
                submissions.map((sub) => (
                  <tr key={sub.id} className={`transition-colors ${theme === 'dark' ? 'hover:bg-gray-800/30' : 'hover:bg-gray-50'}`}>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img 
                          src={sub.photo || 'https://via.placeholder.com/40'} 
                          alt={sub.name}
                          className="w-10 h-10 rounded-full object-cover border-2 border-gray-800/20"
                        />
                        <div>
                          <p className={`font-body font-bold text-sm ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{sub.name}</p>
                          <p className="text-xs text-gray-500 font-body">{sub.email}</p>
                          <p className="text-[10px] text-gray-400 font-mono uppercase mt-0.5">{sub.regNo} • {sub.course}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 max-w-xs">
                      <p className={`text-xs font-body line-clamp-2 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                        {sub.reasonToJoin || 'No reason provided'}
                      </p>
                    </td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider flex items-center gap-1 w-fit ${
                        sub.status === 'approved' 
                          ? 'bg-green-500/10 text-green-500' 
                          : sub.status === 'rejected' 
                            ? 'bg-red-500/10 text-red-500' 
                            : 'bg-yellow-500/10 text-yellow-500'
                      }`}>
                        {sub.status === 'approved' ? <CheckCircle size={12} /> : sub.status === 'rejected' ? <XCircle size={12} /> : <Clock size={12} />}
                        {sub.status}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {sub.status === 'pending' && (
                          <>
                            <button
                              onClick={() => onUpdateStatus(sub.id, 'approved')}
                              className={`p-2 rounded-lg transition-all ${
                                theme === 'dark' ? 'hover:bg-green-500/20 text-green-400' : 'hover:bg-green-50 text-green-600'
                              }`}
                              title="Approve"
                            >
                              <CheckCircle size={18} />
                            </button>
                            <button
                              onClick={() => onUpdateStatus(sub.id, 'rejected')}
                              className={`p-2 rounded-lg transition-all ${
                                theme === 'dark' ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-50 text-red-600'
                              }`}
                              title="Reject"
                            >
                              <XCircle size={18} />
                            </button>
                          </>
                        )}
                        {sub.status === 'approved' && (
                          <button
                            onClick={() => onPromote(sub)}
                            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-body font-bold transition-all ${
                              theme === 'dark' ? 'bg-neon-blue/10 text-neon-blue' : 'bg-blue-50 text-blue-700 text-blue-600'
                            }`}
                            title="Promote to Team Member"
                          >
                            <UserPlus size={14} />
                            Promote
                          </button>
                        )}
                        <button
                          onClick={() => onDelete(sub.id, 'submission', sub.name)}
                          className={`p-2 rounded-lg transition-all ${
                            theme === 'dark' ? 'hover:bg-red-500/20 text-gray-400 hover:text-red-400' : 'hover:bg-red-50 text-gray-500 hover:text-red-600'
                          }`}
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="p-12 text-center">
                    <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>No join requests found.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SubmissionsTable;
