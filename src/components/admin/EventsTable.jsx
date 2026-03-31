import React from 'react';
import { 
  Plus, 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  Edit, 
  Trash2, 
  Eye, 
  Mail, 
  FileText 
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const EventsTable = ({ 
  events, 
  theme, 
  onCreate, 
  onEdit, 
  onDelete, 
  onViewRegistrations,
  onNotify,
  onGenerateCertificates
}) => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Event Management
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Create, edit, and monitor all club events and workshops.
          </p>
        </div>
        <button
          onClick={() => onCreate('event')}
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-body font-bold transition-all ${
            theme === 'dark'
              ? 'bg-neon-blue text-white shadow-neon hover:shadow-neon-lg'
              : 'bg-blue-600 text-white shadow-lg hover:bg-blue-700'
          }`}
        >
          <Plus size={20} />
          Create Event
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {events.length > 0 ? (
          events.map((event) => (
            <div 
              key={event._id} 
              className={`flex flex-col h-full rounded-2xl overflow-hidden border transition-all hover:scale-[1.02] ${
                theme === 'dark' 
                  ? 'bg-gray-900/50 border-gray-800' 
                  : 'bg-white border-gray-200'
              } shadow-sm group`}
            >
              {/* Event Image */}
              <div className="relative h-48 w-full shrink-0 overflow-hidden border-b border-gray-100 dark:border-gray-800">
                <img 
                  src={event.image || 'https://via.placeholder.com/400x200'} 
                  alt={event.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute top-3 left-3">
                  <span className={`px-2 py-1 rounded-lg text-[10px] font-heading font-bold uppercase tracking-wider ${
                    event.status === 'upcoming' 
                      ? 'bg-green-500 text-white' 
                      : event.status === 'completed' 
                        ? 'bg-blue-500 text-white' 
                        : 'bg-red-500 text-white'
                  }`}>
                    {event.status}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="p-5 flex flex-col flex-1">
                <h3 className={`text-lg font-heading font-bold mb-3 line-clamp-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                  {event.title}
                </h3>
                
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 text-xs font-body text-gray-500">
                      <Calendar size={14} className="text-blue-500" />
                      {new Date(event.date).toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-body text-gray-500">
                      <MapPin size={14} className="text-red-500" />
                      <span className="truncate">{event.location || event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-body text-gray-500">
                      <Users size={14} className="text-purple-500" />
                      {event.registrationCount || 0} Registrations
                    </div>
                  </div>

                  {event.slug && (
                    <div className="flex-shrink-0 p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm">
                      <QRCodeSVG 
                        value={`${window.location.origin}/events/${event.slug}`} 
                        size={56}
                      />
                    </div>
                  )}
                </div>

                {/* Automation Buttons */}
                <div className="mt-auto pt-4 flex gap-2 mb-3">
                  <button 
                    onClick={() => onNotify(event)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-heading font-bold uppercase tracking-wider transition-all ${
                      theme === 'dark' ? 'bg-orange-500/10 text-orange-500 border border-orange-500/30 hover:bg-orange-500/20' : 'bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100'
                    }`}
                  >
                    <Mail size={12} />
                    Notify
                  </button>
                  <button 
                    onClick={() => onGenerateCertificates(event)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-heading font-bold uppercase tracking-wider transition-all ${
                      theme === 'dark' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20' : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100'
                    }`}
                  >
                    <FileText size={12} />
                    Certs
                  </button>
                </div>

                {/* Main Actions */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => onViewRegistrations(event)}
                    className={`flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[10px] font-heading font-bold uppercase transition-all ${
                      theme === 'dark' ? 'bg-neon-blue/10 text-neon-blue border border-neon-blue/30' : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                    }`}
                  >
                    <Users size={12} />
                    View
                  </button>
                  <button
                    onClick={() => onEdit(event, 'event')}
                    className={`flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[10px] font-heading font-bold uppercase transition-all ${
                      theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <Edit size={12} />
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(event._id, 'event', event.title)}
                    className={`flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[10px] font-heading font-bold uppercase transition-all ${
                      theme === 'dark' ? 'bg-red-500/10 text-red-400 border border-red-500/30' : 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100'
                    }`}
                  >
                    <Trash2 size={12} />
                    Del
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <Calendar size={48} className="mx-auto text-gray-500 mb-4 opacity-20" />
            <p className="text-gray-500 font-body">No events found.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default EventsTable;
