import { useState, useEffect, useRef } from 'react';
import { UserPlus, CheckCircle, AlertCircle, Upload, X, ArrowRight, ArrowLeft, User, Mail, Phone, BookOpen, Link as LinkIcon, Camera } from 'lucide-react';
import { gsap } from 'gsap';
import Footer from '../components/Footer';
import { submissionsAPI } from '../utils/api';
import { useTheme } from '../context/ThemeContext';

const JoinUs = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    registrationNumber: '',
    phone: '',
    whatsapp: '',
    course: '',
    department: '',
    section: '',
    year: '',
    github: '',
    linkedin: '',
    portfolio: '',
    photo: '',
  });
  const [photoPreview, setPhotoPreview] = useState(null);
  const fileInputRef = useRef(null);
  const [sameAsPhone, setSameAsPhone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const { theme } = useTheme();

  const [courseType, setCourseType] = useState('');
  const [deptType, setDeptType] = useState('');
  const [yearType, setYearType] = useState('');
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 4;

  useEffect(() => {
    if (!formData.course) setCourseType('');
    if (!formData.department) setDeptType('');
    if (!formData.year) setYearType('');
  }, [formData.course, formData.department, formData.year]);

  useEffect(() => {
    gsap.fromTo('.form-container',
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }
    );
  }, []);

  useEffect(() => {
    if (sameAsPhone) {
      setFormData(prev => ({ ...prev, whatsapp: prev.phone }));
    }
  }, [sameAsPhone, formData.phone]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'phone' && sameAsPhone) {
      setFormData(prev => ({ ...prev, whatsapp: value }));
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Image size should be less than 5MB' });
      return;
    }

    try {
      setMessage({ type: 'info', text: 'Uploading image...' });
      const { uploadToImageKit } = await import('../utils/imageUpload');
      const { url } = await uploadToImageKit(file, {
        fileName: `join_us_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`,
        folder: '/join_requests'
      });

      setFormData(prev => ({ ...prev, photo: url }));
      setPhotoPreview(url);
      setMessage({ type: 'success', text: 'Image uploaded successfully!' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (error) {
      console.error('Error uploading image:', error);
      setMessage({ type: 'error', text: 'Failed to upload image. Please try again.' });
    }
  };

  const removePhoto = () => {
    setFormData(prev => ({ ...prev, photo: '' }));
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validateStep = (step) => {
    if (step === 1) return formData.name && formData.photo;
    if (step === 2) return formData.email && formData.registrationNumber && formData.phone && formData.whatsapp;
    if (step === 3) return formData.course && formData.department && formData.section && formData.year;
    return true;
  };

  const nextStep = () => {
    if (validateStep(currentStep) && currentStep < totalSteps) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo({ top: 300, behavior: 'smooth' });
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
      window.scrollTo({ top: 300, behavior: 'smooth' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await submissionsAPI.create(formData);
      setMessage({
        type: 'success',
        text: 'Application submitted successfully! We will review your application soon.'
      });
      setFormData({
        name: '', email: '', registrationNumber: '', phone: '', whatsapp: '',
        course: '', department: '', section: '', year: '', batch: '',
        github: '', linkedin: '', portfolio: '', photo: '',
      });
      setSameAsPhone(false);
      setPhotoPreview(null);
      setCurrentStep(1);
      if (fileInputRef.current) fileInputRef.current.value = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      let errorMessage = 'Failed to submit application. Please try again.';
      if (error.response) {
        const responseData = error.response.data;
        if (responseData?.error === 'DUPLICATE_REGISTRATION') {
          errorMessage = 'This registration number is already registered.';
        } else if (responseData?.error === 'DUPLICATE_EMAIL') {
          errorMessage = 'This email is already registered.';
        } else {
          errorMessage = responseData?.message || errorMessage;
        }
      } else if (error.request) {
        errorMessage = 'Unable to connect to server. Please check your internet connection.';
      }
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const batchYears = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const steps = [
    { icon: User, label: 'Personal' },
    { icon: Mail, label: 'Contact' },
    { icon: BookOpen, label: 'Academic' },
    { icon: LinkIcon, label: 'Links' },
  ];

  const inputClasses = `w-full px-4 py-3 border rounded-xl font-body transition-all duration-300 ${theme === 'dark'
    ? 'bg-gray-900/50 border-gray-700 text-white placeholder:text-gray-500 focus:border-neon-cyan focus:bg-gray-900/70 focus:ring-2 focus:ring-neon-cyan/20'
    : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
    } focus:outline-none`;

  const labelClasses = `block text-sm font-body font-medium mb-2 ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`;

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-black' : 'bg-white'}`}>
      {/* Hero Section */}
      <section className="pt-28 sm:pt-32 pb-10 sm:pb-12 px-4 relative overflow-hidden">
        <div className={`absolute inset-0 ${theme === 'dark'
          ? 'bg-gradient-radial from-neon-purple/10 via-transparent to-transparent'
          : 'bg-gradient-radial from-purple-100/30 via-transparent to-transparent'
          }`}></div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-3 mb-4 sm:mb-6">
            <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center ${theme === 'dark' ? 'bg-neon-purple/20' : 'bg-purple-100'}`}>
              <UserPlus className={theme === 'dark' ? 'text-neon-purple' : 'text-purple-600'} size={28} />
            </div>
          </div>
          <h1 className={`text-4xl sm:text-6xl md:text-8xl font-heading font-bold mb-4 sm:mb-6 animate-float ${theme === 'dark' ? 'gradient-text' : 'text-gray-900'
            }`}>
            Join The Team
          </h1>
          <p className={`text-base sm:text-xl md:text-2xl font-body max-w-2xl mx-auto px-4 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
            }`}>
            Become a part of Bodh Script Club and shape the future of technology
          </p>
        </div>
      </section>

      {/* Step Indicator */}
      <section className="px-4 pb-8">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              const isActive = currentStep === idx + 1;
              const isCompleted = currentStep > idx + 1;
              return (
                <div key={idx} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all duration-300 ${isCompleted
                      ? 'bg-gradient-to-r from-neon-blue to-neon-purple text-white'
                      : isActive
                        ? theme === 'dark'
                          ? 'bg-neon-blue/20 border-2 border-neon-blue text-neon-blue'
                          : 'bg-blue-100 border-2 border-blue-600 text-blue-600'
                        : theme === 'dark'
                          ? 'bg-gray-800 border-2 border-gray-700 text-gray-500'
                          : 'bg-gray-100 border-2 border-gray-300 text-gray-400'
                      }`}>
                      {isCompleted ? <CheckCircle size={20} /> : <Icon size={20} />}
                    </div>
                    <span className={`text-xs mt-2 font-body hidden sm:block ${isActive
                      ? theme === 'dark' ? 'text-neon-blue' : 'text-blue-600'
                      : theme === 'dark' ? 'text-gray-500' : 'text-gray-400'
                      }`}>{step.label}</span>
                  </div>
                  {idx < steps.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-2 sm:mx-4 transition-all duration-300 ${currentStep > idx + 1
                      ? 'bg-gradient-to-r from-neon-blue to-neon-purple'
                      : theme === 'dark' ? 'bg-gray-800' : 'bg-gray-200'
                      }`}></div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Form Section */}
      <section className="py-8 px-4 pb-20">
        <div className="max-w-3xl mx-auto form-container">
          <div className={`rounded-3xl p-6 sm:p-8 md:p-12 border ${theme === 'dark'
            ? 'glass-effect border-gray-800'
            : 'bg-white border-gray-200 shadow-lg'
            }`}>
            {message.text && (
              <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 border animate-fadeIn ${message.type === 'success'
                ? theme === 'dark' ? 'bg-green-500/10 border-green-500/30' : 'bg-green-50 border-green-300'
                : theme === 'dark' ? 'bg-red-500/10 border-red-500/30' : 'bg-red-50 border-red-300'
                }`}>
                {message.type === 'success' ? (
                  <CheckCircle className={theme === 'dark' ? 'text-green-500' : 'text-green-600'} size={24} />
                ) : (
                  <AlertCircle className={theme === 'dark' ? 'text-red-500' : 'text-red-600'} size={24} />
                )}
                <p className={`font-body text-sm ${message.type === 'success'
                  ? theme === 'dark' ? 'text-green-400' : 'text-green-700'
                  : theme === 'dark' ? 'text-red-400' : 'text-red-700'
                  }`}>{message.text}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step 1: Personal Info */}
              {currentStep === 1 && (
                <div className="space-y-6 animate-fadeIn">
                  <h2 className={`text-2xl sm:text-3xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    Personal Information
                  </h2>
                  <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    Tell us about yourself
                  </p>

                  {/* Photo Upload */}
                  <div className="flex justify-center mb-6">
                    <div className="relative group">
                      <div className={`w-32 h-32 sm:w-36 sm:h-36 rounded-full border-2 border-dashed flex items-center justify-center overflow-hidden transition-all ${theme === 'dark'
                        ? 'border-gray-600 bg-gray-900/50 hover:border-neon-cyan'
                        : 'border-gray-300 bg-gray-50 hover:border-blue-500'
                        }`}>
                        {photoPreview ? (
                          <>
                            <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Camera className="text-white" size={24} />
                            </div>
                          </>
                        ) : (
                          <div className="text-center p-2">
                            <Upload size={24} className={`mx-auto mb-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`} />
                            <p className={`text-[10px] uppercase font-bold tracking-wider ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`}>Upload</p>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        accept="image/*"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer rounded-full"
                      />
                      {photoPreview && (
                        <button
                          type="button"
                          onClick={removePhoto}
                          className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-1.5 shadow-md hover:bg-red-600 transition-transform hover:scale-110 z-10"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className={labelClasses}>Full Name <span className="text-red-400">*</span></label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      className={inputClasses}
                      placeholder="Enter your full name"
                    />
                  </div>
                </div>
              )}

              {/* Step 2: Contact Info */}
              {currentStep === 2 && (
                <div className="space-y-6 animate-fadeIn">
                  <h2 className={`text-2xl sm:text-3xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    Contact Details
                  </h2>
                  <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    How can we reach you?
                  </p>

                  <div>
                    <label className={labelClasses}>Email Address <span className="text-red-400">*</span></label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className={inputClasses}
                      placeholder="your.email@example.com"
                    />
                  </div>

                  <div>
                    <label className={labelClasses}>Registration Number <span className="text-red-400">*</span></label>
                    <input
                      type="text"
                      name="registrationNumber"
                      value={formData.registrationNumber}
                      onChange={handleChange}
                      required
                      className={inputClasses}
                      placeholder="Enter your registration number"
                    />
                    <p className={`text-xs mt-1 font-body ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
                      Each registration number can only be used once
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClasses}>Phone Number <span className="text-red-400">*</span></label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        required
                        className={inputClasses}
                        placeholder="10-digit phone number"
                      />
                    </div>
                    <div>
                      <label className={labelClasses}>WhatsApp Number <span className="text-red-400">*</span></label>
                      <input
                        type="tel"
                        name="whatsapp"
                        value={formData.whatsapp}
                        onChange={handleChange}
                        required
                        disabled={sameAsPhone}
                        className={`${inputClasses} disabled:opacity-50 disabled:cursor-not-allowed`}
                        placeholder="WhatsApp number"
                      />
                    </div>
                  </div>

                  <div className={`flex items-center gap-3 p-4 rounded-xl border ${theme === 'dark'
                    ? 'bg-gray-900/30 border-gray-800'
                    : 'bg-gray-50 border-gray-200'
                    }`}>
                    <input
                      type="checkbox"
                      id="sameAsPhone"
                      checked={sameAsPhone}
                      onChange={(e) => setSameAsPhone(e.target.checked)}
                      className={`w-5 h-5 rounded cursor-pointer ${theme === 'dark'
                        ? 'border-gray-600 bg-gray-900 text-neon-cyan focus:ring-neon-cyan'
                        : 'border-gray-300 bg-white text-blue-600 focus:ring-blue-500'
                        }`}
                    />
                    <label htmlFor="sameAsPhone" className={`text-sm font-body cursor-pointer select-none ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                      WhatsApp number is same as phone number
                    </label>
                  </div>
                </div>
              )}

              {/* Step 3: Academic Info */}
              {currentStep === 3 && (
                <div className="space-y-6 animate-fadeIn">
                  <h2 className={`text-2xl sm:text-3xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    Academic Details
                  </h2>
                  <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    Tell us about your studies
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClasses}>Course <span className="text-red-400">*</span></label>
                      <select
                        value={courseType}
                        onChange={(e) => {
                          setCourseType(e.target.value);
                          const val = e.target.value === 'Others' ? '' : e.target.value;
                          handleChange({ target: { name: 'course', value: val } });
                        }}
                        required
                        className={inputClasses}
                      >
                        <option value="">Select Course</option>
                        <option value="BCA">BCA</option>
                        <option value="MCA">MCA</option>
                        <option value="MSC">MSC</option>
                        <option value="BCA AI&ML">BCA AI&ML</option>
                        <option value="Others">Others</option>
                      </select>
                      {courseType === 'Others' && (
                        <input
                          type="text"
                          name="course"
                          value={formData.course}
                          onChange={handleChange}
                          required
                          className={`${inputClasses} mt-2`}
                          placeholder="Specify your course"
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelClasses}>Department <span className="text-red-400">*</span></label>
                      <select
                        value={deptType}
                        onChange={(e) => {
                          setDeptType(e.target.value);
                          const val = e.target.value === 'Others' ? '' : e.target.value;
                          handleChange({ target: { name: 'department', value: val } });
                        }}
                        required
                        className={inputClasses}
                      >
                        <option value="">Select Department</option>
                        <option value="School of computer application">School of computer application</option>
                        <option value="Others">Others</option>
                      </select>
                      {deptType === 'Others' && (
                        <input
                          type="text"
                          name="department"
                          value={formData.department}
                          onChange={handleChange}
                          required
                          className={`${inputClasses} mt-2`}
                          placeholder="Specify your department"
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelClasses}>Section <span className="text-red-400">*</span></label>
                      <input
                        type="text"
                        name="section"
                        value={formData.section}
                        onChange={handleChange}
                        required
                        className={inputClasses}
                        placeholder="e.g., D2523"
                      />
                    </div>

                    <div>
                      <label className={labelClasses}>Year <span className="text-red-400">*</span></label>
                      <select
                        value={yearType}
                        onChange={(e) => {
                          setYearType(e.target.value);
                          const val = e.target.value === 'Others' ? '' : e.target.value;
                          handleChange({ target: { name: 'year', value: val } });
                        }}
                        required
                        className={inputClasses}
                      >
                        <option value="">Select Year</option>
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                        <option value="Others">Others</option>
                      </select>
                      {yearType === 'Others' && (
                        <input
                          type="text"
                          name="year"
                          value={formData.year}
                          onChange={handleChange}
                          required
                          className={`${inputClasses} mt-2`}
                          placeholder="Specify your year"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className={labelClasses}>Batch Year <span className="text-red-400">*</span></label>
                    <select
                      name="batch"
                      value={formData.batch}
                      onChange={handleChange}
                      required
                      className={inputClasses}
                    >
                      <option value="">Select batch year</option>
                      {batchYears.map(year => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Step 4: Links */}
              {currentStep === 4 && (
                <div className="space-y-6 animate-fadeIn">
                  <h2 className={`text-2xl sm:text-3xl font-heading font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    Social Links
                  </h2>
                  <p className={`text-sm font-body ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    Share your profiles (optional)
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className={labelClasses}>GitHub Profile</label>
                      <input
                        type="url"
                        name="github"
                        value={formData.github}
                        onChange={handleChange}
                        className={inputClasses}
                        placeholder="https://github.com/..."
                      />
                    </div>
                    <div>
                      <label className={labelClasses}>LinkedIn Profile</label>
                      <input
                        type="url"
                        name="linkedin"
                        value={formData.linkedin}
                        onChange={handleChange}
                        className={inputClasses}
                        placeholder="https://linkedin.com/in/..."
                      />
                    </div>
                    <div>
                      <label className={labelClasses}>Portfolio / Website</label>
                      <input
                        type="url"
                        name="portfolio"
                        value={formData.portfolio}
                        onChange={handleChange}
                        className={inputClasses}
                        placeholder="https://yourportfolio.com"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex gap-4 pt-4">
                {currentStep > 1 && (
                  <button
                    type="button"
                    onClick={prevStep}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl font-body font-semibold transition-all duration-300 ${theme === 'dark'
                      ? 'border border-gray-700 text-gray-300 hover:bg-gray-800'
                      : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                      }`}
                  >
                    <ArrowLeft size={18} />
                    Back
                  </button>
                )}

                {currentStep < totalSteps ? (
                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={!validateStep(currentStep)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 text-white font-heading font-semibold rounded-xl hover:shadow-lg hover:scale-[1.02] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    Next
                    <ArrowRight size={18} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 text-white font-heading font-semibold rounded-xl hover:shadow-lg hover:scale-[1.02] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Submitting...
                      </>
                    ) : (
                      <>
                        Submit Application
                        <CheckCircle size={18} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default JoinUs;
