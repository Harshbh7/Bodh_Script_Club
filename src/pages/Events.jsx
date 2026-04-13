import { useEffect, useState } from 'react';
import { Calendar, MapPin, Clock, Users, CheckCircle, X, Award, Search, Loader2, Download } from 'lucide-react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import Footer from '../components/Footer';
import LazyImage from '../components/LazyImage';
import { eventsAPI, certificatesAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fetchWithCache, cache } from '../utils/cache';

const Events = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [registrationData, setRegistrationData] = useState({
    name: '',
    registrationNo: '',
    phoneNumber: '',
    whatsappNumber: '',
    sameAsPhone: false,
    section: '',
    department: '',
    year: '',
    course: '',
    // Team fields for hackathons
    teamName: '',
    teamMembers: []
  });
  const [submitting, setSubmitting] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);

  // Verification States
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyCertNo, setVerifyCertNo] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResults, setVerifyResults] = useState([]);
  const [verifyError, setVerifyError] = useState('');

  const { isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    fetchEvents();
  }, []);

  // Auto-open registration modal if redirected from login/signup
  useEffect(() => {
    if (isAuthenticated && location.state?.eventId && events.length > 0) {
      const event = events.find(e => e._id === location.state.eventId);
      if (event) {
        setSelectedEvent(event);
        setShowRegistrationModal(true);
        // Clear the state
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [isAuthenticated, location.state, events, navigate, location.pathname]);

  const fetchEvents = async () => {
    try {
      const { data, fromCache } = await fetchWithCache('events-list', () => eventsAPI.getAll(), 10 * 60 * 1000);

      if (fromCache) {
        console.log('Showing cached events, fetching update in background...');
      }

      if (Array.isArray(data)) {
        setEvents(data);
      } else {
        console.error('Events data is not an array:', data);
        setEvents([]);
      }
    } catch (error) {
      console.error('Error fetching events:', error);
      const cachedStr = localStorage.getItem('bsc_cache_events-list');
      if (cachedStr) {
        try {
          const cached = JSON.parse(cachedStr).data;
          if (Array.isArray(cached)) setEvents(cached);
        } catch {}
      }
      setEvents(prev => prev.length ? prev : []);
    } finally {
      setLoading(false);
    }
  };

  const upcomingEvents = Array.isArray(events) ? events.filter(e => !e.status || e.status === 'upcoming') : [];
  const previousEvents = Array.isArray(events) ? events.filter(e => e.status === 'completed') : [];

  const handleRegisterClick = (event) => {
    // Allow registration without authentication
    setSelectedEvent(event);
    setShowRegistrationModal(true);
    setRegistrationSuccess(false);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === 'checkbox' && name === 'sameAsPhone') {
      setRegistrationData(prev => ({
        ...prev,
        sameAsPhone: checked,
        whatsappNumber: checked ? prev.phoneNumber : ''
      }));
    } else {
      setRegistrationData(prev => ({
        ...prev,
        [name]: value,
        ...(name === 'phoneNumber' && prev.sameAsPhone ? { whatsappNumber: value } : {})
      }));
    }
  };

  const addTeamMember = () => {
    const maxSize = selectedEvent?.teamSettings?.maxTeamSize || 4;
    if (registrationData.teamMembers.length >= maxSize - 1) {
      alert(`Maximum ${maxSize} members allowed (including you)`);
      return;
    }

    setRegistrationData(prev => ({
      ...prev,
      teamMembers: [...prev.teamMembers, { name: '', registrationNo: '', phoneNumber: '', course: '' }]
    }));
  };

  const removeTeamMember = (index) => {
    setRegistrationData(prev => ({
      ...prev,
      teamMembers: prev.teamMembers.filter((_, i) => i !== index)
    }));
  };

  const updateTeamMember = (index, field, value) => {
    setRegistrationData(prev => ({
      ...prev,
      teamMembers: prev.teamMembers.map((member, i) =>
        i === index ? { ...member, [field]: value } : member
      )
    }));
  };

  const handleSubmitRegistration = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const { sameAsPhone, ...dataToSubmit } = registrationData;

      console.log('📝 Submitting registration for event:', selectedEvent.slug || selectedEvent._id);
      console.log('📝 Registration data:', dataToSubmit);

      // For hackathons, validate team requirements
      if (selectedEvent.eventType === 'hackathon') {
        const minSize = selectedEvent.teamSettings?.minTeamSize || 1;
        const maxSize = selectedEvent.teamSettings?.maxTeamSize || 4;
        const teamSize = dataToSubmit.teamMembers.length + 1; // +1 for the leader

        if (teamSize < minSize || teamSize > maxSize) {
          alert(`Team must have between ${minSize} and ${maxSize} members (including you)`);
          setSubmitting(false);
          return;
        }

        // Mark as team registration
        dataToSubmit.isTeamRegistration = true;
      }

      // Use slug if available, otherwise use _id
      const eventIdentifier = selectedEvent.slug || selectedEvent._id;
      console.log('🔑 Using event identifier:', eventIdentifier);

      // Register for event (backend will check for duplicates by registration number)
      const response = await eventsAPI.register(eventIdentifier, dataToSubmit);
      console.log('✅ Registration successful:', response.data);

      setRegistrationSuccess(true);

      cache.remove('events-list');
      cache.remove(`event-${selectedEvent.slug || selectedEvent._id}`);

      // Reset form after 2 seconds and close modal
      setTimeout(() => {
        setShowRegistrationModal(false);
        setRegistrationData({
          name: '',
          registrationNo: '',
          phoneNumber: '',
          whatsappNumber: '',
          sameAsPhone: false,
          section: '',
          department: '',
          year: '',
          course: '',
          teamName: '',
          teamMembers: []
        });
        setRegistrationSuccess(false);
      }, 2000);
    } catch (error) {
      console.error('❌ Registration error:', error);
      console.error('❌ Error response:', error.response?.data);

      const errorMessage = error.response?.data?.message ||
        error.message ||
        'Registration failed. Please try again.';

      // Show more detailed error message
      if (error.response?.data?.missingFields) {
        alert(`Please fill in all required fields: ${error.response.data.missingFields.join(', ')}`);
      } else if (error.response?.data?.error === 'DUPLICATE_REGISTRATION') {
        alert('You have already registered for this event with this registration number.');
      } else {
        alert(errorMessage);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCertificate = async (e) => {
    e.preventDefault();
    if (!verifyCertNo.trim()) return;

    setVerifying(true);
    setVerifyError('');
    setVerifyResults([]);

    try {
      const response = await certificatesAPI.verify(verifyCertNo);
      if (response.data.valid) {
        setVerifyResults(response.data.certificates || [response.data.certificate]);
      }
    } catch (error) {
      setVerifyError(error.response?.data?.message || 'Registration number not found. Please check your registration number.');
    } finally {
      setVerifying(false);
    }
  };

  const EventCard = ({ event, showRegisterButton }) => {
    const [imageLoaded, setImageLoaded] = useState(false);

    return (
      <Link
        to={`/events/${event.slug || event._id}`}
        className={`rounded-2xl overflow-hidden border card-hover group block ${theme === 'dark'
            ? 'glass-effect border-gray-800'
            : 'bg-white border-gray-200 shadow-md hover:shadow-lg'
          }`}
      >
        <div className={`relative h-56 overflow-hidden ${theme === 'dark' ? 'bg-gray-900' : 'bg-gray-100'
          }`}>
          {/* Skeleton Loader */}
          {!imageLoaded && (
            <div className={`absolute inset-0 animate-pulse bg-gradient-to-r bg-[length:200%_100%] ${theme === 'dark'
                ? 'from-gray-800 via-gray-700 to-gray-800'
                : 'from-gray-200 via-gray-300 to-gray-200'
              }`}>
              <div className="absolute inset-0 flex items-center justify-center">
                <Calendar size={48} className={theme === 'dark' ? 'text-gray-600' : 'text-gray-400'} />
              </div>
            </div>
          )}

          <LazyImage
            src={event.image || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=600&q=80'}
            alt={event.title}
            className={`w-full h-full object-contain group-hover:scale-105 transition-all duration-500 ${theme === 'dark' ? 'bg-gray-900' : 'bg-gray-100'
              } ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setImageLoaded(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent pointer-events-none"></div>

          <div className="absolute bottom-4 left-4 right-4">
            <h3 className="text-2xl font-heading font-bold text-white mb-2 drop-shadow-lg">{event.title}</h3>
          </div>
        </div>

        <div className="p-6">
          <p className={`font-body mb-6 line-clamp-3 ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'
            }`}>
            {event.shortDescription || event.description?.substring(0, 150) || 'No description available'}
          </p>

          <div className="space-y-3 mb-6">
            <div className={`flex items-center gap-3 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
              }`}>
              <Calendar size={18} className={theme === 'dark' ? 'text-neon-cyan' : 'text-blue-600'} />
              <span className="font-body text-sm">{new Date(event.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>
            {event.time && (
              <div className={`flex items-center gap-3 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                }`}>
                <Clock size={18} className={theme === 'dark' ? 'text-neon-purple' : 'text-purple-600'} />
                <span className="font-body text-sm">{event.time}</span>
              </div>
            )}
            {event.location && (
              <div className={`flex items-center gap-3 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                }`}>
                <MapPin size={18} className={theme === 'dark' ? 'text-neon-pink' : 'text-pink-600'} />
                <span className="font-body text-sm">{event.location}</span>
              </div>
            )}
            {event.maxAttendees && (
              <div className={`flex items-center gap-3 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                }`}>
                <Users size={18} className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
                <span className="font-body text-sm">Max: {event.maxAttendees} attendees</span>
              </div>
            )}
          </div>

          {event.tags && event.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              {event.tags.map((tag, idx) => (
                <span key={idx} className={`px-3 py-1 rounded-full text-xs font-mono ${theme === 'dark'
                    ? 'bg-neon-blue/10 border border-neon-blue/30 text-neon-cyan'
                    : 'bg-blue-100 border border-blue-300 text-blue-700'
                  }`}>
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </Link>
    );
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-black' : 'bg-white'
        }`}>
        <div className="text-center">
          <div className={`w-16 h-16 border-4 border-t-transparent rounded-full animate-spin mx-auto mb-4 ${theme === 'dark' ? 'border-neon-blue' : 'border-blue-600'
            }`}></div>
          <div className={`text-2xl font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
            }`}>Loading events...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-black' : 'bg-white'}`}>
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 relative overflow-hidden flex items-center min-h-[50vh]">
        <div className={`absolute inset-0 ${theme === 'dark'
            ? 'bg-gradient-radial from-neon-blue/10 via-transparent to-transparent'
            : 'bg-gradient-radial from-blue-100/30 via-transparent to-transparent'
          }`}></div>
        
        <div className="max-w-7xl mx-auto w-full text-center relative z-10">
          <div className="flex flex-col items-center gap-6">
            <h1 className={`text-5xl sm:text-6xl md:text-8xl font-heading font-bold animate-float ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
              }`}>
              Events
            </h1>
            
            <button 
              onClick={() => {
                setVerifyCertNo('');
                setVerifyResults([]);
                setVerifyError('');
                setShowVerifyModal(true);
              }}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-heading font-bold text-sm transition-all shadow-lg hover:scale-105 active:scale-95 ${
                theme === 'dark' ? 'bg-neon-purple text-white shadow-neon-purple/20' : 'bg-purple-600 text-white shadow-lg'
              }`}
            >
              <Award size={20} />
              <span>Verify Certificate</span>
            </button>

            <p className={`text-lg md:text-2xl font-body max-w-3xl mx-auto ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
              }`}>
              Join us for exciting workshops, hackathons, and tech talks
            </p>
          </div>
        </div>
      </section>

      {/* No Events Message */}
      {!loading && events.length === 0 && (
        <section className="py-20 px-4">
          <div className="max-w-2xl mx-auto text-center">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 ${theme === 'dark'
                ? 'bg-gradient-to-br from-neon-blue/20 to-neon-purple/20'
                : 'bg-gradient-to-br from-blue-100 to-purple-100'
              }`}>
              <Calendar size={48} className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
            </div>
            <h2 className={`text-3xl font-heading font-bold mb-4 ${theme === 'dark' ? 'text-white' : 'text-gray-900'
              }`}>
              No Events Available
            </h2>
            <p className={`font-body mb-8 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
              }`}>
              We're currently planning exciting events. Check back soon!
            </p>
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <section className="py-20 px-4">
          <div className="max-w-7xl mx-auto">
            <h2 className={`text-5xl md:text-6xl font-heading font-bold mb-12 ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
              }`}>
              Upcoming Events
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {upcomingEvents.map(event => (
                <EventCard key={event._id} event={event} showRegisterButton={true} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Previous Events */}
      {previousEvents.length > 0 && (
        <section className={`py-20 px-4 ${theme === 'dark'
            ? 'bg-gradient-to-b from-transparent via-neon-purple/5 to-transparent'
            : 'bg-gradient-to-b from-transparent via-purple-50 to-transparent'
          }`}>
          <div className="max-w-7xl mx-auto">
            <h2 className={`text-5xl md:text-6xl font-heading font-bold mb-12 ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
              }`}>
              Previous Events
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {previousEvents.map(event => (
                <EventCard key={event._id} event={event} showRegisterButton={false} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Registration Modal */}
      {showRegistrationModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fadeIn">
          <div className="glass-effect rounded-2xl sm:rounded-3xl border border-gray-800 max-w-lg w-full my-4 sm:my-8 max-h-[95vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex-shrink-0 bg-black/50 backdrop-blur-md border-b border-gray-800 p-4 sm:p-6 flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-heading font-bold gradient-text">
                {registrationSuccess ? 'Success!' : 'Event Registration'}
              </h2>
              <button
                onClick={() => setShowRegistrationModal(false)}
                className="p-2 hover:bg-gray-800 rounded-lg transition-colors flex-shrink-0"
              >
                <X size={20} className="text-gray-400" />
              </button>
            </div>

            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {registrationSuccess ? (
                <div className="text-center py-8">
                  <CheckCircle size={64} className="text-neon-green mx-auto mb-4" />
                  <h3 className="text-xl font-heading font-bold text-white mb-2">
                    You're Registered!
                  </h3>
                  <p className="text-gray-400 font-body text-sm">
                    We'll send you event details via email.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-4 p-3 sm:p-4 rounded-xl bg-neon-blue/10 border border-neon-blue/30">
                    <h3 className="text-base sm:text-lg font-heading font-bold text-white mb-1">
                      {selectedEvent?.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-400 font-body">
                      {new Date(selectedEvent?.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                  </div>

                  <form onSubmit={handleSubmitRegistration} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Full Name *</label>
                        <input
                          type="text"
                          name="name"
                          value={registrationData.name}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                          placeholder="Enter your full name"
                        />
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Registration No. *</label>
                        <input
                          type="text"
                          name="registrationNo"
                          value={registrationData.registrationNo}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                          placeholder="e.g., 12345678"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Phone Number *</label>
                      <input
                        type="tel"
                        name="phoneNumber"
                        value={registrationData.phoneNumber}
                        onChange={handleInputChange}
                        required
                        className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                        placeholder="+91 XXXXX XXXXX"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="sameAsPhone"
                        id="sameAsPhone"
                        checked={registrationData.sameAsPhone}
                        onChange={handleInputChange}
                        className="w-4 h-4 accent-neon-blue"
                      />
                      <label htmlFor="sameAsPhone" className="text-xs sm:text-sm font-body text-gray-400 cursor-pointer">
                        WhatsApp number is same as phone number
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">WhatsApp Number *</label>
                      <input
                        type="tel"
                        name="whatsappNumber"
                        value={registrationData.whatsappNumber}
                        onChange={handleInputChange}
                        required
                        disabled={registrationData.sameAsPhone}
                        className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        placeholder="+91 XXXXX XXXXX"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Course *</label>
                        <input
                          type="text"
                          name="course"
                          value={registrationData.course}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                          placeholder="B.Tech"
                        />
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Section *</label>
                        <input
                          type="text"
                          name="section"
                          value={registrationData.section}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                          placeholder="A"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Department *</label>
                        <input
                          type="text"
                          name="department"
                          value={registrationData.department}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                          placeholder="CSE"
                        />
                      </div>

                      <div>
                        <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Year *</label>
                        <select
                          name="year"
                          value={registrationData.year}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-blue focus:outline-none transition-colors"
                        >
                          <option value="">Select</option>
                          <option value="1st">1st Year</option>
                          <option value="2nd">2nd Year</option>
                          <option value="3rd">3rd Year</option>
                          <option value="4th">4th Year</option>
                        </select>
                      </div>
                    </div>

                    {/* Team Registration for Hackathons */}
                    {selectedEvent?.eventType === 'hackathon' && (
                      <div className="border-t border-gray-700 pt-4 mt-2">
                        <div className="mb-3 p-3 rounded-lg bg-neon-purple/10 border border-neon-purple/30">
                          <h4 className="text-sm font-heading font-bold text-neon-purple mb-1">
                            Team Registration
                          </h4>
                          <p className="text-xs text-gray-400">
                            Team size: {selectedEvent.teamSettings?.minTeamSize || 1} - {selectedEvent.teamSettings?.maxTeamSize || 4} members (including you)
                          </p>
                        </div>

                        <div className="mb-3">
                          <label className="block text-xs sm:text-sm font-body text-gray-400 mb-1.5">Team Name *</label>
                          <input
                            type="text"
                            name="teamName"
                            value={registrationData.teamName}
                            onChange={handleInputChange}
                            required
                            className="w-full px-3 py-2 sm:px-4 sm:py-2.5 text-sm bg-black/50 border border-gray-700 rounded-lg text-white font-body focus:border-neon-purple focus:outline-none transition-colors"
                            placeholder="Enter your team name"
                          />
                        </div>

                        <div className="mb-3">
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs sm:text-sm font-body text-gray-400">
                              Team Members ({registrationData.teamMembers.length + 1}/{selectedEvent.teamSettings?.maxTeamSize || 4})
                            </label>
                            {registrationData.teamMembers.length < (selectedEvent.teamSettings?.maxTeamSize || 4) - 1 && (
                              <button
                                type="button"
                                onClick={addTeamMember}
                                className="text-xs px-3 py-1 bg-neon-purple/20 text-neon-purple border border-neon-purple/30 rounded-lg hover:bg-neon-purple/30 transition-colors"
                              >
                                + Add Member
                              </button>
                            )}
                          </div>

                          {/* Team Leader (You) */}
                          <div className="mb-2 p-3 rounded-lg bg-neon-cyan/5 border border-neon-cyan/20">
                            <p className="text-xs text-neon-cyan font-semibold mb-1">Team Leader (You)</p>
                            <p className="text-xs text-gray-400">{registrationData.name || 'Your name'} - {registrationData.registrationNo || 'Your reg. no.'}</p>
                          </div>

                          {/* Additional Team Members */}
                          {registrationData.teamMembers.map((member, index) => (
                            <div key={index} className="mb-3 p-3 rounded-lg bg-gray-900/50 border border-gray-700">
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-xs font-semibold text-gray-300">Member {index + 2}</p>
                                <button
                                  type="button"
                                  onClick={() => removeTeamMember(index)}
                                  className="text-xs text-red-400 hover:text-red-300"
                                >
                                  Remove
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={member.name}
                                  onChange={(e) => updateTeamMember(index, 'name', e.target.value)}
                                  required
                                  className="px-2 py-1.5 text-xs bg-black/50 border border-gray-700 rounded text-white focus:border-neon-purple focus:outline-none"
                                  placeholder="Name *"
                                />
                                <input
                                  type="text"
                                  value={member.registrationNo}
                                  onChange={(e) => updateTeamMember(index, 'registrationNo', e.target.value)}
                                  required
                                  className="px-2 py-1.5 text-xs bg-black/50 border border-gray-700 rounded text-white focus:border-neon-purple focus:outline-none"
                                  placeholder="Reg. No. *"
                                />
                                <input
                                  type="tel"
                                  value={member.phoneNumber}
                                  onChange={(e) => updateTeamMember(index, 'phoneNumber', e.target.value)}
                                  required
                                  className="px-2 py-1.5 text-xs bg-black/50 border border-gray-700 rounded text-white focus:border-neon-purple focus:outline-none"
                                  placeholder="Phone *"
                                />
                                <input
                                  type="text"
                                  value={member.course}
                                  onChange={(e) => updateTeamMember(index, 'course', e.target.value)}
                                  required
                                  className="px-2 py-1.5 text-xs bg-black/50 border border-gray-700 rounded text-white focus:border-neon-purple focus:outline-none"
                                  placeholder="Course *"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink rounded-lg font-body font-semibold text-sm sm:text-base hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-neon-blue/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                      {submitting ? 'Submitting...' : 'Submit Registration'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verify Certificate Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`rounded-3xl border w-full max-w-2xl max-h-[95vh] flex flex-col overflow-hidden ${theme === 'dark' ? 'bg-gray-900/90 border-gray-800' : 'bg-white border-gray-200 shadow-2xl'}`}>
            <div className="flex items-center justify-between p-6 border-b border-gray-800/10 dark:border-gray-800 flex-shrink-0">
              <h2 className={`text-2xl font-heading font-bold flex items-center gap-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                <Award className={theme === 'dark' ? 'text-neon-purple' : 'text-purple-600'} />
                Verify Certificate
              </h2>
              <button onClick={() => setShowVerifyModal(false)} className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}>
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form onSubmit={handleVerifyCertificate} className="flex gap-2 mb-6">
                <input 
                  type="text" 
                  value={verifyCertNo}
                  onChange={(e) => setVerifyCertNo(e.target.value)}
                  placeholder="Enter Registration Number (e.g., 2021001)"
                  required
                  className={`flex-1 px-4 py-3 rounded-xl border focus:outline-none transition-colors ${
                    theme === 'dark' ? 'bg-black/50 border-gray-700 text-white focus:border-neon-purple' : 'bg-gray-50 border-gray-300 text-gray-900 focus:border-purple-500'
                  }`}
                />
                <button 
                  type="submit" 
                  disabled={verifying || !verifyCertNo}
                  className={`px-6 rounded-xl font-heading font-bold transition-all disabled:opacity-50 ${
                    theme === 'dark' ? 'bg-neon-purple text-white shadow-neon-purple hover:bg-purple-600' : 'bg-purple-600 text-white shadow-lg hover:bg-purple-700'
                  }`}
                >
                  {verifying ? <Loader2 className="animate-spin" size={20} /> : <Search size={20} />}
                </button>
              </form>

              {verifyError && (
                <div className={`p-4 rounded-xl text-center font-body text-sm ${theme === 'dark' ? 'bg-red-500/10 border border-red-500/20 text-red-400' : 'bg-red-50 border border-red-100 text-red-600'}`}>
                  {verifyError}
                </div>
              )}

              {verifyResults && verifyResults.length > 0 && (
                <div className="animate-fadeIn">
                  <div className={`flex flex-col items-center justify-center py-6 mb-6 rounded-2xl sticky -top-6 z-10 backdrop-blur-md ${theme === 'dark' ? 'bg-gradient-to-br from-green-500/20 to-emerald-500/10 border-b border-green-500/20' : 'bg-green-50/90 border-b border-green-100'}`}>
                    <CheckCircle size={40} className={`mb-2 ${theme === 'dark' ? 'text-green-400' : 'text-green-500'}`} />
                    <span className={`text-xl font-heading font-bold text-center px-4 ${theme === 'dark' ? 'text-green-400' : 'text-green-600'}`}>
                      {verifyResults.length} Certificate{verifyResults.length > 1 ? 's' : ''} Found
                    </span>
                  </div>
                  
                  <div className="space-y-6 pb-6">
                    {verifyResults.map((cert) => (
                      <div key={cert.id || cert.certificateNo} className={`space-y-4 rounded-2xl p-6 border shadow-sm ${theme === 'dark' ? 'bg-black/40 border-gray-800' : 'bg-white border-gray-100'}`}>
                        <div>
                          <p className={`text-xs uppercase tracking-wider font-bold mb-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>Participant</p>
                          <p className={`text-lg font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{cert.participantName}</p>
                        </div>
                        <div>
                          <p className={`text-xs uppercase tracking-wider font-bold mb-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>Event Name</p>
                          <p className={`font-body font-semibold ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>{cert.eventName}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className={`text-xs uppercase tracking-wider font-bold mb-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>Date</p>
                            <p className={`font-body ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>{cert.date}</p>
                          </div>
                          <div>
                            <p className={`text-xs uppercase tracking-wider font-bold mb-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>Reg No.</p>
                            <p className={`font-body ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>{cert.regNo || '-'}</p>
                          </div>
                        </div>
                        {cert.position && (
                          <div className="mt-4">
                            <p className={`text-xs uppercase tracking-wider font-bold mb-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>Position</p>
                            <span className={`inline-block px-2 py-0.5 rounded text-sm font-bold ${theme === 'dark' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' : 'bg-yellow-100 text-yellow-700'}`}>
                              {cert.position}
                            </span>
                          </div>
                        )}

                        {cert.certificateUrl ? (
                          <div className="mt-6 space-y-4 pt-4 border-t border-gray-200 dark:border-gray-800">
                            {/* Certificate Preview (if image) */}
                            {cert.certificateUrl.match(/\.(jpeg|jpg|gif|png|webp)/i) && (
                              <div className={`relative overflow-hidden rounded-xl border ${
                                theme === 'dark' ? 'border-gray-700 bg-black/50' : 'border-gray-200 bg-white'
                              }`}>
                                <img 
                                  src={cert.certificateUrl} 
                                  alt="Certificate Preview" 
                                  className="w-full h-auto cursor-pointer hover:scale-[1.02] transition-transform duration-300"
                                  onClick={() => window.open(cert.certificateUrl, '_blank')}
                                />
                                <div className="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-full backdrop-blur-sm">
                                  Preview
                                </div>
                              </div>
                            )}

                            <a 
                              href={cert.certificateUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className={`flex items-center justify-center gap-2 w-full py-3 rounded-xl font-heading font-bold transition-all ${
                                theme === 'dark' 
                                  ? 'bg-neon-blue text-white shadow-neon hover:shadow-neon-lg' 
                                  : 'bg-blue-600 text-white shadow-lg hover:bg-blue-700'
                              }`}
                            >
                              <Download size={18} />
                              Download Certificate
                            </a>
                          </div>
                        ) : (
                          <div className={`mt-6 p-4 rounded-xl text-center border ${
                            theme === 'dark' ? 'bg-gray-800/50 border-gray-700 text-gray-400' : 'bg-gray-50 border-gray-200 text-gray-500'
                          }`}>
                            <p className="text-sm font-body italic">Certificate file has not been uploaded yet.</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default Events;
