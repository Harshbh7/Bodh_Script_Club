import React, { useState } from 'react';
import { Mail, Phone, Send, X, MessageSquare, AlertCircle } from 'lucide-react';

const NotificationModal = ({ 
  isOpen, 
  onClose, 
  event, 
  theme 
}) => {
  const [method, setMethod] = useState('email'); // 'email' or 'whatsapp'
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState(`Update regarding ${event?.title}`);

  if (!isOpen || !event) return null;

  const handleSend = () => {
    if (method === 'whatsapp') {
      const encodedMsg = encodeURIComponent(message);
      // In a real app, you'd loop through participants or use a bulk API
      // For now, we'll suggest the admin to use a broadcast list
      window.open(`https://wa.me/?text=${encodedMsg}`, '_blank');
    } else {
      // Logic for bulk email (e.g., mailto or backend API)
      const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      window.location.href = mailtoLink;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className={`w-full max-w-lg rounded-3xl overflow-hidden border shadow-2xl transition-all ${
        theme === 'dark' ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
      }`}>
        {/* Header */}
        <div className={`p-6 border-b flex items-center justify-between ${
          theme === 'dark' ? 'border-gray-800 bg-gray-800/50' : 'border-gray-100 bg-gray-50'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${theme === 'dark' ? 'bg-orange-500/10' : 'bg-orange-100'}`}>
              <Send className="text-orange-500" size={20} />
            </div>
            <div>
              <h3 className={`font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                Send Event Update
              </h3>
              <p className="text-[10px] text-gray-500 font-body uppercase tracking-widest">{event.title}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-500/10 rounded-full transition-colors">
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Method Selector */}
          <div className="flex gap-4 p-1 rounded-2xl bg-gray-500/5 border border-gray-500/10">
            <button 
              onClick={() => setMethod('email')}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-heading font-bold text-xs transition-all ${
                method === 'email' 
                  ? 'bg-blue-500 text-white shadow-lg' 
                  : (theme === 'dark' ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:bg-white')
              }`}
            >
              <Mail size={16} />
              Email Broadast
            </button>
            <button 
              onClick={() => setMethod('whatsapp')}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-heading font-bold text-xs transition-all ${
                method === 'whatsapp' 
                  ? 'bg-green-500 text-white shadow-lg' 
                  : (theme === 'dark' ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:bg-white')
              }`}
            >
              <MessageSquare size={16} />
              WhatsApp
            </button>
          </div>

          {method === 'email' && (
            <div>
              <label className={`block text-xs font-heading font-bold mb-2 uppercase tracking-widest ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'}`}>
                Email Subject
              </label>
              <input 
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border font-body text-sm outline-none transition-all ${
                  theme === 'dark' ? 'bg-gray-800 border-gray-700 text-white focus:border-blue-500' : 'bg-white border-gray-200 focus:border-blue-500'
                }`}
              />
            </div>
          )}

          <div>
            <label className={`block text-xs font-heading font-bold mb-2 uppercase tracking-widest ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'}`}>
              Message Content
            </label>
            <textarea 
              rows="5"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={method === 'email' ? "Dear participants, we have an update regarding..." : "Hello! This is an update from Bodh Script Club..."}
              className={`w-full px-4 py-3 rounded-xl border font-body text-sm outline-none transition-all resize-none ${
                theme === 'dark' ? 'bg-gray-800 border-gray-700 text-white focus:border-blue-500' : 'bg-white border-gray-200 focus:border-blue-500'
              }`}
            />
          </div>

          <div className={`p-4 rounded-2xl flex items-start gap-3 ${
            theme === 'dark' ? 'bg-blue-500/5 border border-blue-500/10' : 'bg-blue-50 border border-blue-100'
          }`}>
            <AlertCircle size={18} className="text-blue-500 mt-0.5 flex-shrink-0" />
            <p className="text-[10px] font-body text-gray-500 leading-relaxed">
              {method === 'email' 
                ? "Selecting 'Email' will open your default mail client. You can add the participants' emails in the 'BCC' field to protect their privacy."
                : "A WhatsApp link will be generated. You can share this message with your broadcast list or specific group."}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-800/10 flex gap-3">
          <button 
            onClick={onClose}
            className={`flex-1 py-3 rounded-xl font-heading font-bold text-xs uppercase tracking-wider transition-all ${
              theme === 'dark' ? 'bg-gray-800 text-gray-400 hover:bg-gray-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Cancel
          </button>
          <button 
            onClick={handleSend}
            disabled={!message}
            className={`flex-1 py-3 rounded-xl font-heading font-bold text-xs uppercase tracking-wider text-white transition-all disabled:opacity-50 ${
              method === 'email' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20' : 'bg-green-600 hover:bg-green-700 shadow-green-500/20'
            } shadow-lg`}
          >
            Generate Link
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationModal;
