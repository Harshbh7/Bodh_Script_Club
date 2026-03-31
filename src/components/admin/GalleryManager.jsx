import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Upload, 
  Image, 
  X, 
  Link as LinkIcon 
} from 'lucide-react';

const GalleryManager = ({ 
  events, 
  theme, 
  onAddImage, 
  onDeleteImage 
}) => {
  const [uploadingImage, setUploadingImage] = useState(false);

  // Flatten all gallery images from all events
  const allGalleryImages = events.flatMap(event => 
    (event.gallery || []).map(img => ({ ...img, eventId: event._id, eventTitle: event.title }))
  ).sort((a, b) => new Date(b.uploadedAt || b.registeredAt) - new Date(a.uploadedAt || a.registeredAt));

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Gallery Management
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Monitor and manage all images from club events and workshops.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {allGalleryImages.length > 0 ? (
          allGalleryImages.map((img, index) => (
            <div 
              key={`${img.eventId}-${index}`} 
              className={`relative group aspect-square rounded-2xl overflow-hidden border ${
                theme === 'dark' ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-gray-200'
              } shadow-sm transition-all hover:shadow-lg`}
            >
              <img 
                src={img.url} 
                alt={img.caption || 'Gallery Image'}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                <p className="text-[10px] text-white font-heading font-bold uppercase truncate mb-0.5">{img.eventTitle}</p>
                <p className="text-[9px] text-gray-300 font-body italic truncate mb-2">{img.caption || 'No caption'}</p>
                <button
                  onClick={() => onDeleteImage(img.eventId, img.id || index)}
                  className="w-full py-1.5 rounded-lg bg-red-500 text-white text-[10px] font-heading font-bold uppercase tracking-wider hover:bg-red-600 transition-colors flex items-center justify-center gap-1"
                >
                  <Trash2 size={10} />
                  Delete
                </button>
              </div>

              {/* Event Badge */}
              <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/50 text-[8px] text-white font-heading font-bold uppercase tracking-widest backdrop-blur-sm">
                {img.eventTitle?.substring(0, 10)}...
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full border-2 border-dashed border-gray-800/10 rounded-2xl py-20 text-center">
            <Image size={48} className="mx-auto text-gray-500 mb-4 opacity-20" />
            <p className="text-gray-500 font-body">No gallery images found.</p>
            <p className="text-xs text-gray-400 font-body mt-1">Upload images to events to see them here.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default GalleryManager;
