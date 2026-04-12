import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import * as XLSX from 'xlsx';
import {
  Users, Calendar, Image, MessageSquare, FileText, Download,
  CheckCircle, XCircle, Clock, Trash2, Eye, X, RefreshCw, MapPin, Upload, UserPlus, Edit, FileSpreadsheet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import AdminNavbar from '../components/AdminNavbar';
import AdminSidebar from '../components/admin/AdminSidebar';
import DashboardView from '../components/admin/DashboardView';
import EventsTable from '../components/admin/EventsTable';
import SubmissionsTable from '../components/admin/SubmissionsTable';
import MembersTable from '../components/admin/MembersTable';
import TestimonialsTable from '../components/admin/TestimonialsTable';
import CertificatesTable from '../components/admin/CertificatesTable';
import GalleryManager from '../components/admin/GalleryManager';
import AdminSettings from '../components/admin/AdminSettings';
import RegistrationsModal from '../components/admin/RegistrationsModal';
import NotificationModal from '../components/admin/NotificationModal';
import { generateCertificate } from '../utils/certificateGenerator';
import { submissionsAPI, eventsAPI, testimonialsAPI, membersAPI, certificatesAPI } from '../utils/api';
import Swal from 'sweetalert2';
import { QRCodeSVG } from 'qrcode.react';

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
const sortByRole = (a, b) => getRoleOrder(a.role) - getRoleOrder(b.role);

const Admin = () => {
  const { user, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Data states
  const [submissions, setSubmissions] = useState([]);
  const [events, setEvents] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [members, setMembers] = useState([]);
  const [certificates, setCertificates] = useState([]);

  // Handle tab change with proper event handling
  const handleTabChange = (tabId, event) => {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    setActiveTab(tabId);
  };

  // Add refresh functionality
  const [refreshing, setRefreshing] = useState(false);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [modalType, setModalType] = useState(''); // 'event', 'member', 'testimonial', etc.
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promoteSubmission, setPromoteSubmission] = useState(null);
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [notifyEvent, setNotifyEvent] = useState(null);

  // Registration states
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showRegistrationsModal, setShowRegistrationsModal] = useState(false);
  const [registrations, setRegistrations] = useState([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);
  const [editingRegistration, setEditingRegistration] = useState(null);
  const fileInputRef = useRef(null);


  const handleRefresh = async () => {
    setRefreshing(true);
    console.log('Refreshing data for tab:', activeTab);

    try {
      await fetchAllData();
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  // CRUD Operations
  const handleCreate = (type) => {
    setModalType(type);
    setSelectedItem(null);
    setShowCreateModal(true);
  };

  const handleEdit = (item, type) => {
    setModalType(type);
    setSelectedItem(item);
    setShowEditModal(true);
  };

  const handleDelete = async (id, type, name) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `You want to delete "${name}"? This action cannot be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: theme === 'dark' ? '#06b6d4' : '#0891b2',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!',
      background: theme === 'dark' ? '#111827' : '#ffffff',
      color: theme === 'dark' ? '#ffffff' : '#000000'
    });

    if (!result.isConfirmed) {
      return;
    }

    try {
      switch (type) {
        case 'event':
          await eventsAPI.delete(id);
          break;
        case 'member':
          await membersAPI.delete(id);
          break;
        case 'certificate':
          await certificatesAPI.delete(id);
          break;
        case 'testimonial':
          await testimonialsAPI.delete(id);
          break;
        case 'submission':
          await submissionsAPI.delete(id);
          break;
        default:
          throw new Error('Invalid type');
      }

      await Swal.fire({
        title: 'Deleted!',
        text: 'Item has been deleted successfully.',
        icon: 'success',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
      await fetchAllData();
    } catch (error) {
      console.error('Error deleting item:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Failed to delete item: ' + (error.response?.data?.message || error.message),
        icon: 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    }
  };

  const handleUpdateSubmissionStatus = async (id, status) => {
    try {
      await submissionsAPI.updateStatus(id, status);
      await fetchAllData();
      Swal.fire({
        title: 'Updated!',
        text: 'Status updated successfully!',
        icon: 'success',
        timer: 1500,
        showConfirmButton: false,
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    } catch (error) {
      console.error('Error updating status:', error);
      console.error('Failed ID:', id);
      console.error('Failed Status:', status);
      Swal.fire({
        title: 'Error!',
        text: 'Failed to update status',
        icon: 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    }
  };

  const handlePromoteClick = (submission) => {
    setPromoteSubmission(submission);
    setShowPromoteModal(true);
  };

  const handlePromoteConfirm = async (role, bio) => {
    try {
      if (!promoteSubmission) return;

      // 1. Create Member
      const memberData = {
        name: promoteSubmission.name,
        role: role,
        image: promoteSubmission.photo, // Use submitted photo
        github: promoteSubmission.github || '',
        bio: bio || `Member of Bodh Script Club - ${role}`,
        linkedin: promoteSubmission.linkedin || '',
        portfolio: promoteSubmission.portfolio || '',
        twitter: '',
        order: 99 // Default order, can be changed later
      };

      console.log('Promoting user:', memberData);
      await membersAPI.create(memberData);

      // 2. Update Submission Status
      await submissionsAPI.updateStatus(promoteSubmission.id, 'approved');

      Swal.fire({
        title: 'Promoted!',
        text: `${promoteSubmission.name} has been promoted to ${role} successfully!`,
        icon: 'success',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
      setShowPromoteModal(false);
      setPromoteSubmission(null);
      await fetchAllData();

    } catch (error) {
      console.error('Error promoting user:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Failed to promote user: ' + (error.response?.data?.message || error.message),
        icon: 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    }
  };

  const handleUpdateTestimonialStatus = async (id, status) => {
    try {
      await testimonialsAPI.update(id, { status });
      await fetchAllData();
      Swal.fire({
        title: 'Updated!',
        text: `Testimonial ${status} successfully!`,
        icon: 'success',
        timer: 1500,
        showConfirmButton: false,
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    } catch (error) {
      console.error('Error updating testimonial:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Failed to update testimonial status',
        icon: 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    }
  };

  const handleDeleteTestimonial = async (id, name) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `You want to delete the testimonial by "${name}"? This action cannot be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: theme === 'dark' ? '#06b6d4' : '#0891b2',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!',
      background: theme === 'dark' ? '#111827' : '#ffffff',
      color: theme === 'dark' ? '#ffffff' : '#000000'
    });

    if (!result.isConfirmed) {
      return;
    }

    try {
      await testimonialsAPI.delete(id);
      await fetchAllData();
      Swal.fire({
        title: 'Deleted!',
        text: 'Testimonial has been deleted successfully.',
        icon: 'success',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    } catch (error) {
      console.error('Error deleting testimonial:', error);
      Swal.fire({
        title: 'Error!',
        text: 'Failed to delete testimonial',
        icon: 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    }
  };

  const handleExportSubmissions = async () => {
    try {
      console.log('Exporting submissions...');
      const response = await submissionsAPI.export();
      console.log('Export response:', response);

      // Create blob with proper CSV type
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;

      // Save as .csv file (not .xlsx)
      const filename = `join-requests-${new Date().toISOString().split('T')[0]}.csv`;
      link.setAttribute('download', filename);

      document.body.appendChild(link);
      link.click();
      link.remove();

      // Clean up the URL
      window.URL.revokeObjectURL(url);

      console.log('Export successful:', filename);
      Swal.fire({
        title: 'Export Successful!',
        text: 'File downloaded as ' + filename,
        icon: 'success',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    } catch (error) {
      console.error('Error exporting submissions:', error);
      Swal.fire({
        title: 'Export Failed!',
        text: 'Failed to export submissions: ' + (error.response?.data?.message || error.message),
        icon: 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });
    }
  };

  const fetchAllData = async () => {
    setLoading(true);
    console.log('Fetching admin dashboard data...');

    try {
      const [subsData, eventsData, testsData, membersData, certificatesData] = await Promise.all([
        submissionsAPI.getAll().catch(err => {
          console.error('Failed to fetch submissions:', err);
          return { data: [] };
        }),
        eventsAPI.getAll().catch(err => {
          console.error('Failed to fetch events:', err);
          return { data: [] };
        }),
        testimonialsAPI.getAll().catch(err => {
          console.error('Failed to fetch testimonials:', err);
          return { data: [] };
        }),
        membersAPI.getAll().catch(err => {
          console.error('Failed to fetch members:', err);
          return { data: [] };
        }),
        certificatesAPI.getAll().catch(err => {
          console.error('Failed to fetch certificates:', err);
          return { data: [] };
        })
      ]);

      console.log('Data fetched successfully');
      // Normalize all responses to arrays
      const normalizeToArray = (response) => {
        let arr = [];
        if (!response) arr = [];
        else if (Array.isArray(response)) arr = response;
        else if (Array.isArray(response?.data)) arr = response.data;

        // Add _id for compatibility if missing
        return arr.map(item => ({ ...item, _id: item.id || item._id }));
      };

      setSubmissions(normalizeToArray(subsData));
      setEvents(normalizeToArray(eventsData));
      setTestimonials(normalizeToArray(testsData));
      setMembers(normalizeToArray(membersData).sort(sortByRole));
      setCertificates(normalizeToArray(certificatesData));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Define isAdmin check early to use in useEffect
  const isAdmin = user?.role === 'admin' || user?.isAdmin === true || user?.email === 'admin@bodhscriptclub.com';

  useEffect(() => {
    console.log('Admin page - User:', user);
    console.log('Admin page - Auth Loading:', authLoading);
    console.log('Admin page - Is Admin:', isAdmin);

    if (!authLoading) {
      if (!user) {
        console.log('No user, redirecting to login...');
        navigate('/login');
        return;
      }

      if (isAdmin) {
        fetchAllData();
      }
    }
  }, [user, authLoading, navigate, isAdmin]);

  // Show loading screen while auth is loading
  if (authLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-black' : 'bg-white'
        }`}>
        <div className="text-center">
          <div className={`w-16 h-16 border-4 border-t-transparent rounded-full animate-spin mx-auto mb-4 ${theme === 'dark' ? 'border-neon-blue' : 'border-blue-600'
            }`}></div>
          <p className={`text-xl font-body ${theme === 'dark' ? 'text-white' : 'text-gray-900'
            }`}>Loading...</p>
        </div>
      </div>
    );
  }

  // Show Access Denied if user is logged in but not admin
  console.log('Admin Page - Current User:', user);

  if (user && !isAdmin) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-black' : 'bg-white'
        }`}>
        <div className="text-center p-8 rounded-2xl border max-w-md mx-auto">
          <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
            <XCircle size={32} className="text-red-600" />
          </div>
          <h2 className={`text-2xl font-heading font-bold mb-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Access Denied
          </h2>
          <p className={`mb-6 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            You are logged in as <strong>{user.name}</strong> ({user.email}), but you do not have administrator privileges.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => navigate('/')}
              className={`px-6 py-2 rounded-xl font-medium transition-colors ${theme === 'dark'
                ? 'bg-gray-800 text-white hover:bg-gray-700'
                : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                }`}
            >
              Go Home
            </button>
            <button
              onClick={() => {
                // Use logout from context instead of manual removal
                // We'll access logout via a small wrapper or just assume user will be redirected
                // navigating to /logout or just reloading
                localStorage.removeItem('token');
                window.location.href = '/login';
              }}
              className="px-6 py-2 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show loading screen if no user
  if (!user) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme === 'dark' ? 'bg-black' : 'bg-white'
        }`}>
        <div className="text-center">
          <p className={`text-xl font-body ${theme === 'dark' ? 'text-white' : 'text-gray-900'
            }`}>Redirecting to login...</p>
        </div>
      </div>
    );
  }

  const safeSubmissions = Array.isArray(submissions) ? submissions : [];
  const safeEvents = Array.isArray(events) ? events : [];
  const safeTestimonials = Array.isArray(testimonials) ? testimonials : [];
  const safeMembers = Array.isArray(members) ? members : [];
  const approvedStudents = safeSubmissions.filter(sub => sub.status === 'approved');

  const tabs = [
    { id: 'submissions', label: 'Join Requests', icon: FileText, count: safeSubmissions.length },
    { id: 'events', label: 'Events', icon: Calendar, count: safeEvents.length },
    { id: 'certificates', label: 'Certificates', icon: FileText, count: certificates?.length || 0 },
    { id: 'testimonials', label: 'Feedback', icon: MessageSquare, count: safeTestimonials.length },
    { id: 'members', label: 'Members', icon: Users, count: safeMembers.length },
    { id: 'students', label: 'Students', icon: Users, count: approvedStudents.length },
  ];

  const handleNotify = (event) => {
    setNotifyEvent(event);
    setShowNotifyModal(true);
  };

  const handleViewRegistrations = async (event) => {
    setSelectedEvent(event);
    setShowRegistrationsModal(true);
    setLoadingRegistrations(true);

    try {
      const { data } = await eventsAPI.getRegistrations(event._id);
      const regs = Array.isArray(data) ? data : (data.registrations || []);
      const mappedRegs = regs.map(r => ({ ...r, _id: r.id || r._id }));
      setRegistrations(mappedRegs);

      // Self-healing
      if (mappedRegs.length !== event.registrationCount) {
        setEvents(prevEvents => prevEvents.map(ev => 
          ev._id === event._id ? { ...ev, registrationCount: mappedRegs.length } : ev
        ));
        eventsAPI.update(event._id, { registrationCount: mappedRegs.length })
          .catch(err => console.error('Failed to sync registration count:', err));
      }
    } catch (error) {
      console.error('Error fetching registrations:', error);
      Swal.fire('Error', 'Failed to fetch registrations', 'error');
    } finally {
      setLoadingRegistrations(false);
    }
  };

  const handleEditRegistration = (reg) => {
    setEditingRegistration(reg);
  };

  const handleDeleteRegistration = async (eventId, registrationId, name) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `Delete registration for ${name}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete!'
    });

    if (result.isConfirmed) {
      try {
        await eventsAPI.deleteRegistration(eventId, registrationId);
        setRegistrations(registrations.filter(r => (r._id !== registrationId && r.id !== registrationId)));
        setEvents(events.map(ev => 
          ev._id === eventId 
            ? { ...ev, registrationCount: Math.max(0, (ev.registrationCount || 0) - 1) } 
            : ev
        ));
        Swal.fire('Deleted!', 'Registration removed.', 'success');
      } catch (error) {
        console.error('Error deleting registration:', error);
        Swal.fire('Error', 'Failed to delete registration', 'error');
      }
    }
  };

  const handleSaveRegistration = async (e) => {
    e.preventDefault();
    try {
      const { _id, id, registeredAt, ...updateData } = editingRegistration;
      const response = await eventsAPI.updateRegistration(selectedEvent._id, _id || id, updateData);
      setRegistrations(registrations.map(r =>
        (r._id === (_id || id) || r.id === (_id || id)) ? { ...r, ...response.data } : r
      ));
      setEditingRegistration(null);
      Swal.fire('Updated!', 'Registration updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating registration:', error);
      Swal.fire('Error', 'Failed to update registration', 'error');
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const json = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "", raw: false });

        if (json.length === 0) {
          Swal.fire('Empty File', 'Excel file is empty.', 'warning');
          return;
        }

        const confirm = await Swal.fire({
          title: 'Import Data?',
          text: `Found ${json.length} rows. Import them?`,
          icon: 'question',
          showCancelButton: true
        });

        if (confirm.isConfirmed) {
          setLoadingRegistrations(true);
          const response = await eventsAPI.bulkRegister(selectedEvent._id, json);
          
          if (response?.data?.success) {
            const refreshData = await eventsAPI.getRegistrations(selectedEvent._id);
            const regs = Array.isArray(refreshData.data) ? refreshData.data : (refreshData.data.registrations || []);
            const finalRegs = regs.map(r => ({ ...r, _id: r.id || r._id }));
            setRegistrations(finalRegs);
            setEvents(prevEvents => prevEvents.map(ev => 
              ev._id === selectedEvent._id ? { ...ev, registrationCount: finalRegs.length } : ev
            ));
            Swal.fire('Imported!', `Successfully imported ${response.data.stats.success} records.`, 'success');
          }
        }
      } catch (error) {
        console.error('Error processing excel:', error);
        Swal.fire('Error', 'Failed to process file.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
        setLoadingRegistrations(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleExportRegistrations = async (eventId, format = 'csv') => {
    try {
      const response = await eventsAPI.exportRegistrations(eventId, format);
      const mimeType = format === 'excel' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv;charset=utf-8;';
      const extension = format === 'excel' ? 'xlsx' : 'csv';
      const blob = new Blob([response.data], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${selectedEvent?.title.replace(/[^a-z0-9]/gi, '-')}-registrations.${extension}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting registrations:', error);
      Swal.fire('Error', 'Export failed.', 'error');
    }
  };

  return (
    <div className={`min-h-screen flex ${theme === 'dark' ? 'bg-dark text-white' : 'bg-gray-50 text-gray-900'}`}>
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar - Fixed position on all screens */}
      <div className={`fixed inset-y-0 left-0 w-64 z-50 transform transition-transform duration-300 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <AdminSidebar 
          activeTab={activeTab} 
          onTabChange={(tab) => {
            setActiveTab(tab);
            setSidebarOpen(false);
          }} 
          onLogout={() => {
            localStorage.removeItem('token');
            window.location.href = '/login';
          }} 
        />
      </div>

      <div className="flex-1 flex flex-col min-h-screen overflow-hidden lg:ml-64">
        <AdminNavbar onMenuClick={() => setSidebarOpen(!sidebarOpen)} />

        <main className="flex-1 overflow-y-auto pt-24 pb-12 px-6 lg:px-10">
          <div className="max-w-7xl mx-auto">
            {/* View Switching Logic */}
            {activeTab === 'dashboard' && (
              <DashboardView 
                events={events} 
                submissions={submissions} 
                members={members} 
                testimonials={testimonials} 
                theme={theme} 
              />
            )}

            {activeTab === 'events' && (
              <EventsTable 
                events={events} 
                theme={theme} 
                onCreate={handleCreate} 
                onEdit={handleEdit} 
                onDelete={handleDelete} 
                onViewRegistrations={handleViewRegistrations}
                onNotify={handleNotify}
                onGenerateCertificates={(event) => {
                  setSelectedItem(event);
                  handleViewRegistrations(event); // Open modal to select students
                }}
              />
            )}

            {activeTab === 'submissions' && (
              <SubmissionsTable 
                submissions={submissions} 
                theme={theme} 
                onUpdateStatus={handleUpdateSubmissionStatus} 
                onDelete={handleDelete} 
                onPromote={handlePromoteClick} 
                onExport={handleExportSubmissions} 
              />
            )}

            {activeTab === 'certificates' && (
              <CertificatesTable 
                certificates={certificates} 
                theme={theme} 
                onCreate={handleCreate} 
                onEdit={handleEdit} 
                onDelete={handleDelete} 
                onBulkUpload={async (data) => {
                  try {
                    await certificatesAPI.bulkUpload(data);
                    await fetchAllData();
                    Swal.fire({
                      title: 'Success',
                      text: 'Certificates imported successfully',
                      icon: 'success',
                      background: theme === 'dark' ? '#111827' : '#ffffff',
                      color: theme === 'dark' ? '#ffffff' : '#000000'
                    });
                  } catch (err) {
                    Swal.fire({
                      title: 'Error',
                      text: err.response?.data?.message || 'Import failed',
                      icon: 'error',
                      background: theme === 'dark' ? '#111827' : '#ffffff',
                      color: theme === 'dark' ? '#ffffff' : '#000000'
                    });
                  }
                }}
                loading={loading}
              />
            )}

            {activeTab === 'members' && (
              <MembersTable 
                members={members} 
                theme={theme} 
                onCreate={handleCreate} 
                onEdit={handleEdit} 
                onDelete={handleDelete} 
              />
            )}

            {activeTab === 'testimonials' && (
              <TestimonialsTable 
                testimonials={testimonials} 
                theme={theme} 
                onUpdateStatus={handleUpdateTestimonialStatus} 
                onDelete={handleDeleteTestimonial} 
              />
            )}

            {activeTab === 'gallery' && (
              <GalleryManager 
                events={events} 
                theme={theme} 
                onDeleteImage={(eventId, imgId) => {
                  // Reuse existing delete logic or implement direct gallery delete
                  console.log('Delete gallery image:', eventId, imgId);
                }} 
              />
            )}

            {activeTab === 'settings' && (
              <AdminSettings theme={theme} />
            )}
          </div>
        </main>
      </div>

      {/* Modals & Overlays */}
      <NotificationModal 
        isOpen={showNotifyModal} 
        onClose={() => setShowNotifyModal(false)} 
        event={notifyEvent} 
        theme={theme} 
      />

      <RegistrationsModal 
        isOpen={showRegistrationsModal} 
        onClose={() => setShowRegistrationsModal(false)}
        event={selectedEvent}
        registrations={registrations}
        theme={theme}
        onRefresh={() => handleViewRegistrations(selectedEvent)}
      />

      {/* Create/Edit Modals */}
      {showCreateModal && (
        <CreateModal
          type={modalType}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchAllData();
          }}
        />
      )}

      {showEditModal && selectedItem && (
        <EditModal
          type={modalType}
          item={selectedItem}
          onClose={() => setShowEditModal(false)}
          onSuccess={() => {
            setShowEditModal(false);
            fetchAllData();
          }}
        />
      )}

      {showPromoteModal && promoteSubmission && (
        <PromoteModal
          submission={promoteSubmission}
          onClose={() => setShowPromoteModal(false)}
          onConfirm={handlePromoteConfirm}
        />
      )}
    </div>
  );
};

const CreateModal = ({ type, onClose, onSuccess }) => {
  const { theme } = useTheme();
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Process tags if it's an event
      const dataToSubmit = { ...formData };
      if (type === 'event' && typeof dataToSubmit.tags === 'string') {
        dataToSubmit.tags = dataToSubmit.tags.split(',').map(tag => tag.trim()).filter(tag => tag);
      }

      switch (type) {
        case 'event':
          await eventsAPI.create(dataToSubmit);
          break;
        case 'certificate':
          await certificatesAPI.create(dataToSubmit);
          break;
        case 'member':
          const memberDataToCreate = { ...dataToSubmit };
          if (memberDataToCreate.role === 'other' && memberDataToCreate.customRole) {
            memberDataToCreate.role = memberDataToCreate.customRole;
          }
          await membersAPI.create(memberDataToCreate);
          break;
        case 'submission':
          await submissionsAPI.create({ ...dataToSubmit, status: 'approved' });
          break;
        case 'testimonial':
          await testimonialsAPI.create(dataToSubmit);
          break;
        case 'gallery':
          await galleryAPI.create(dataToSubmit);
          break;
        default:
          throw new Error('Invalid type');
      }

      alert('Item created successfully!');
      onSuccess();
    } catch (error) {
      console.error('Error creating item:', error);
      alert('Failed to create item: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Update preview if it's the image URL field
    if (name === 'image') {
      setImagePreview(value);
    }
  };

  const handleQuillChange = (value) => {
    setFormData(prev => ({ ...prev, description: value }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    setUploadingImage(true);

    try {
      const { uploadToImageKit } = await import('../utils/imageUpload');
      // Determine folder based on type
      let folder = '/others';
      if (type === 'event') folder = '/events';
      if (type === 'member') folder = '/members';

      const { url } = await uploadToImageKit(file, {
        fileName: `${type}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`,
        folder: folder
      });

      setFormData(prev => ({ ...prev, image: url }));
      setImagePreview(url);
      alert('Image uploaded successfully!');

    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Failed to upload image: ' + error.message);
    } finally {
      setUploadingImage(false);
    }
  };

  return (
    <div className={`fixed inset-0 flex items-center justify-center z-50 p-4 ${theme === 'dark' ? 'bg-black/80' : 'bg-gray-900/50'
      }`} onClick={onClose}>
      <div className={`rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden border ${theme === 'dark'
        ? 'glass-effect border-gray-800'
        : 'bg-white border-gray-200 shadow-2xl'
        }`} onClick={(e) => e.stopPropagation()}>
        <div className={`p-6 border-b flex items-center justify-between ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'
          }`}>
          <h3 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'
            }`}>
            Create New {type.charAt(0).toUpperCase() + type.slice(1)}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-100'
              }`}
          >
            <X size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          <div className="space-y-4">
            {type === 'event' && (
              <>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Event Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Enter event title"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Short Description * (for event cards)
                  </label>
                  <input
                    type="text"
                    name="shortDescription"
                    value={formData.shortDescription || ''}
                    onChange={handleChange}
                    required
                    maxLength={150}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Brief description (max 150 characters)"
                  />
                  <p className={`text-xs mt-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>
                    {(formData.shortDescription || '').length}/150 characters
                  </p>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Full Description * (with rich formatting)
                  </label>
                  <ReactQuill
                    theme="snow"
                    value={formData.description || ''}
                    onChange={handleQuillChange}
                    className={`rounded-lg quill-editor ${theme === 'dark' ? 'quill-dark' : 'quill-light'
                      }`}
                    modules={{
                      toolbar: [
                        [{ 'header': [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike'],
                        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
                        ['link', 'image'],
                        ['clean']
                      ]
                    }}
                    placeholder="Enter detailed event description with rich formatting..."
                  />
                  <style>{`
                    .quill-dark .ql-container {
                      min-height: 200px;
                      background: rgba(17, 24, 39, 0.5);
                      border: 1px solid rgb(55, 65, 81);
                      border-top: none;
                      border-radius: 0 0 0.5rem 0.5rem;
                      color: white;
                    }
                    .quill-dark .ql-toolbar {
                      background: rgba(17, 24, 39, 0.5);
                      border: 1px solid rgb(55, 65, 81);
                      border-radius: 0.5rem 0.5rem 0 0;
                    }
                    .quill-dark .ql-editor {
                      color: white;
                      font-family: inherit;
                    }
                    .quill-dark .ql-editor.ql-blank::before {
                      color: rgb(107, 114, 128);
                    }
                    .quill-dark .ql-stroke {
                      stroke: rgb(156, 163, 175);
                    }
                    .quill-dark .ql-fill {
                      fill: rgb(156, 163, 175);
                    }
                    .quill-dark .ql-picker-label {
                      color: rgb(156, 163, 175);
                    }
                    .quill-light .ql-container {
                      min-height: 200px;
                      background: white;
                      border: 1px solid rgb(209, 213, 219);
                      border-top: none;
                      border-radius: 0 0 0.5rem 0.5rem;
                      color: rgb(17, 24, 39);
                    }
                    .quill-light .ql-toolbar {
                      background: rgb(249, 250, 251);
                      border: 1px solid rgb(209, 213, 219);
                      border-radius: 0.5rem 0.5rem 0 0;
                    }
                    .quill-light .ql-editor {
                      color: rgb(17, 24, 39);
                      font-family: inherit;
                    }
                    .quill-light .ql-editor.ql-blank::before {
                      color: rgb(156, 163, 175);
                    }
                    .quill-light .ql-stroke {
                      stroke: rgb(75, 85, 99);
                    }
                    .quill-light .ql-fill {
                      fill: rgb(75, 85, 99);
                    }
                    .quill-light .ql-picker-label {
                      color: rgb(75, 85, 99);
                    }
                    }
                    .quill-editor .ql-editor {
                      color: white;
                      font-family: inherit;
                    }
                    .quill-editor .ql-editor.ql-blank::before {
                      color: rgb(107, 114, 128);
                    }
                    .quill-editor .ql-stroke {
                      stroke: rgb(156, 163, 175);
                    }
                    .quill-editor .ql-fill {
                      fill: rgb(156, 163, 175);
                    }
                    .quill-editor .ql-picker-label {
                      color: rgb(156, 163, 175);
                    }
                  `}</style>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Date *
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date || ''}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Time
                    </label>
                    <input
                      type="time"
                      name="time"
                      value={formData.time || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Location
                  </label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Enter event location"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Event Image *
                  </label>

                  {/* Image Upload Button */}
                  <div className="mb-3">
                    <label className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${theme === 'dark'
                      ? 'bg-neon-blue/10 border-neon-blue/30 hover:bg-neon-blue/20'
                      : 'bg-blue-50 border-blue-300 hover:bg-blue-100'
                      }`}>
                      <Upload size={20} className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
                      <span className={`font-body font-semibold ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                        }`}>
                        {uploadingImage ? 'Compressing...' : 'Upload Image (Auto-compress to less than 1MB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* OR Divider */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                    <span className={`text-xs font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                      }`}>OR</span>
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                  </div>

                  {/* Image URL Input */}
                  <input
                    type="text"
                    name="image"
                    value={formData.image || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Or paste image URL here"
                  />

                  {/* Image Preview */}
                  {imagePreview && (
                    <div className="mt-3 relative">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className={`w-full h-48 object-contain rounded-lg border ${theme === 'dark'
                          ? 'bg-gray-900 border-gray-700'
                          : 'bg-white border-gray-300'
                          }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, image: '' }));
                          setImagePreview('');
                        }}
                        className="absolute top-2 right-2 p-1 bg-red-500/80 text-white rounded-full hover:bg-red-600 transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>
                    Upload an image (will be compressed to under 1MB) or paste a URL. Image will be displayed with full aspect ratio.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Status *
                    </label>
                    <select
                      name="status"
                      value={formData.status || 'upcoming'}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Event Type *
                    </label>
                    <select
                      name="eventType"
                      value={formData.eventType || 'other'}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    >
                      <option value="workshop">Workshop</option>
                      <option value="bootcamp">Bootcamp</option>
                      <option value="webinar">Webinar</option>
                      <option value="tech-training">Tech Training Session</option>
                      <option value="coding-class">Coding Class / Tutorial</option>
                      <option value="meeting">Meeting</option>
                      <option value="hackathon">Hackathon</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Team Settings for Hackathons */}
                {formData.eventType === 'hackathon' && (
                  <div className={`border rounded-lg p-4 ${theme === 'dark'
                    ? 'border-neon-purple/30 bg-neon-purple/5'
                    : 'border-purple-300 bg-purple-50'
                    }`}>
                    <h4 className={`text-lg font-heading font-bold mb-3 ${theme === 'dark' ? 'text-neon-purple' : 'text-purple-700'
                      }`}>
                      Team Settings
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                          }`}>
                          Min Team Size *
                        </label>
                        <input
                          type="number"
                          name="teamSettings.minTeamSize"
                          value={formData.teamSettings?.minTeamSize || 1}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 1;
                            setFormData(prev => ({
                              ...prev,
                              teamSettings: {
                                ...prev.teamSettings,
                                enabled: true,
                                minTeamSize: value
                              }
                            }));
                          }}
                          min="1"
                          max="10"
                          required
                          className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                            ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                          }`}>
                          Max Team Size *
                        </label>
                        <input
                          type="number"
                          name="teamSettings.maxTeamSize"
                          value={formData.teamSettings?.maxTeamSize || 4}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 4;
                            setFormData(prev => ({
                              ...prev,
                              teamSettings: {
                                ...prev.teamSettings,
                                enabled: true,
                                maxTeamSize: value
                              }
                            }));
                          }}
                          min="1"
                          max="10"
                          required
                          className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                            ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                        />
                      </div>
                    </div>
                    <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                      }`}>
                      Teams must have between {formData.teamSettings?.minTeamSize || 1} and {formData.teamSettings?.maxTeamSize || 4} members
                    </p>
                  </div>
                )}

                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Max Attendees
                  </label>
                  <input
                    type="number"
                    name="maxAttendees"
                    value={formData.maxAttendees || ''}
                    onChange={handleChange}
                    min="1"
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Leave empty for unlimited"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Registration Deadline
                  </label>
                  <input
                    type="datetime-local"
                    name="registrationDeadline"
                    value={formData.registrationDeadline ? new Date(new Date(formData.registrationDeadline).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                    onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value ? new Date(e.target.value).toISOString() : null })}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    name="tags"
                    value={formData.tags || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="e.g., Workshop, Technical, Coding, Web Development"
                  />
                  <p className="text-xs text-gray-500 mt-1">Tags help categorize and filter events</p>
                </div>
              </>
            )}

            {type === 'certificate' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Certificate Number *
                    </label>
                    <input
                      type="text"
                      name="certificateNo"
                      value={formData.certificateNo || ''}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                      placeholder="e.g. BSC-001"
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Registration Number
                    </label>
                    <input
                      type="text"
                      name="regNo"
                      value={formData.regNo || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                      placeholder="e.g. 12345678"
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                    Participant Name *
                  </label>
                  <input
                    type="text"
                    name="participantName"
                    value={formData.participantName || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                    Event Name *
                  </label>
                  <input
                    type="text"
                    name="eventName"
                    value={formData.eventName || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Date
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Position
                    </label>
                    <input
                      type="text"
                      name="position"
                      value={formData.position || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                      placeholder="e.g. 1st Position"
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                    Certificate URL (ImageKit Link)
                  </label>
                  <input
                    type="text"
                    name="certificateUrl"
                    value={formData.certificateUrl || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                    placeholder="https://ik.imagekit.io/..."
                  />
                </div>

              </>
            )}

            {type === 'member' && (
              <>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Enter member name"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Role *
                  </label>
                  <select
                    name="role"
                    value={formData.role || 'developer'}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                  >
                    <option value="faculty-incharge">Faculty Incharge</option>
                    <option value="faculty-member">Faculty Member</option>
                    <option value="hod">HOD</option>
                    <option value="hos">HOS</option>
                    <option value="president">President</option>
                    <option value="secretary">Secretary</option>
                    <option value="anchor">Anchor</option>
                    <option value="media-team">Media Team</option>
                    <option value="vice-president">Vice President</option>
                    <option value="coordinator">Coordinator</option>
                    <option value="event-coordinator">Event Coordinator</option>
                    <option value="technical-lead">Technical Lead</option>
                    <option value="developer">Developer</option>
                    <option value="designer">Designer</option>
                    <option value="content-writer">Content Writer</option>
                    <option value="social-media-manager">Social Media Manager</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                {formData.role === 'other' && (
                  <div className="mt-4">
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Custom Role *
                    </label>
                    <input
                      type="text"
                      name="customRole"
                      value={formData.customRole || ''}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                      placeholder="Enter custom role"
                    />
                  </div>
                )}
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Member Image *
                  </label>

                  {/* Image Upload Button */}
                  <div className="mb-3">
                    <label className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${theme === 'dark'
                      ? 'bg-neon-blue/10 border-neon-blue/30 hover:bg-neon-blue/20'
                      : 'bg-blue-50 border-blue-300 hover:bg-blue-100'
                      }`}>
                      <Upload size={20} className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
                      <span className={`font-body font-semibold ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                        }`}>
                        {uploadingImage ? 'Compressing...' : 'Upload Image (Auto-compress to <1MB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* OR Divider */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                    <span className={`text-xs font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                      }`}>OR</span>
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                  </div>

                  {/* Image URL Input */}
                  <input
                    type="text"
                    name="image"
                    value={formData.image || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Or paste image URL here"
                  />

                  {/* Image Preview */}
                  {imagePreview && (
                    <div className="mt-3 relative">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className={`w-full h-48 object-contain rounded-lg border ${theme === 'dark'
                          ? 'bg-gray-900 border-gray-700'
                          : 'bg-white border-gray-300'
                          }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, image: '' }));
                          setImagePreview('');
                        }}
                        className="absolute top-2 right-2 p-1 bg-red-500/80 text-white rounded-full hover:bg-red-600 transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>
                    Upload an image (compressed to less than 1MB) or paste a URL.
                  </p>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    GitHub Profile URL
                  </label>
                  <input
                    type="url"
                    name="github"
                    value={formData.github || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="https://github.com/username"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    LinkedIn Profile URL
                  </label>
                  <input
                    type="url"
                    name="linkedin"
                    value={formData.linkedin || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="https://linkedin.com/in/username"
                  />
                </div>
              </>
            )}

            {type === 'submission' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Full Name *</label>
                    <input type="text" name="name" value={formData.name || ''} onChange={handleChange} required className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="Enter full name" />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Registration Number *</label>
                    <input type="text" name="registrationNumber" value={formData.registrationNumber || ''} onChange={handleChange} required className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="e.g. 12345678" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Email Address *</label>
                    <input type="email" name="email" value={formData.email || ''} onChange={handleChange} required className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="email@example.com" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Phone *</label>
                      <input type="tel" name="phone" value={formData.phone || ''} onChange={handleChange} required className={`w-full px-4 py-2 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="Phone" />
                    </div>
                    <div>
                      <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>WhatsApp *</label>
                      <input type="tel" name="whatsapp" value={formData.whatsapp || ''} onChange={handleChange} required className={`w-full px-4 py-2 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="WhatsApp" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Course *</label>
                    <input type="text" name="course" value={formData.course || ''} onChange={handleChange} required className={`w-full px-4 py-2 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="e.g. MCA" />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Dept *</label>
                    <input type="text" name="department" value={formData.department || ''} onChange={handleChange} required className={`w-full px-4 py-2 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="e.g. CS" />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Section *</label>
                    <input type="text" name="section" value={formData.section || ''} onChange={handleChange} required className={`w-full px-4 py-2 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="Section" />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Year *</label>
                    <select name="year" value={formData.year || ''} onChange={handleChange} required className={`w-full px-4 py-2 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}>
                      <option value="">Select</option>
                      <option value="1st">1st Year</option>
                      <option value="2nd">2nd Year</option>
                      <option value="3rd">3rd Year</option>
                      <option value="4th">4th Year</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Batch Year *</label>
                    <input type="text" name="batch" value={formData.batch || ''} onChange={handleChange} required className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="e.g. 2023-25" />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>GitHub URL</label>
                    <input type="url" name="github" value={formData.github || ''} onChange={handleChange} className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan' : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500'}`} placeholder="https://github.com/username" />
                  </div>
                </div>

                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>Student Photo *</label>
                  <label className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${theme === 'dark' ? 'bg-neon-cyan/10 border-neon-cyan/30 hover:bg-neon-cyan/20' : 'bg-cyan-50 border-cyan-300 hover:bg-cyan-100'}`}>
                    <Upload size={20} className={theme === 'dark' ? 'text-neon-cyan' : 'text-cyan-600'} />
                    <span className={`font-body font-semibold ${theme === 'dark' ? 'text-neon-cyan' : 'text-cyan-700'}`}>
                      {uploadingImage ? 'Compressing...' : 'Upload Student Photo'}
                    </span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} disabled={uploadingImage} className="hidden" required={!imagePreview} />
                  </label>
                  {imagePreview && (
                    <div className="mt-3 relative">
                      <img src={imagePreview} alt="Preview" className={`w-full h-32 object-contain rounded-lg border ${theme === 'dark' ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-300'}`} />
                      <button type="button" onClick={() => { setFormData(prev => ({ ...prev, photo: '' })); setImagePreview(''); }} className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"><X size={14} /></button>
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="flex items-center gap-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className={`flex-1 py-3 text-white font-body font-semibold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed ${theme === 'dark'
                  ? 'bg-gradient-to-r from-neon-blue to-neon-purple hover:shadow-neon'
                  : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:shadow-lg'
                  }`}
              >
                {loading ? 'Creating...' : `Create ${type.charAt(0).toUpperCase() + type.slice(1)}`}
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`px-6 py-3 font-body font-semibold rounded-xl transition-all ${theme === 'dark'
                  ? 'bg-gray-700 text-white hover:bg-gray-600'
                  : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                  }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

const EditModal = ({ type, item, onClose, onSuccess }) => {
  const { theme } = useTheme();
  const [formData, setFormData] = useState(item || {});
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState(item?.image || '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      switch (type) {
        case 'event':
          await eventsAPI.update(item._id, formData);
          break;
        case 'certificate':
          await certificatesAPI.update(item._id || item.id, formData);
          break;
        case 'member':
          const memberDataToUpdate = { ...formData };
          if (memberDataToUpdate.role === 'other' && memberDataToUpdate.customRole) {
            memberDataToUpdate.role = memberDataToUpdate.customRole;
          }
          await membersAPI.update(item._id, memberDataToUpdate);
          break;
        case 'testimonial':
          await testimonialsAPI.update(item._id, formData);
          break;
        default:
          throw new Error('Invalid type');
      }

      alert('Item updated successfully!');
      onSuccess();
    } catch (error) {
      console.error('Error updating item:', error);
      alert('Failed to update item: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Update preview if it's the image field
    if (name === 'image') {
      setImagePreview(value);
    }
  };

  const handleQuillChange = (value) => {
    setFormData(prev => ({ ...prev, description: value }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    setUploadingImage(true);

    try {
      const { uploadToImageKit } = await import('../utils/imageUpload');
      // Determine folder based on type
      let folder = '/others';
      if (type === 'event') folder = '/events';
      if (type === 'member') folder = '/members';
      if (type === 'submission') folder = '/join_requests';

      const { url } = await uploadToImageKit(file, {
        fileName: `${type}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`,
        folder: folder
      });

      // Handle different field names
      const fieldName = type === 'submission' ? 'photo' : 'image';

      setFormData(prev => ({ ...prev, [fieldName]: url }));
      setImagePreview(url);
      alert('Image uploaded successfully!');

    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Failed to upload image: ' + error.message);
    } finally {
      setUploadingImage(false);
    }
  };

  return (
    <div className={`fixed inset-0 flex items-center justify-center z-50 p-4 ${theme === 'dark' ? 'bg-black/80' : 'bg-gray-900/50'
      }`} onClick={onClose}>
      <div className={`rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden border ${theme === 'dark'
        ? 'glass-effect border-gray-800'
        : 'bg-white border-gray-200 shadow-2xl'
        }`} onClick={(e) => e.stopPropagation()}>
        <div className={`p-6 border-b flex items-center justify-between ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'
          }`}>
          <h3 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'
            }`}>
            Edit {type.charAt(0).toUpperCase() + type.slice(1)}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-gray-100'
              }`}
          >
            <X size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          <div className="space-y-4">
            {type === 'event' && (
              <>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Event Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Enter event title"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Short Description * (for event cards)
                  </label>
                  <input
                    type="text"
                    name="shortDescription"
                    value={formData.shortDescription || ''}
                    onChange={handleChange}
                    required
                    maxLength={150}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Brief description (max 150 characters)"
                  />
                  <p className={`text-xs mt-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>
                    {(formData.shortDescription || '').length}/150 characters
                  </p>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Full Description * (with rich formatting)
                  </label>
                  <ReactQuill
                    theme="snow"
                    value={formData.description || ''}
                    onChange={handleQuillChange}
                    className={`rounded-lg quill-editor ${theme === 'dark' ? 'quill-dark' : 'quill-light'
                      }`}
                    modules={{
                      toolbar: [
                        [{ 'header': [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike'],
                        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
                        ['link', 'image'],
                        ['clean']
                      ]
                    }}
                    placeholder="Enter detailed event description with rich formatting..."
                  />
                  <style>{`
                    .quill-dark .ql-container {
                      min-height: 200px;
                      background: rgba(17, 24, 39, 0.5);
                      border: 1px solid rgb(55, 65, 81);
                      border-top: none;
                      border-radius: 0 0 0.5rem 0.5rem;
                      color: white;
                    }
                    .quill-dark .ql-toolbar {
                      background: rgba(17, 24, 39, 0.5);
                      border: 1px solid rgb(55, 65, 81);
                      border-radius: 0.5rem 0.5rem 0 0;
                    }
                    .quill-dark .ql-editor {
                      color: white;
                      font-family: inherit;
                    }
                    .quill-dark .ql-editor.ql-blank::before {
                      color: rgb(107, 114, 128);
                    }
                    .quill-dark .ql-stroke {
                      stroke: rgb(156, 163, 175);
                    }
                    .quill-dark .ql-fill {
                      fill: rgb(156, 163, 175);
                    }
                    .quill-dark .ql-picker-label {
                      color: rgb(156, 163, 175);
                    }
                    .quill-light .ql-container {
                      min-height: 200px;
                      background: white;
                      border: 1px solid rgb(209, 213, 219);
                      border-top: none;
                      border-radius: 0 0 0.5rem 0.5rem;
                      color: rgb(17, 24, 39);
                    }
                    .quill-light .ql-toolbar {
                      background: rgb(249, 250, 251);
                      border: 1px solid rgb(209, 213, 219);
                      border-radius: 0.5rem 0.5rem 0 0;
                    }
                    .quill-light .ql-editor {
                      color: rgb(17, 24, 39);
                      font-family: inherit;
                    }
                    .quill-light .ql-editor.ql-blank::before {
                      color: rgb(156, 163, 175);
                    }
                    .quill-light .ql-stroke {
                      stroke: rgb(75, 85, 99);
                    }
                    .quill-light .ql-fill {
                      fill: rgb(75, 85, 99);
                    }
                    .quill-light .ql-picker-label {
                      color: rgb(75, 85, 99);
                    }
                  `}</style>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Date *
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date ? formData.date.split('T')[0] : ''}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Time
                    </label>
                    <input
                      type="time"
                      name="time"
                      value={formData.time || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Location
                  </label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Enter event location"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Event Image *
                  </label>

                  {/* Image Upload Button */}
                  <div className="mb-3">
                    <label className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${theme === 'dark'
                      ? 'bg-neon-blue/10 border-neon-blue/30 hover:bg-neon-blue/20'
                      : 'bg-blue-50 border-blue-300 hover:bg-blue-100'
                      }`}>
                      <Upload size={20} className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
                      <span className={`font-body font-semibold ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                        }`}>
                        {uploadingImage ? 'Compressing...' : 'Upload Image (Auto-compress to <1MB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* OR Divider */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                    <span className={`text-xs font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                      }`}>OR</span>
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                  </div>

                  {/* Image URL Input */}
                  <input
                    type="text"
                    name="image"
                    value={formData.image || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Or paste image URL here"
                  />

                  {/* Image Preview */}
                  {imagePreview && (
                    <div className="mt-3 relative">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className={`w-full h-48 object-contain rounded-lg border ${theme === 'dark'
                          ? 'bg-gray-900 border-gray-700'
                          : 'bg-white border-gray-300'
                          }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, image: '' }));
                          setImagePreview('');
                        }}
                        className="absolute top-2 right-2 p-1 bg-red-500/80 text-white rounded-full hover:bg-red-600 transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>
                    Upload an image (will be compressed to under 1MB) or paste a URL. Image will be displayed with full aspect ratio.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Status *
                    </label>
                    <select
                      name="status"
                      value={formData.status || 'upcoming'}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Event Type *
                    </label>
                    <select
                      name="eventType"
                      value={formData.eventType || 'other'}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                    >
                      <option value="workshop">Workshop</option>
                      <option value="bootcamp">Bootcamp</option>
                      <option value="webinar">Webinar</option>
                      <option value="tech-training">Tech Training Session</option>
                      <option value="coding-class">Coding Class / Tutorial</option>
                      <option value="meeting">Meeting</option>
                      <option value="hackathon">Hackathon</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Team Settings for Hackathons */}
                {formData.eventType === 'hackathon' && (
                  <div className={`border rounded-lg p-4 ${theme === 'dark'
                    ? 'border-neon-purple/30 bg-neon-purple/5'
                    : 'border-purple-300 bg-purple-50'
                    }`}>
                    <h4 className={`text-lg font-heading font-bold mb-3 ${theme === 'dark' ? 'text-neon-purple' : 'text-purple-700'
                      }`}>
                      Team Settings
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                          }`}>
                          Min Team Size *
                        </label>
                        <input
                          type="number"
                          name="teamSettings.minTeamSize"
                          value={formData.teamSettings?.minTeamSize || 1}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 1;
                            setFormData(prev => ({
                              ...prev,
                              teamSettings: {
                                ...prev.teamSettings,
                                enabled: true,
                                minTeamSize: value
                              }
                            }));
                          }}
                          min="1"
                          max="10"
                          required
                          className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                            ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                          }`}>
                          Max Team Size *
                        </label>
                        <input
                          type="number"
                          name="teamSettings.maxTeamSize"
                          value={formData.teamSettings?.maxTeamSize || 4}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 4;
                            setFormData(prev => ({
                              ...prev,
                              teamSettings: {
                                ...prev.teamSettings,
                                enabled: true,
                                maxTeamSize: value
                              }
                            }));
                          }}
                          min="1"
                          max="10"
                          required
                          className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                            ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                        />
                      </div>
                    </div>
                    <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                      }`}>
                      Teams must have between {formData.teamSettings?.minTeamSize || 1} and {formData.teamSettings?.maxTeamSize || 4} members
                    </p>
                  </div>
                )}

                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Max Attendees
                  </label>
                  <input
                    type="number"
                    name="maxAttendees"
                    value={formData.maxAttendees || ''}
                    onChange={handleChange}
                    min="1"
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Leave empty for unlimited"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Registration Deadline
                  </label>
                  <input
                    type="datetime-local"
                    name="registrationDeadline"
                    value={formData.registrationDeadline ? new Date(new Date(formData.registrationDeadline).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                    onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value ? new Date(e.target.value).toISOString() : null })}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    name="tags"
                    value={Array.isArray(formData.tags) ? formData.tags.join(', ') : (formData.tags || '')}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="e.g., Workshop, Technical, Coding, Web Development"
                  />
                  <p className={`text-xs mt-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>Tags help categorize and filter events</p>
                </div>

                {/* Gallery Management Section */}
                <div className={`border-t pt-6 mt-6 ${theme === 'dark' ? 'border-gray-700' : 'border-gray-300'
                  }`}>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <label className={`block text-sm font-heading font-semibold mb-1 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                        }`}>
                        Event Gallery (Up to 20 images)
                      </label>
                      <p className={`text-xs ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                        }`}>
                        Add images to showcase this event. Images will be displayed in a lightbox gallery.
                      </p>
                    </div>
                    <span className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
                      }`}>
                      {(formData.gallery || []).length}/20
                    </span>
                  </div>

                  {/* Add Image Form */}
                  <div className={`mb-4 p-4 rounded-lg border ${theme === 'dark'
                    ? 'bg-gray-900/50 border-gray-700'
                    : 'bg-gray-50 border-gray-300'
                    }`}>
                    <div className="space-y-3">
                      {/* Image Upload */}
                      <div>
                        <label className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${theme === 'dark'
                          ? 'bg-neon-purple/10 border-neon-purple/30 hover:bg-neon-purple/20'
                          : 'bg-purple-50 border-purple-300 hover:bg-purple-100'
                          }`}>
                          <Upload size={18} className={theme === 'dark' ? 'text-neon-purple' : 'text-purple-600'} />
                          <span className={`font-body font-semibold text-sm ${theme === 'dark' ? 'text-neon-purple' : 'text-purple-700'
                            }`}>
                            {uploadingImage ? 'Compressing...' : 'Upload Gallery Image'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;

                              if ((formData.gallery || []).length >= 20) {
                                alert('Maximum 20 images allowed');
                                return;
                              }

                              setUploadingImage(true);
                              try {
                                const { uploadToImageKit } = await import('../utils/imageUpload');
                                const { url } = await uploadToImageKit(file, {
                                  fileName: `gallery_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`,
                                  folder: '/gallery'
                                });

                                setFormData(prev => ({
                                  ...prev,
                                  gallery: [...(prev.gallery || []), { url: url, caption: '', uploadedAt: new Date() }]
                                }));
                                alert('Gallery image uploaded successfully!');

                              } catch (error) {
                                console.error('Error uploading image:', error);
                                alert('Failed to upload image: ' + error.message);
                              } finally {
                                setUploadingImage(false);
                              }
                            }}
                            disabled={uploadingImage || (formData.gallery || []).length >= 20}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* OR Divider */}
                      <div className="flex items-center gap-3">
                        <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                          }`}></div>
                        <span className={`text-xs font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                          }`}>OR</span>
                        <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                          }`}></div>
                      </div>

                      {/* URL Input */}
                      <div className="flex gap-2">
                        <input
                          type="url"
                          id="galleryImageUrl"
                          placeholder="Paste image URL"
                          className={`flex-1 px-3 py-2 border rounded-lg transition font-body text-sm focus:outline-none ${theme === 'dark'
                            ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-purple'
                            : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-200'
                            }`}
                        />
                        <input
                          type="text"
                          id="galleryImageCaption"
                          placeholder="Caption (optional)"
                          className={`flex-1 px-3 py-2 border rounded-lg transition font-body text-sm focus:outline-none ${theme === 'dark'
                            ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-purple'
                            : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-200'
                            }`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const urlInput = document.getElementById('galleryImageUrl');
                            const captionInput = document.getElementById('galleryImageCaption');
                            const url = urlInput.value.trim();
                            const caption = captionInput.value.trim();

                            if (!url) {
                              alert('Please enter an image URL');
                              return;
                            }

                            if ((formData.gallery || []).length >= 20) {
                              alert('Maximum 20 images allowed');
                              return;
                            }

                            setFormData(prev => ({
                              ...prev,
                              gallery: [...(prev.gallery || []), { url, caption, uploadedAt: new Date() }]
                            }));

                            urlInput.value = '';
                            captionInput.value = '';
                          }}
                          className={`px-4 py-2 border rounded-lg font-body text-sm transition-all whitespace-nowrap ${theme === 'dark'
                            ? 'bg-neon-purple/20 text-neon-purple border-neon-purple/30 hover:bg-neon-purple/30'
                            : 'bg-purple-100 text-purple-700 border-purple-300 hover:bg-purple-200'
                            }`}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Gallery Images Grid */}
                  {formData.gallery && formData.gallery.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {formData.gallery.map((img, index) => (
                        <div key={index} className="relative group aspect-square">
                          <img
                            src={img.url}
                            alt={img.caption || `Gallery ${index + 1}`}
                            className={`w-full h-full object-cover rounded-lg border ${theme === 'dark' ? 'border-gray-700' : 'border-gray-300'
                              }`}
                          />
                          {/* Caption Badge */}
                          {img.caption && (
                            <div className="absolute bottom-0 left-0 right-0 bg-black/70 p-1 text-xs text-white truncate rounded-b-lg">
                              {img.caption}
                            </div>
                          )}
                          {/* Remove Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setFormData(prev => ({
                                ...prev,
                                gallery: prev.gallery.filter((_, i) => i !== index)
                              }));
                            }}
                            className="absolute top-1 right-1 p-1 bg-red-500/90 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                            title="Remove image"
                          >
                            <X size={14} />
                          </button>
                          {/* Image Number */}
                          <div className="absolute top-1 left-1 px-2 py-0.5 bg-black/70 text-white text-xs rounded">
                            #{index + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`text-center py-8 border-2 border-dashed rounded-lg ${theme === 'dark' ? 'border-gray-700' : 'border-gray-300'
                      }`}>
                      <Image size={40} className={`mx-auto mb-2 ${theme === 'dark' ? 'text-gray-600' : 'text-gray-400'
                        }`} />
                      <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                        }`}>No gallery images yet</p>
                      <p className={`text-xs font-body mt-1 ${theme === 'dark' ? 'text-gray-600' : 'text-gray-500'
                        }`}>Upload or add image URLs above</p>
                    </div>
                  )}
                </div>
              </>
            )}

            {type === 'certificate' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Certificate Number *
                    </label>
                    <input
                      type="text"
                      name="certificateNo"
                      value={formData.certificateNo || ''}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                      placeholder="e.g. BSC-001"
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Registration Number
                    </label>
                    <input
                      type="text"
                      name="regNo"
                      value={formData.regNo || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                      placeholder="e.g. 12345678"
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                    Participant Name *
                  </label>
                  <input
                    type="text"
                    name="participantName"
                    value={formData.participantName || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                    Event Name *
                  </label>
                  <input
                    type="text"
                    name="eventName"
                    value={formData.eventName || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Date
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                      Position
                    </label>
                    <input
                      type="text"
                      name="position"
                      value={formData.position || ''}
                      onChange={handleChange}
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                      placeholder="e.g. 1st Position"
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'}`}>
                    Certificate URL (ImageKit Link)
                  </label>
                  <input
                    type="text"
                    name="certificateUrl"
                    value={formData.certificateUrl || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'}`}
                    placeholder="https://ik.imagekit.io/..."
                  />
                </div>

              </>
            )}

            {type === 'member' && (
              <>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name || ''}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Enter member name"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Role *
                  </label>
                  <select
                    name="role"
                    value={formData.role || 'developer'}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                  >
                    <option value="faculty-incharge">Faculty Incharge</option>
                    <option value="faculty-member">Faculty Member</option>
                    <option value="hod">HOD</option>
                    <option value="hos">HOS</option>
                    <option value="president">President</option>
                    <option value="secretary">Secretary</option>
                    <option value="anchor">Anchor</option>
                    <option value="media-team">Media Team</option>
                    <option value="vice-president">Vice President</option>
                    <option value="coordinator">Coordinator</option>
                    <option value="event-coordinator">Event Coordinator</option>
                    <option value="technical-lead">Technical Lead</option>
                    <option value="developer">Developer</option>
                    <option value="designer">Designer</option>
                    <option value="content-writer">Content Writer</option>
                    <option value="social-media-manager">Social Media Manager</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                {formData.role === 'other' && (
                  <div className="mt-4">
                    <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                      }`}>
                      Custom Role *
                    </label>
                    <input
                      type="text"
                      name="customRole"
                      value={formData.customRole || ''}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                        ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                        : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                        }`}
                      placeholder="Enter custom role"
                    />
                  </div>
                )}
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    Member Image *
                  </label>

                  {/* Image Upload Button */}
                  <div className="mb-3">
                    <label className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${theme === 'dark'
                      ? 'bg-neon-blue/10 border-neon-blue/30 hover:bg-neon-blue/20'
                      : 'bg-blue-50 border-blue-300 hover:bg-blue-100'
                      }`}>
                      <Upload size={20} className={theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'} />
                      <span className={`font-body font-semibold ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                        }`}>
                        {uploadingImage ? 'Compressing...' : 'Upload Image (Auto-compress to less than 1MB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* OR Divider */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                    <span className={`text-xs font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                      }`}>OR</span>
                    <div className={`flex-1 h-px ${theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      }`}></div>
                  </div>

                  {/* Image URL Input */}
                  <input
                    type="text"
                    name="image"
                    value={formData.image || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="Or paste image URL here"
                  />

                  {/* Image Preview */}
                  {imagePreview && (
                    <div className="mt-3 relative">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className={`w-full h-48 object-contain rounded-lg border ${theme === 'dark'
                          ? 'bg-gray-900 border-gray-700'
                          : 'bg-white border-gray-300'
                          }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, image: '' }));
                          setImagePreview('');
                        }}
                        className="absolute top-2 right-2 p-1 bg-red-500/80 text-white rounded-full hover:bg-red-600 transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'
                    }`}>
                    Upload an image (compressed to less than 1MB) or paste a URL.
                  </p>
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    GitHub Profile URL
                  </label>
                  <input
                    type="url"
                    name="github"
                    value={formData.github || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="https://github.com/username"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                    }`}>
                    LinkedIn Profile URL
                  </label>
                  <input
                    type="url"
                    name="linkedin"
                    value={formData.linkedin || ''}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                      ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-blue'
                      : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                      }`}
                    placeholder="https://linkedin.com/in/username"
                  />
                </div>
              </>
            )}

            {type === 'testimonial' && (
              <div>
                <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
                  }`}>
                  Status *
                </label>
                <select
                  name="status"
                  value={formData.status || 'pending'}
                  onChange={handleChange}
                  required
                  className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                    ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                    : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                    }`}
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            )}

            <div className="flex items-center gap-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className={`flex-1 py-3 text-white font-body font-semibold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed ${theme === 'dark'
                  ? 'bg-gradient-to-r from-neon-blue to-neon-purple hover:shadow-neon'
                  : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:shadow-lg'
                  }`}
              >
                {loading ? 'Updating...' : `Update ${type.charAt(0).toUpperCase() + type.slice(1)}`}
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`px-6 py-3 font-body font-semibold rounded-xl transition-all ${theme === 'dark'
                  ? 'bg-gray-700 text-white hover:bg-gray-600'
                  : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                  }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

