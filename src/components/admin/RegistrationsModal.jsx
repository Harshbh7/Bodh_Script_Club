import React, { useState, useRef } from 'react';
import { X, Download, Upload, Trash2, Check, User, Mail, Phone, BookOpen, AlertCircle, Edit2 } from 'lucide-react';
import { eventsAPI } from '../../utils/api';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';

const RegistrationsModal = ({ isOpen, onClose, event, registrations, theme, onRefresh }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const fileInputRef = useRef(null);

  if (!isOpen || !event) return null;

  const formatLocDate = (dateVal) => {
    if (!dateVal) return 'N/A';
    if (dateVal.seconds) return new Date(dateVal.seconds * 1000).toLocaleString();
    if (dateVal._seconds) return new Date(dateVal._seconds * 1000).toLocaleString();
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleString();
  };

  const startEdit = (reg) => {
    setEditingId(reg._id);
    setEditData({
      name: reg.name || reg.userId?.name || '',
      email: reg.email || reg.userId?.email || '',
      registrationNo: reg.registrationNo || reg.userId?.registrationNo || '',
      phoneNumber: reg.phoneNumber || reg.phone || reg.userId?.phone || '',
      course: reg.course || reg.department || '',
      section: reg.section || ''
    });
  };

  const handleSaveEdit = async (regId) => {
    try {
      if (!editData.name || !editData.email) {
        Swal.fire('Error', 'Name and Email are required', 'error');
        return;
      }
      const payload = { ...editData };
      await eventsAPI.updateRegistration(event._id, regId, payload);
      
      Swal.fire({
        title: 'Updated!',
        text: 'Registration details updated successfully.',
        icon: 'success',
        timer: 1500,
        showConfirmButton: false
      });
      setEditingId(null);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Update error:', err);
      Swal.fire('Error', 'Failed to update registration', 'error');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData({});
  };

  const handleExport = async (format) => {
    setIsExporting(true);
    // Generate locally instead of relying on the backend
    try {
      const worksheet = XLSX.utils.json_to_sheet(registrations.map(r => ({
        Name: r.name || r.userId?.name || 'N/A',
        Email: r.email || r.userId?.email || 'N/A',
        Registration: r.registrationNo || r.userId?.registrationNo || 'N/A',
        Phone: r.phoneNumber || r.phone || r.userId?.phone || 'N/A',
        WhatsApp: r.whatsappNumber || 'N/A',
        Course: r.course || r.department || 'N/A',
        Department: r.department || 'N/A',
        Year: r.year || 'N/A',
        Section: r.section || 'N/A',
        'Team Name': r.teamName || '',
        'Team Members': Array.isArray(r.teamMembers) ? JSON.stringify(r.teamMembers) : '',
        'Payment Status': r.paymentStatus || r.status || 'free',
        'Registered At': formatLocDate(r.registeredAt || r.registrationDate || r.createdAt)
      })));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');
      
      const fileName = `${event.title.replace(/\\s+/g, '_')}_registrations.${format === 'excel' ? 'xlsx' : 'csv'}`;
      XLSX.writeFile(workbook, fileName);
      
    } catch (fallbackError) {
      console.error('Export error:', fallbackError);
      Swal.fire('Error', 'Failed to generate export file.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json(worksheet);

      if (json.length === 0) {
        Swal.fire('Error', 'The uploaded file is empty', 'error');
        return;
      }

      // Map columns intelligently
      const mappedRegistrations = json.map(row => {
        // Find keys case-insensitively
        const getVal = (possibleKeys) => {
          const key = Object.keys(row).find(k => possibleKeys.includes(k.toLowerCase().trim()));
          return key ? row[key] : undefined;
        };

        return {
          name: getVal(['name', 'full name', 'student name']) || 'Unknown',
          email: getVal(['email', 'email id', 'email address']),
          registrationNo: getVal(['registration', 'reg no', 'reg. no', 'registration no', 'reg number'])?.toString() || 'N/A',
          phoneNumber: getVal(['phone', 'mobile', 'contact', 'phone number'])?.toString() || 'N/A',
          whatsappNumber: getVal(['whatsapp', 'whatsapp no', 'wa number'])?.toString() || 'N/A',
          course: getVal(['course', 'branch']) || 'N/A',
          department: getVal(['department', 'dept', 'school']) || 'N/A',
          year: getVal(['year', 'yr'])?.toString() || 'N/A',
          section: getVal(['section', 'sec', 'class'])?.toString() || 'N/A',
          teamName: getVal(['team name', 'team'])?.toString() || '',
          status: getVal(['payment status', 'status']) || 'approved',
          registeredAt: getVal(['registered at', 'timestamp', 'date', 'time']) || new Date().toISOString()
        };
      }).filter(r => r.name && r.email); // Only keep rows with at least name & email

      if (mappedRegistrations.length === 0) {
        Swal.fire('Error', 'No valid records found. Ensure columns exist for Name and Email.', 'error');
        return;
      }

      // Confirm upload
      const confirm = await Swal.fire({
        title: 'Confirm Bulk Import',
        text: `Found ${mappedRegistrations.length} valid valid registrations in the file. Proceed with upload?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Yes, upload'
      });

      if (confirm.isConfirmed) {
        await eventsAPI.bulkRegister(event._id, mappedRegistrations);
        Swal.fire('Success', `Successfully imported ${mappedRegistrations.length} registrations!`, 'success');
        if (onRefresh) onRefresh();
      }

    } catch (error) {
      console.error('Import error:', error);
      Swal.fire('Error', 'Failed to process the uploaded file. Ensure it is a valid Excel or CSV file.', 'error');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteRegistration = async (registrationId) => {
    const confirm = await Swal.fire({
      title: 'Are you sure?',
      text: "You won't be able to revert this!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it!'
    });

    if (confirm.isConfirmed) {
      try {
        await eventsAPI.deleteRegistration(event._id, registrationId);
        Swal.fire('Deleted!', 'Registration has been deleted.', 'success');
        if (onRefresh) onRefresh();
      } catch (error) {
        Swal.fire('Error', 'Failed to delete registration', 'error');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={onClose}>
      <div 
        className={`w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl ${
          theme === 'dark' ? 'bg-gray-900 border border-gray-800' : 'bg-white'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`p-6 border-b flex items-center justify-between ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
          <div>
            <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              Event Registrations
            </h2>
            <p className={`text-sm font-body mt-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
              {event.title} • {registrations.length} total registrations
            </p>
          </div>
          <button 
            onClick={onClose}
            className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}
          >
            <X size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'} />
          </button>
        </div>

        {/* Toolbar */}
        <div className={`p-4 border-b flex flex-wrap gap-4 items-center justify-between ${theme === 'dark' ? 'border-gray-800 bg-gray-900/50' : 'border-gray-200 bg-gray-50'}`}>
          <div className="flex gap-2">
            <button
              onClick={() => handleExport('csv')}
              disabled={isExporting || registrations.length === 0}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-body font-medium text-sm transition-all ${
                theme === 'dark' 
                  ? 'bg-gray-800 text-white hover:bg-gray-700 disabled:opacity-50' 
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 disabled:opacity-50'
              }`}
            >
              <Download size={16} />
              Export CSV
            </button>
            <button
              onClick={() => handleExport('excel')}
              disabled={isExporting || registrations.length === 0}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-body font-medium text-sm transition-all ${
                theme === 'dark' 
                  ? 'bg-green-600/20 text-green-400 hover:bg-green-600/30 disabled:opacity-50' 
                  : 'bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 disabled:opacity-50'
              }`}
            >
              <Download size={16} />
              Export Excel
            </button>
          </div>

          <div>
            <input 
              type="file" 
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
              className="hidden" 
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-body font-medium text-sm transition-all ${
                theme === 'dark' 
                  ? 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 shadow-lg' 
                  : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 shadow-lg'
              }`}
            >
              <Upload size={16} />
              {isImporting ? 'Importing...' : 'Bulk Import (Excel/CSV)'}
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-auto p-0">
          {registrations.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead className={`sticky top-0 font-heading font-semibold text-xs uppercase tracking-wider ${
                theme === 'dark' ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-600'
              }`}>
                <tr>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Name</th>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Email</th>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Reg. No</th>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Phone</th>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Course</th>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Section</th>
                  <th className="p-4 border-b dark:border-gray-800 whitespace-nowrap">Registered</th>
                  <th className="p-4 border-b dark:border-gray-800 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="font-body text-sm divide-y divide-gray-200 dark:divide-gray-800">
                {registrations.map((reg) => (
                  <tr 
                    key={reg._id} 
                    className={`transition-colors ${
                      theme === 'dark' 
                        ? 'hover:bg-gray-800/50 text-gray-300' 
                        : 'hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    {editingId === reg._id ? (
                      <>
                        <td className="p-2 whitespace-nowrap">
                          <input type="text" value={editData.name} onChange={e => setEditData({...editData, name: e.target.value})} className={`w-full px-2 py-1 text-sm bg-transparent border rounded focus:outline-none ${theme === 'dark' ? 'border-gray-600 focus:border-neon-blue' : 'border-gray-300 focus:border-blue-500'}`}/>
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <input type="email" value={editData.email} onChange={e => setEditData({...editData, email: e.target.value})} className={`w-full px-2 py-1 text-sm bg-transparent border rounded focus:outline-none ${theme === 'dark' ? 'border-gray-600 focus:border-neon-blue' : 'border-gray-300 focus:border-blue-500'}`}/>
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <input type="text" value={editData.registrationNo} onChange={e => setEditData({...editData, registrationNo: e.target.value})} className={`w-full px-2 py-1 text-sm font-mono bg-transparent border rounded focus:outline-none ${theme === 'dark' ? 'border-gray-600 focus:border-neon-blue' : 'border-gray-300 focus:border-blue-500'}`}/>
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <input type="text" value={editData.phoneNumber} onChange={e => setEditData({...editData, phoneNumber: e.target.value})} className={`w-full px-2 py-1 text-sm bg-transparent border rounded focus:outline-none ${theme === 'dark' ? 'border-gray-600 focus:border-neon-blue' : 'border-gray-300 focus:border-blue-500'}`}/>
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <input type="text" value={editData.course} onChange={e => setEditData({...editData, course: e.target.value})} className={`w-full px-2 py-1 text-sm bg-transparent border rounded focus:outline-none ${theme === 'dark' ? 'border-gray-600 focus:border-neon-blue' : 'border-gray-300 focus:border-blue-500'}`}/>
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <input type="text" value={editData.section} onChange={e => setEditData({...editData, section: e.target.value})} className={`w-full px-2 py-1 text-sm bg-transparent border rounded focus:outline-none ${theme === 'dark' ? 'border-gray-600 focus:border-neon-blue' : 'border-gray-300 focus:border-blue-500'}`}/>
                        </td>
                        <td className="p-4 whitespace-nowrap opacity-50">
                          {formatLocDate(reg.registeredAt || reg.registrationDate || reg.createdAt)}
                        </td>
                        <td className="p-4 text-right flex items-center justify-end gap-1">
                          <button onClick={() => handleSaveEdit(reg._id)} className={`p-1.5 rounded-lg transition-colors ${theme === 'dark' ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30' : 'bg-green-100 text-green-600 hover:bg-green-200'}`} title="Save Changes"><Check size={16} /></button>
                          <button onClick={cancelEdit} className={`p-1.5 rounded-lg transition-colors ${theme === 'dark' ? 'bg-gray-700 text-gray-400 hover:bg-gray-600' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`} title="Cancel"><X size={16} /></button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-4 whitespace-nowrap font-medium">
                          {reg.name || reg.userId?.name || 'N/A'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {reg.email || reg.userId?.email || 'N/A'}
                        </td>
                        <td className="p-4 whitespace-nowrap font-mono text-sm">
                          {reg.registrationNo || reg.userId?.registrationNo || 'N/A'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {reg.phoneNumber || reg.phone || reg.userId?.phone || 'N/A'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {reg.course || reg.department || 'N/A'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {reg.section || 'N/A'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {formatLocDate(reg.registeredAt || reg.registrationDate || reg.createdAt)}
                        </td>
                        <td className="p-4 text-right flex items-center justify-end gap-1">
                          <button
                            onClick={() => startEdit(reg)}
                            className={`p-2 rounded-lg transition-colors ${
                              theme === 'dark' 
                                ? 'text-blue-400 hover:bg-blue-400/10' 
                                : 'text-blue-600 hover:bg-blue-50'
                            }`}
                            title="Edit Registration"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteRegistration(reg._id)}
                            className={`p-2 rounded-lg transition-colors ${
                              theme === 'dark' 
                                ? 'text-red-400 hover:bg-red-400/10' 
                                : 'text-red-600 hover:bg-red-50'
                            }`}
                            title="Delete Registration"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 text-center h-48">
              <AlertCircle size={48} className={`mb-4 ${theme === 'dark' ? 'text-gray-700' : 'text-gray-300'}`} />
              <p className={`font-heading font-medium text-lg ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                No registrations yet
              </p>
              <p className={`font-body text-sm mt-1 max-w-sm ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>
                When users register for this event, they will appear here. Or use the Bulk Import option above.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RegistrationsModal;
