import React from 'react';
import { 
  CheckCircle, 
  XCircle, 
  Trash2, 
  MessageSquare, 
  Quote 
} from 'lucide-react';

const TestimonialsTable = ({ 
  testimonials, 
  theme, 
  onUpdateStatus, 
  onDelete 
}) => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Testimonials
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Review and manage student feedback to display on the public website.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {testimonials.length > 0 ? (
          testimonials.map((test) => (
            <div 
              key={test.id} 
              className={`rounded-2xl p-6 border transition-all ${
                theme === 'dark' 
                  ? 'bg-gray-900/50 border-gray-800 hover:bg-gray-800/40' 
                  : 'bg-white border-gray-200 hover:shadow-md'
              }`}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl scale-75 ${
                    theme === 'dark' ? 'bg-neon-purple/10' : 'bg-purple-100'
                  }`}>
                    <Quote className={theme === 'dark' ? 'text-neon-purple' : 'text-purple-600'} />
                  </div>
                  <div>
                    <h3 className={`font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                      {test.name}
                    </h3>
                    <p className="text-xs text-gray-500 font-body uppercase tracking-wider">{test.course || 'Bodh Script Member'}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider flex items-center gap-1 ${
                  test.status === 'approved' 
                    ? 'bg-green-500/10 text-green-500' 
                    : test.status === 'rejected' 
                      ? 'bg-red-500/10 text-red-500' 
                      : 'bg-yellow-500/10 text-yellow-500'
                }`}>
                  {test.status}
                </span>
              </div>

              <p className={`text-sm font-body italic mb-6 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                "{test.message}"
              </p>

              <div className="flex items-center justify-between pt-4 border-t border-gray-800/10">
                <span className="text-[10px] text-gray-500 font-body italic">
                  Submitted on: {new Date(test.createdAt || test.registeredAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  {test.status !== 'approved' && (
                    <button
                      onClick={() => onUpdateStatus(test.id, 'approved')}
                      className={`p-2 rounded-lg transition-all ${
                        theme === 'dark' ? 'hover:bg-green-500/10 text-green-500' : 'hover:bg-green-50 text-green-600'
                      }`}
                      title="Approve"
                    >
                      <CheckCircle size={18} />
                    </button>
                  )}
                  {test.status !== 'rejected' && (
                    <button
                      onClick={() => onUpdateStatus(test.id, 'rejected')}
                      className={`p-2 rounded-lg transition-all ${
                        theme === 'dark' ? 'hover:bg-red-500/10 text-red-500' : 'hover:bg-red-50 text-red-600'
                      }`}
                      title="Reject"
                    >
                      <XCircle size={18} />
                    </button>
                  )}
                  <button
                    onClick={() => onDelete(test.id, test.name)}
                    className={`p-2 rounded-lg transition-all ${
                      theme === 'dark' ? 'hover:bg-gray-800 text-gray-500 hover:text-red-400' : 'hover:bg-gray-100 text-gray-400 hover:text-red-600'
                    }`}
                    title="Delete"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <MessageSquare size={48} className="mx-auto text-gray-500 mb-4 opacity-20" />
            <p className="text-gray-500 font-body">No testimonials found.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TestimonialsTable;