const PromoteModal = ({ submission, onClose, onConfirm }) => {
  const { theme } = useTheme();
  const [role, setRole] = useState('developer');
  const [bio, setBio] = useState('');

  return (
    <div className={`fixed inset-0 flex items-center justify-center z-50 p-4 ${theme === 'dark' ? 'bg-black/80' : 'bg-gray-900/50'
      }`} onClick={onClose}>
      <div className={`rounded-2xl max-w-md w-full overflow-hidden border ${theme === 'dark'
        ? 'glass-effect border-gray-800'
        : 'bg-white border-gray-200 shadow-2xl'
        }`} onClick={(e) => e.stopPropagation()}>
        <div className={`p-6 border-b flex items-center justify-between ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'
          }`}>
          <h3 className={`text-xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'
            }`}>
            Promote to Member
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <p className={`text-sm mb-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>Promoting:</p>
            <p className={`text-lg font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>{submission.name}</p>
          </div>
          <div>
            <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
              }`}>
              Assigned Role *
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none ${theme === 'dark'
                ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                }`}
            >
              <option value="president">President</option>
              <option value="secretary">Secretary</option>
              <option value="anchor">Anchor</option>
              <option value="media-team">Media Team</option>
              <option value="vice-president">Vice President</option>
              <option value="event-coordinator">Event Coordinator</option>
              <option value="coordinator">Coordinator</option>
              <option value="technical-lead">Technical Lead</option>
              <option value="developer">Developer</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className={`block text-sm font-heading font-semibold mb-2 ${theme === 'dark' ? 'text-neon-blue' : 'text-blue-700'
              }`}>
              Short Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short bio for the member card..."
              className={`w-full px-4 py-3 border rounded-lg transition font-body focus:outline-none h-24 max-h-32 ${theme === 'dark'
                ? 'bg-gray-900/50 border-gray-700 text-white focus:border-neon-blue'
                : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                }`}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => onConfirm(role, bio)}
              className={`flex-1 py-3 text-white font-body font-semibold rounded-xl transition-all ${theme === 'dark'
                ? 'bg-gradient-to-r from-neon-blue to-neon-purple hover:shadow-neon'
                : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:shadow-lg'
                }`}
            >
              Confirm Promotion
            </button>
            <button
              onClick={onClose}
              className={`px-6 py-3 font-body font-semibold rounded-xl transition-all ${theme === 'dark'
                ? 'bg-gray-700 text-white hover:bg-gray-600'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                }`}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Admin;
