import React, { useRef, useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Edit, 
  UploadCloud, 
  Search,
  Award,
  Calendar,
  User,
  Loader2,
  File as FileIcon
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { uploadToImageKit } from '../../utils/imageUpload';
import { certificatesAPI } from '../../utils/api';
import Swal from 'sweetalert2';

const CertificatesTable = ({ 
  certificates, 
  theme, 
  onCreate, 
  onEdit, 
  onDelete, 
  onBulkUpload,
  loading 
}) => {
  const fileInputRef = useRef(null);
  const zipInputRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0, active: false });

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary', cellDates: true });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        // raw: false formats cells (dates as strings); defval: '' fills empty cells
        const data = XLSX.utils.sheet_to_json(ws, { raw: false, defval: '' });
        
        // Debug: log column names from first row so we can verify mapping
        if (data.length > 0) {
          console.log('📋 Excel columns detected:', Object.keys(data[0]));
          console.log('📋 First row sample:', data[0]);
        }
        
        if (data && data.length > 0) {
          await onBulkUpload(data);
        } else {
          alert('No valid data found in the selected file.');
        }
      } catch (err) {
        console.error('Error parsing file:', err);
        alert('Failed to parse file. Please ensure it is a valid CSV or Excel file.');
      } finally {
        setIsProcessing(false);
        // Reset input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleZipUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    let JSZip;
    try {
      // Dynamic import to avoid crash if not installed
      const jszipModule = await import('jszip');
      JSZip = jszipModule.default || jszipModule;
    } catch (err) {
      Swal.fire({
        title: 'Missing Dependency',
        text: 'The "jszip" package is required for ZIP processing. Please run "npm install jszip" in your terminal.',
        icon: 'warning'
      });
      return;
    }

    setIsProcessing(true);
    const zip = new JSZip();

    try {
      const contents = await zip.loadAsync(file);
      const files = Object.keys(contents.files).filter(name => 
        !contents.files[name].dir && 
        (name.toLowerCase().endsWith('.pdf') || 
         name.toLowerCase().endsWith('.jpg') || 
         name.toLowerCase().endsWith('.jpeg') || 
         name.toLowerCase().endsWith('.png'))
      );

      if (files.length === 0) {
        Swal.fire('Error', 'No valid certificate files (PDF/Images) found in the ZIP.', 'error');
        setIsProcessing(false);
        return;
      }

      setUploadProgress({ current: 0, total: files.length, active: true });
      let successCount = 0;
      let failCount = 0;
      let failedRegs = [];

      for (let i = 0; i < files.length; i++) {
        const fullPath = files[i];
        const fileNameBasename = fullPath.split('/').pop();

        // Skip macOS metadata files and hidden files
        if (fullPath.includes('__MACOSX') || fileNameBasename.startsWith('._')) {
          console.log(`⏭️ Skipping system file: ${fullPath}`);
          continue;
        }

        setUploadProgress(prev => ({ ...prev, current: i + 1 }));

        try {
          const baseName = fileNameBasename.split('.').shift();
          const extension = fileNameBasename.split('.').pop().toLowerCase();
          
          const parts = baseName.split('_');
          const regNo = parts[parts.length - 1]?.trim().toUpperCase();

          if (!regNo) {
            console.warn(`Could not extract registration number from: ${fullPath}`);
            failCount++;
            continue;
          }

          const existingCert = certificates.find(c => c.regNo?.toUpperCase() === regNo);
          
          if (!existingCert) {
            console.warn(`No record found for registration number: ${regNo}`);
            failedRegs.push(regNo);
            failCount++;
            continue;
          }

          // Add a small delay between uploads to improve stability
          await new Promise(resolve => setTimeout(resolve, 200));

          // Detect correct MIME type
          let mimeType = 'application/octet-stream';
          if (extension === 'pdf') mimeType = 'application/pdf';
          else if (extension === 'jpg' || extension === 'jpeg') mimeType = 'image/jpeg';
          else if (extension === 'png') mimeType = 'image/png';

          const fileBlob = await contents.files[fullPath].async('blob');
          const fileToUpload = new File([fileBlob], fileNameBasename, { type: mimeType });

          console.log(`🚀 Uploading ${fileNameBasename} (${mimeType}) for ${regNo}...`);

          const uploadResult = await uploadToImageKit(fileToUpload, { 
            folder: 'certificates',
            compress: extension !== 'pdf'
          });

          await certificatesAPI.update(existingCert.id, { 
            certificateUrl: uploadResult.url 
          });

          console.log(`✅ Linked ${regNo} to ${uploadResult.url}`);
          successCount++;
        } catch (error) {
          console.error(`❌ Error processing ${fullPath}:`, error);
          failCount++;
        }
      }

      const failMsg = failedRegs.length > 0 
        ? `\n\nFailed to match Registration Numbers: ${failedRegs.join(', ')}`
        : '';

      Swal.fire({
        title: 'Upload Complete',
        text: `Successfully processed ${successCount} certificates. ${failCount} failed.${failMsg}`,
        icon: successCount > 0 ? 'success' : 'error',
        background: theme === 'dark' ? '#111827' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000'
      });

      // Refresh data
      window.location.reload(); 

    } catch (err) {
      console.error('ZIP Error:', err);
      Swal.fire('Error', 'Failed to process ZIP file.', 'error');
    } finally {
      setIsProcessing(false);
      setUploadProgress({ current: 0, total: 0, active: false });
      if (zipInputRef.current) zipInputRef.current.value = '';
    }
  };

  const filteredCertificates = certificates.filter(cert => 
    String(cert.certificateNo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    String(cert.participantName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    String(cert.eventName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    String(cert.regNo || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header section with Bulk Upload and Create buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            Certificates Management
          </h2>
          <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Issue, verify, and track participant certificates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* File input for Bulk Upload */}
          <input 
            type="file" 
            accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
            className="hidden" 
            ref={fileInputRef}
            onChange={handleFileUpload}
          />
          <input 
            type="file" 
            accept=".zip" 
            className="hidden" 
            ref={zipInputRef}
            onChange={handleZipUpload}
          />
          <button
            onClick={() => zipInputRef.current?.click()}
            disabled={loading || isProcessing}
            className={`flex items-center gap-2 px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-body font-bold transition-all disabled:opacity-50 ${
              theme === 'dark'
                ? 'bg-neon-pink/20 text-neon-pink border border-neon-pink/30 hover:bg-neon-pink/30'
                : 'bg-pink-50 text-pink-700 border border-pink-200 hover:bg-pink-100'
            }`}
          >
            {isProcessing || loading ? <Loader2 size={20} className="animate-spin" /> : <UploadCloud size={20} />}
            {uploadProgress.active ? `Uploading (${uploadProgress.current}/${uploadProgress.total})` : 'Bulk Upload Files (ZIP)'}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || isProcessing}
            className={`flex items-center gap-2 px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-body font-bold transition-all disabled:opacity-50 ${
              theme === 'dark'
                ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/30 hover:bg-neon-purple/30'
                : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100'
            }`}
          >
            {isProcessing || loading ? <Loader2 size={20} className="animate-spin" /> : <UploadCloud size={20} />}
            {isProcessing || loading ? 'Uploading...' : 'Bulk Upload Data (CSV/Excel)'}
          </button>
          <button
            onClick={() => onCreate('certificate')}
            disabled={loading}
            className={`flex items-center gap-2 px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-body font-bold transition-all ${
              theme === 'dark'
                ? 'bg-neon-blue text-white shadow-neon hover:shadow-neon-lg'
                : 'bg-blue-600 text-white shadow-lg hover:bg-blue-700'
            }`}
          >
            <Plus size={20} />
            Add Manually
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${
        theme === 'dark' ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
      }`}>
        <Search size={20} className="text-gray-400" />
        <input 
          type="text"
          placeholder="Search by certificate number, name, or event..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`flex-1 bg-transparent outline-none font-body text-sm ${
            theme === 'dark' ? 'text-white placeholder-gray-500' : 'text-gray-900 placeholder-gray-400'
          }`}
        />
      </div>

      {/* Table Section */}
      <div className={`rounded-xl overflow-hidden border ${theme === 'dark' ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-sm">
            <thead className={`text-xs uppercase font-heading ${theme === 'dark' ? 'bg-gray-800 text-gray-400' : 'bg-gray-50 text-gray-600'}`}>
              <tr>
                <th className="px-6 py-4 font-bold">Cert No.</th>
                <th className="px-6 py-4 font-bold">Reg No.</th>
                <th className="px-6 py-4 font-bold">Participant</th>
                <th className="px-6 py-4 font-bold">Event & Date</th>
                <th className="px-6 py-4 font-bold">Position</th>
                <th className="px-6 py-4 font-bold">File</th>
                <th className="px-6 py-4 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500 font-body">Loading certificates...</td>
                </tr>
              ) : filteredCertificates.length > 0 ? (
                filteredCertificates.map(cert => (
                  <tr key={cert.id} className={`transition-colors ${theme === 'dark' ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50'}`}>
                    <td className="px-6 py-4 font-mono font-medium text-neon-blue">
                      {cert.certificateNo}
                    </td>
                    <td className="px-6 py-4 font-mono text-gray-400">
                      {cert.regNo || '-'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <User size={14} className="text-gray-400" />
                        <span className={theme === 'dark' ? 'text-gray-300' : 'text-gray-900'}>{cert.participantName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <Award size={14} className="text-purple-400" />
                          <span className={`font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-900'}`}>{cert.eventName}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Calendar size={12} />
                          {cert.date}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {cert.position ? (
                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                          theme === 'dark' ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/30' : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
                        }`}>
                          {cert.position}
                        </span>
                      ) : <span className="text-gray-500">-</span>}
                    </td>
                    <td className="px-6 py-4">
                      {cert.certificateUrl ? (
                        <a 
                          href={cert.certificateUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-neon-blue hover:text-neon-cyan transition-colors"
                        >
                          <FileIcon size={14} />
                          <span className="text-xs font-semibold">View</span>
                        </a>
                      ) : (
                        <span className="text-xs text-gray-500 italic">Not Uploaded</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onEdit(cert, 'certificate')}
                          className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-gray-700 text-gray-400 hover:text-white' : 'hover:bg-gray-100 text-gray-600 hover:text-gray-900'}`}
                          title="Edit"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => onDelete(cert.id, 'certificate', cert.certificateNo)}
                          className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-50 text-red-600'}`}
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center">
                    <Award size={48} className="mx-auto text-gray-500 mb-4 opacity-20" />
                    <p className="text-gray-500 font-body">No certificates found.</p>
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

export default CertificatesTable;
