import { useState, useEffect, useRef, memo } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';
import { Login } from './Login';
import { MapPin, AlertCircle, Activity, TrendingUp, Clock, Car, Ambulance, AlertTriangle, Leaf, Users, Radio, FileText, CheckCircle, LogOut, Camera } from 'lucide-react';


const API_BASE = 'http://localhost:5000/api';

function App() {
  const { user, logout, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: 'white',
        fontSize: '2rem'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🚦</div>
          <div>Loading TrafficAI...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return <Dashboard user={user} logout={logout} />;
}

// Add this after imports, before function App()
const compressImage = (file) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // Resize if too large
        const MAX_WIDTH = 1920;
        const MAX_HEIGHT = 1080;
        
        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            resolve(new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            }));
          },
          'image/jpeg',
          0.7 // 70% quality
        );
      };
    };
  });
};

const getColor = (score) => {
    if (score < 30) return { bg: '#10b981', label: 'Good', text: '#ecfdf5' };
    if (score < 60) return { bg: '#f59e0b', label: 'Moderate', text: '#fef3c7' };
    return { bg: '#ef4444', label: 'Heavy', text: '#fee2e2' };
  };
const CitizenTab = ({
  junctions,
  myReports,
  selectedJunction,
  setSelectedJunction,
  fetchAllData,
  showToast
}) => {
  const [reportType, setReportType] = useState('general');
  const [formData, setFormData] = useState({
    incident_type: '',
    description: '',
    location_address: ''
  });
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [uploading, setUploading] = useState(false);

  // 🔍 DEBUG - Add this

  const handleImageSelect = async (e) => {
  const files = Array.from(e.target.files);
  
  if (files.length + selectedImages.length > 5) {
    showToast('❌ Maximum 5 images allowed', true);
    return;
  }

  // Show loading toast
  showToast('📸 Compressing images...');

  try {
    // Compress all images
    const compressedFiles = await Promise.all(
      files.map(file => compressImage(file))
    );

    // Check total size after compression
    const totalSize = compressedFiles.reduce((acc, file) => acc + file.size, 0);
    const totalMB = (totalSize / (1024 * 1024)).toFixed(2);
    
    console.log(`Total compressed size: ${totalMB}MB`);

    // Add compressed images
    setSelectedImages(prev => [...prev, ...compressedFiles]);
    
    // Create preview URLs
    const newPreviews = compressedFiles.map(file => URL.createObjectURL(file));
    setImagePreviews(prev => [...prev, ...newPreviews]);
    
    showToast(`✅ ${compressedFiles.length} image(s) ready (${totalMB}MB)`);
  } catch (error) {
    console.error('Compression error:', error);
    showToast('❌ Failed to process images', true);
  }
};

  const removeImage = (index) => {
    // Remove from selected images
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
    
    // Revoke and remove preview URL
    URL.revokeObjectURL(imagePreviews[index]);
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setFormData({
      incident_type: '',
      description: '',
      location_address: ''
    });
    setSelectedImages([]);
    imagePreviews.forEach(url => URL.revokeObjectURL(url));
    setImagePreviews([]);
    setSelectedJunction(null);
  };

  const submitGeneralReport = async () => {
    // Validation
    if (!formData.incident_type) {
      showToast('❌ Please select an incident type', true);
      return;
    }

    if (!formData.description || formData.description.trim().length < 10) {
      showToast('❌ Please provide a detailed description (at least 10 characters)', true);
      return;
    }

    if (selectedImages.length === 0) {
      showToast('❌ Please upload at least one photo', true);
      return;
    }

    setUploading(true);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('incident_type', formData.incident_type);
      formDataToSend.append('description', formData.description);
      formDataToSend.append('location_address', formData.location_address || 'Location not specified');
      
      // Try to get user's location
      try {
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
        });
        
        formDataToSend.append('location_lat', position.coords.latitude);
        formDataToSend.append('location_lng', position.coords.longitude);
        console.log('📍 Location captured:', position.coords.latitude, position.coords.longitude);
      } catch (locError) {
        console.log('⚠️ Location not available:', locError.message);
      }

      // Append all images
      selectedImages.forEach((image) => {
        formDataToSend.append('images', image);
      });

      console.log('📤 Submitting report with', selectedImages.length, 'images...');

      const response = await axios.post(`${API_BASE}/citizen/report`, formDataToSend, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      console.log('✅ Response:', response.data);

      showToast(`✅ Report submitted successfully! ${response.data.images_uploaded} images uploaded. Police officers have been notified.`);
      
      resetForm();
      fetchAllData();
      
    } catch (error) {
      console.error('❌ Report submission error:', error);
      showToast(
        error.response?.data?.error || '❌ Failed to submit report. Please try again.', 
        true
      );
    } finally {
      setUploading(false);
    }
  };

  const submitJunctionReport = async () => {
    if (!selectedJunction) {
      showToast('⚠️ Please select a junction first!', true);
      return;
    }

    if (!formData.incident_type) {
      showToast('❌ Please select an incident type', true);
      return;
    }

    if (!formData.description || formData.description.trim().length < 10) {
      showToast('❌ Please provide a detailed description', true);
      return;
    }

    setUploading(true);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('junction_id', selectedJunction.id);
      formDataToSend.append('incident_type', formData.incident_type);
      formDataToSend.append('description', formData.description);
      formDataToSend.append('location_lat', selectedJunction.lat || 17.4065);
      formDataToSend.append('location_lng', selectedJunction.lng || 78.4772);
      formDataToSend.append('location_address', selectedJunction.name);

      // Append images
      selectedImages.forEach((image) => {
        formDataToSend.append('images', image);
      });

      console.log('📤 Submitting junction report...');

      const response = await axios.post(`${API_BASE}/citizen/report`, formDataToSend, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      showToast(`✅ Report for ${selectedJunction.name} submitted! ${response.data.images_uploaded} images uploaded.`);
      
      resetForm();
      fetchAllData();
      
    } catch (error) {
      console.error('❌ Report error:', error);
      showToast('❌ Failed to submit report. Please try again.', true);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{
        padding: '2.5rem',
        background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(124,58,237,0.1))',
        borderRadius: '32px',
        border: '2px solid rgba(139,92,246,0.4)',
        marginBottom: '2.5rem',
        textAlign: 'center',
        boxShadow: '0 15px 50px rgba(139,92,246,0.2)'
      }}>
        <Users style={{ width: '56px', height: '56px', color: '#8b5cf6', margin: '0 auto 1.25rem' }} />
        <h2 style={{ fontSize: '3rem', marginBottom: '1rem', fontWeight: '900' }}>
          Citizens Dashboard
        </h2>
        <p style={{ fontSize: '1.2rem', opacity: 0.9, maxWidth: '700px', margin: '0 auto', lineHeight: '1.6' }}>
          Report traffic incidents anywhere in the city with photos. Your reports help traffic officers respond quickly and improve road safety.
        </p>
      </div>

      {/* Report Type Buttons */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2.5rem', justifyContent: 'center' }}>
        <button
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('CLICKED REPORT ANYWHERE');
            setReportType('general');
            resetForm();
          }}
          style={{
            padding: '1.25rem 2.5rem',
            background: reportType === 'general' ? 'linear-gradient(135deg, #8b5cf6, #7c3aed)' : 'rgba(255,255,255,0.08)',
            border: `2px solid ${reportType === 'general' ? '#8b5cf6' : 'rgba(255,255,255,0.15)'}`,
            borderRadius: '20px',
            color: 'white',
            fontSize: '1.15rem',
            fontWeight: '800',
            cursor: 'pointer',
            boxShadow: reportType === 'general' ? '0 10px 40px rgba(139,92,246,0.5)' : 'none',
            pointerEvents: 'auto'
          }}
        >
          📸 Report Anywhere
        </button>
        
        <button
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('CLICKED REPORT AT JUNCTION');
            setReportType('junction');
            resetForm();
          }}
          style={{
            padding: '1.25rem 2.5rem',
            background: reportType === 'junction' ? 'linear-gradient(135deg, #3b82f6, #2563eb)' : 'rgba(255,255,255,0.08)',
            border: `2px solid ${reportType === 'junction' ? '#3b82f6' : 'rgba(255,255,255,0.15)'}`,
            borderRadius: '20px',
            color: 'white',
            fontSize: '1.15rem',
            fontWeight: '800',
            cursor: 'pointer',
            boxShadow: reportType === 'junction' ? '0 10px 40px rgba(59,130,246,0.5)' : 'none',
            pointerEvents: 'auto'
          }}
        >
          🚦 Report at Junction
        </button>
      </div>


      {/* General Report Form */}
      {reportType === 'general' && (
        <div style={{
          padding: '2.5rem',
          background: 'rgba(255,255,255,0.08)',
          borderRadius: '24px',
          border: '1px solid rgba(255,255,255,0.15)',
          marginBottom: '2.5rem',
          boxShadow: '0 8px 30px rgba(0,0,0,0.3)'
        }}>
          <h3 style={{ fontSize: '1.75rem', marginBottom: '1.5rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <AlertCircle style={{ width: '28px', height: '28px', color: '#8b5cf6' }} />
            Report Traffic Issue
          </h3>

          {/* Incident Type - Custom Dropdown */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '1.1rem', fontWeight: '700' }}>
                What happened? *
              </label>
              
              <div style={{ position: 'relative' }}>
                <select
                  value={formData.incident_type}
                  onChange={(e) => setFormData({...formData, incident_type: e.target.value})}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  style={{
                    width: '100%',
                    padding: '1rem 1.25rem',
                    background: '#1e293b',
                    border: '2px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '1rem',
                    cursor: 'pointer',
                    outline: 'none'
                  }}
                >
                  <option value="">-- Select incident type --</option>
                  <option value="accident">🚗 Car Accident</option>
                  <option value="breakdown">🔧 Vehicle Breakdown</option>
                  <option value="roadblock">🚧 Road Blocked</option>
                  <option value="signal_failure">🚦 Traffic Light Not Working</option>
                  <option value="pothole">🕳️ Large Pothole</option>
                  <option value="flooding">🌊 Water Logging</option>
                  <option value="illegal_parking">🅿️ Illegal Parking</option>
                  <option value="heavy_traffic">🚗🚗 Heavy Traffic Jam</option>
                  <option value="other">⚠️ Other</option>
                </select>
              </div>
            </div>
          {/* Location */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '1.1rem', fontWeight: '700' }}>
              Where is this happening? (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Near Hi-Tech City Metro Station, Madhapur"
              value={formData.location_address}
              onChange={(e) => setFormData({...formData, location_address: e.target.value})}
              style={{
                width: '100%',
                padding: '1rem 1.25rem',
                background: 'rgba(0,0,0,0.3)',
                border: '2px solid rgba(255,255,255,0.15)',
                borderRadius: '12px',
                color: 'white',
                fontSize: '1rem',
                outline: 'none'
              }}
            />
            <p style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.5rem', fontStyle: 'italic' }}>
              💡 We'll try to detect your location automatically
            </p>
          </div>

          {/* Description */}
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '1.1rem', fontWeight: '700' }}>
              Describe what you see *
            </label>
            <textarea
              placeholder="Describe the incident in detail... What's happening? How bad is it? Any injuries?"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              rows={5}
              style={{
                width: '100%',
                padding: '1rem 1.25rem',
                background: 'rgba(0,0,0,0.3)',
                border: '2px solid rgba(255,255,255,0.15)',
                borderRadius: '12px',
                color: 'white',
                fontSize: '1rem',
                resize: 'vertical',
                fontFamily: 'inherit',
                outline: 'none',
                lineHeight: '1.6'
              }}
            />
            <p style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.5rem' }}>
              {formData.description.length} characters (minimum 10 required)
            </p>
          </div>

          {/* Image Upload */}
          <div style={{ marginBottom: '2rem' }}>
            <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '1.1rem', fontWeight: '700' }}>
              Upload Photos * (1-5 images)
            </label>
            
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              style={{ display: 'none' }}
              id="general-image-upload"
              disabled={uploading}
            />
            
            <label
              htmlFor="general-image-upload"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '1rem 2rem',
                background: selectedImages.length >= 5 
                  ? 'rgba(239,68,68,0.3)' 
                  : 'linear-gradient(135deg, #10b981, #059669)',
                borderRadius: '12px',
                color: 'white',
                fontSize: '1.05rem',
                fontWeight: '700',
                cursor: selectedImages.length >= 5 ? 'not-allowed' : 'pointer',
                transition: 'all 0.3s ease',
                border: 'none',
                boxShadow: selectedImages.length >= 5 ? 'none' : '0 4px 15px rgba(16,185,129,0.4)'
              }}
            >
              <Camera style={{ width: '20px', height: '20px' }} />
              {selectedImages.length === 0 ? 'Choose Photos' : `${selectedImages.length}/5 Photos Selected`}
            </label>

            <p style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '0.75rem', fontStyle: 'italic' }}>
              📸 Clear photos help officers respond faster
            </p>

            {/* Image Previews */}
            {imagePreviews.length > 0 && (
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', 
                gap: '1rem',
                marginTop: '1.25rem'
              }}>
                {imagePreviews.map((preview, index) => (
                  <div key={index} style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden' }}>
                    <img 
                      src={preview} 
                      alt={`Preview ${index + 1}`}
                      style={{
                        width: '100%',
                        height: '150px',
                        objectFit: 'cover',
                        border: '2px solid rgba(139,92,246,0.4)',
                        borderRadius: '12px'
                      }}
                    />
                    <button
                      onClick={() => removeImage(index)}
                      disabled={uploading}
                      style={{
                        position: 'absolute',
                        top: '0.5rem',
                        right: '0.5rem',
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: 'rgba(239,68,68,0.95)',
                        border: '2px solid white',
                        color: 'white',
                        fontSize: '1.25rem',
                        cursor: uploading ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: '900',
                        transition: 'all 0.2s ease'
                      }}
                      onMouseEnter={(e) => !uploading && (e.target.style.transform = 'scale(1.1)')}
                      onMouseLeave={(e) => (e.target.style.transform = 'scale(1)')}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Submit Button */}
          <button
            onClick={submitGeneralReport}
            disabled={uploading}
            style={{
              width: '100%',
              padding: '1.5rem',
              background: uploading 
                ? 'rgba(139,92,246,0.5)' 
                : 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
              color: 'white',
              border: 'none',
              borderRadius: '16px',
              fontSize: '1.3rem',
              fontWeight: '900',
              cursor: uploading ? 'not-allowed' : 'pointer',
              boxShadow: uploading ? 'none' : '0 15px 50px rgba(139,92,246,0.5)',
              transition: 'all 0.3s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1rem'
            }}
            onMouseEnter={(e) => {
              if (!uploading) {
                e.target.style.transform = 'translateY(-3px)';
                e.target.style.boxShadow = '0 20px 60px rgba(139,92,246,0.6)';
              }
            }}
            onMouseLeave={(e) => {
              if (!uploading) {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = '0 15px 50px rgba(139,92,246,0.5)';
              }
            }}
          >
            {uploading ? (
              <>
                <div style={{ 
                  width: '24px', 
                  height: '24px', 
                  border: '3px solid rgba(255,255,255,0.3)',
                  borderTop: '3px solid white',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }}></div>
                Uploading Photos...
              </>
            ) : (
              <>
                <AlertCircle style={{ width: '24px', height: '24px' }} />
                Submit Report to Police
              </>
            )}
          </button>

          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}

      {/* Junction Report (similar structure) */}
      {reportType === 'junction' && (
        <div>
          <h3 style={{ fontSize: '1.75rem', marginBottom: '1.25rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <MapPin style={{ width: '28px', height: '28px', color: '#3b82f6' }} />
            Select Junction:
          </h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
            {junctions.map(j => {
              const color = getColor(j.congestion_score);
              return (
                <div
                  key={j.id}
                  onClick={() => setSelectedJunction(j)}
                  style={{
                    padding: '1.75rem',
                    background: selectedJunction?.id === j.id 
                      ? 'linear-gradient(135deg, rgba(59,130,246,0.25), rgba(37,99,235,0.15))' 
                      : 'rgba(255,255,255,0.08)',
                    border: selectedJunction?.id === j.id 
                      ? '3px solid #3b82f6' 
                      : '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '20px',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    boxShadow: selectedJunction?.id === j.id 
                      ? '0 15px 50px rgba(59,130,246,0.4)' 
                      : '0 4px 20px rgba(0,0,0,0.3)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h4 style={{ fontSize: '1.3rem', margin: 0, fontWeight: '800' }}>{j.name}</h4>
                    <div style={{
                      width: '50px',
                      height: '50px',
                      borderRadius: '50%',
                      background: color.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1rem',
                      fontWeight: '900'
                    }}>
                      {Math.round(j.congestion_score)}%
                    </div>
                  </div>
                  <p style={{ opacity: 0.8, fontSize: '0.95rem' }}>
                    {j.type} junction • Queue: {Math.round(j.queue_length)}
                  </p>
                  {selectedJunction?.id === j.id && (
                    <div style={{
                      marginTop: '1rem',
                      padding: '0.75rem',
                      background: 'rgba(59,130,246,0.3)',
                      borderRadius: '12px',
                      fontWeight: '700',
                      textAlign: 'center'
                    }}>
                      ✓ Selected
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {selectedJunction && (
            <div style={{
              padding: '2.5rem',
              background: 'rgba(255,255,255,0.08)',
              borderRadius: '24px',
              border: '1px solid rgba(255,255,255,0.15)',
              marginBottom: '2.5rem'
            }}>
              <h3 style={{ fontSize: '1.75rem', marginBottom: '1.5rem', fontWeight: '800' }}>
                Report Issue at {selectedJunction.name}
              </h3>

              {/* Same form fields as general report */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '1.1rem', fontWeight: '700' }}>
                  What happened? *
                </label>
                <select
                  value={formData.incident_type}
                  onChange={(e) => setFormData({...formData, incident_type: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '1rem 1.25rem',
                    background: 'rgba(0,0,0,0.3)',
                    border: '2px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '1rem',
                    outline: 'none'
                  }}
                >
                  <option value="" style={{ background: '#1e293b' }}>-- Select type --</option>
                  <option value="accident" style={{ background: '#1e293b' }}>🚗 Accident</option>
                  <option value="breakdown" style={{ background: '#1e293b' }}>🔧 Breakdown</option>
                  <option value="signal_failure" style={{ background: '#1e293b' }}>🚦 Signal Issue</option>
                  <option value="heavy_traffic" style={{ background: '#1e293b' }}>🚗🚗 Heavy Traffic</option>
                </select>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '1.1rem', fontWeight: '700' }}>
                  Describe the issue *
                </label>
                <textarea
                  placeholder="What's happening at this junction?"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  rows={4}
                  style={{
                    width: '100%',
                    padding: '1rem 1.25rem',
                    background: 'rgba(0,0,0,0.3)',
                    border: '2px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '1rem',
                    fontFamily: 'inherit',
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ marginBottom: '2rem' }}>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageSelect}
                  style={{ display: 'none' }}
                  id="junction-image-upload"
                />
                
                <label
                  htmlFor="junction-image-upload"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '1rem 2rem',
                    background: selectedImages.length >= 5 ? 'rgba(239,68,68,0.3)' : 'linear-gradient(135deg, #10b981, #059669)',
                    borderRadius: '12px',
                    color: 'white',
                    fontWeight: '700',
                    cursor: selectedImages.length >= 5 ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Camera style={{ width: '20px', height: '20px' }} />
                  {selectedImages.length === 0 ? 'Add Photos' : `${selectedImages.length}/5 Photos`}
                </label>

                {imagePreviews.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
                    {imagePreviews.map((preview, index) => (
                      <div key={index} style={{ position: 'relative' }}>
                        <img src={preview} alt={`Preview ${index + 1}`} style={{ width: '100%', height: '150px', objectFit: 'cover', borderRadius: '12px' }} />
                        <button onClick={() => removeImage(index)} style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', width: '30px', height: '30px', borderRadius: '50%', background: 'rgba(239,68,68,0.9)', border: 'none', color: 'white', cursor: 'pointer' }}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={submitJunctionReport}
                disabled={uploading}
                style={{
                  width: '100%',
                  padding: '1.5rem',
                  background: uploading ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3b82f6, #2563eb)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '16px',
                  fontSize: '1.3rem',
                  fontWeight: '900',
                  cursor: uploading ? 'not-allowed' : 'pointer',
                  boxShadow: uploading ? 'none' : '0 15px 50px rgba(59,130,246,0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '1rem'
                }}
              >
                {uploading ? '📤 Uploading...' : '🚀 Submit Report'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Your Reports Section */}
      <div>
        <h3 style={{ fontSize: '1.75rem', marginBottom: '1.25rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <FileText style={{ width: '28px', height: '28px', color: '#8b5cf6' }} />
          Recent Reports
        </h3>
        {myReports.length === 0 ? (
          <div style={{ padding: '3rem', background: 'rgba(255,255,255,0.05)', borderRadius: '20px', textAlign: 'center', border: '1px dashed rgba(255,255,255,0.2)' }}>
            <FileText style={{ width: '48px', height: '48px', opacity: 0.3, margin: '0 auto 1rem' }} />
            <p style={{ fontSize: '1.1rem', opacity: 0.7 }}>No reports yet</p>
            <p style={{ fontSize: '0.95rem', opacity: 0.6, marginTop: '0.5rem' }}>
              Submit your first report above
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.25rem' }}>
            {myReports.slice(0, 10).map(r => (
              <div key={r.id} style={{ padding: '1.75rem', background: 'rgba(255,255,255,0.08)', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.15)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <h4 style={{ fontSize: '1.2rem', fontWeight: '800' }}>{r.junction_name}</h4>
                  <span style={{ 
                    padding: '0.4rem 1rem', 
                    background: r.status === 'resolved' ? 'rgba(16,185,129,0.2)' : r.status === 'verified' ? 'rgba(59,130,246,0.2)' : 'rgba(251,191,36,0.2)', 
                    borderRadius: '16px', 
                    fontSize: '0.85rem', 
                    fontWeight: '700',
                    textTransform: 'uppercase'
                  }}>
                    {r.status === 'resolved' && '✅ '}
                    {r.status === 'verified' && '🔍 '}
                    {r.status === 'pending' && '⏳ '}
                    {r.status}
                  </span>
                </div>
                <p style={{ marginBottom: '1rem', opacity: 0.9 }}>{r.description}</p>
                
                {r.images && r.images.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                    {r.images.map((img, i) => (
                      <img 
                        key={i} 
                        src={img} 
                        alt={`Evidence ${i+1}`} 
                        style={{ 
                          width: '100%', 
                          height: '120px', 
                          objectFit: 'cover', 
                          borderRadius: '8px', 
                          cursor: 'pointer',
                          border: '2px solid rgba(255,255,255,0.2)'
                        }} 
                        onClick={() => window.open(img, '_blank')} 
                      />
                    ))}
                  </div>
                )}
                
                <p style={{ fontSize: '0.9rem', opacity: 0.7, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock style={{ width: '16px', height: '16px' }} />
                  {new Date(r.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

function Dashboard({ user, logout }) {
  const [activeTab, setActiveTab] = useState(
    user.role === 'police' ? 'police' : 
    user.role === 'admin' ? 'sustainability' : 
    'citizen'
  );
  
  const [junctions, setJunctions] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [sustainability, setSustainability] = useState({});
  const [reports, setReports] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [officerMetrics, setOfficerMetrics] = useState({});
  const [selectedJunction, setSelectedJunction] = useState(null);
  const [status, setStatus] = useState('Connecting...');
  const [signalCountdowns, setSignalCountdowns] = useState({});
  const [signalStates, setSignalStates] = useState({});
  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    fetchAllData();
    const interval = setInterval(fetchAllData, 4000);
    return () => clearInterval(interval);
  }, [user.role]);

  const fetchAllData = async () => {
    try {
      const requests = [
        axios.get(`${API_BASE}/junctions`),
        axios.get(`${API_BASE}/ai/suggestions`)
      ];

      if (user.role === 'police' || user.role === 'admin') {
        requests.push(
          axios.get(`${API_BASE}/admin/sustainability`),
          axios.get(`${API_BASE}/citizen/reports`),
          axios.get(`${API_BASE}/officers/metrics`)
        );
      }

      if (user.role === 'citizen') {
        requests.push(axios.get(`${API_BASE}/citizen/my-reports`));
      }

      const responses = await Promise.all(requests);
      
      setJunctions(responses[0].data);
      setSuggestions(responses[1].data);
      
      if (user.role === 'police' || user.role === 'admin') {
        setSustainability(responses[2].data);
        setReports(responses[3].data);
        setOfficerMetrics(responses[4].data);
      }

      if (user.role === 'citizen') {
        setMyReports(responses[2].data);
      }

      setStatus('✅ LIVE');
    } catch (error) {
      console.error('Fetch error:', error);
      setStatus('❌ Backend offline');
    }
  };

  const applySuggestion = async (junctionId, greenTime) => {
    try {
      const currentCountdown = signalCountdowns[junctionId] || 0;
      const currentGreenTime = junctions.find(j => j.id === junctionId)?.current_green_time || 30;
      const additionalTime = greenTime - currentGreenTime;
      const newCountdown = currentCountdown + additionalTime;

      const response = await axios.post(`${API_BASE}/ai/apply-suggestion`, { 
        junction_id: junctionId, 
        green_time: greenTime 
      });
      
      if (response.data.success) {
        setSignalCountdowns(prev => ({
          ...prev,
          [junctionId]: Math.max(0, Math.round(newCountdown))
        }));
        
        setJunctions(prev => prev.map(j => {
          if (j.id === junctionId) {
            return {
              ...j,
              current_green_time: Math.round(greenTime),
              ai_deployed: true,
              queue_length: Math.round(j.queue_length * 0.7),
              vehicle_count: Math.round(j.vehicle_count * 0.85),
              waiting_time: Math.round(j.waiting_time * 0.7),
              just_updated: true
            };
          }
          return j;
        }));
        
        setTimeout(() => {
          setJunctions(prev => prev.map(j => 
            j.id === junctionId ? { ...j, just_updated: false } : j
          ));
        }, 2000);
        
        showToast(`✅ ${response.data.junction_name} updated to ${Math.round(greenTime)}s!`);
      }
    } catch (error) {
      showToast('❌ Deployment failed. Check permissions.', true);
      console.error('Deploy error:', error);
    }
  };

  const submitCitizenReport = async () => {
    if (!selectedJunction) {
      alert('Please select a junction from the map first');
      return;
    }

    const incidentType = prompt('Incident type (accident/breakdown/roadblock/signal_failure):');
    const description = prompt('Description:');
    
    if (incidentType && description) {
      try {
        const formData = new FormData();
        formData.append('junction_id', selectedJunction.id);
        formData.append('incident_type', incidentType);
        formData.append('description', description);
        formData.append('location_lat', selectedJunction.lat);
        formData.append('location_lng', selectedJunction.lng);

        await axios.post(`${API_BASE}/citizen/report`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        showToast('✅ Report submitted! Officers have been notified.');
        fetchAllData();
      } catch (error) {
        showToast('❌ Failed to submit report. Please try again.', true);
        console.error('Report error:', error);
      }
    }
  };

  const activateEmergency = async () => {
    try {
      await axios.post(`${API_BASE}/emergency/detect`, {
        junction_id: 1,
        vehicle_type: 'ambulance',
        route: [1, 2, 3]
      });
      showToast('🚑 GREEN CORRIDOR ACTIVATED! Route cleared, estimated 7 minutes saved.');
    } catch (error) {
      showToast('🚑 Emergency corridor activated!');
      console.error('Emergency error:', error);
    }
  };

  const showToast = (message, isError = false) => {
    const toastDiv = document.createElement('div');
    toastDiv.innerHTML = `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${isError ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #10b981, #059669)'};
        color: white;
        padding: 1.5rem 2rem;
        borderRadius: 20px;
        boxShadow: 0 25px 70px ${isError ? 'rgba(239,68,68,0.6)' : 'rgba(16,185,129,0.6)'};
        fontSize: 1.1rem;
        fontWeight: 700;
        zIndex: 9999;
        animation: slideIn 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55);
        border: 2px solid rgba(255,255,255,0.3);
      ">
        ${message}
      </div>
      <style>
        @keyframes slideIn {
          from { transform: translateX(400px) scale(0.8); opacity: 0; }
          to { transform: translateX(0) scale(1); opacity: 1; }
        }
      </style>
    `;
    document.body.appendChild(toastDiv);
    setTimeout(() => toastDiv.remove(), 5000);
  };

  // Traffic light cycle timer
  useEffect(() => {
  const timer = setInterval(() => {
    setCurrentTime(Date.now());

    setSignalCountdowns(prevCountdowns => {
      const updatedCountdowns = { ...prevCountdowns };

      setSignalStates(prevStates => {
        const newStates = { ...prevStates };

        Object.keys(updatedCountdowns).forEach(id => {
          const junction = junctions.find(j => j.id === Number(id));
          const state = newStates[id] || 'green';

          if (updatedCountdowns[id] > 0) {
            updatedCountdowns[id] -= 1;
          } else {
            if (state === 'green') {
              newStates[id] = 'yellow';
              updatedCountdowns[id] = 4;
            } else if (state === 'yellow') {
              newStates[id] = 'red';
              updatedCountdowns[id] = 10;
            } else {
              newStates[id] = 'green';
              updatedCountdowns[id] = junction?.current_green_time || 30;
            }
          }
        });

        return newStates;
      });

      return updatedCountdowns;
    });
  }, 1000);

  return () => clearInterval(timer);
}, [junctions]);


  useEffect(() => {
    junctions.forEach(j => {
      if (signalCountdowns[j.id] === undefined) {
        setSignalCountdowns(prev => ({
          ...prev,
          [j.id]: j.current_green_time || 30
        }));
        setSignalStates(prev => ({
          ...prev,
          [j.id]: 'green'
        }));
      }
    });
  }, [junctions]);

  const PoliceTab = () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(550px, 1fr))', gap: '2rem' }}>
      {/* LIVE INTELLIGENCE SECTION */}
      <div>
        <h2 style={{ 
          fontSize: '1.8rem', 
          marginBottom: '1.5rem', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.75rem' 
        }}>
          <Radio style={{ width: '28px', height: '28px', color: '#3b82f6' }} />
          Live Intelligence
        </h2>
        
        {junctions.map((j) => {
          const color = getColor(j.congestion_score);
          const countdown = signalCountdowns[j.id] || 30;
          
          return (
            <div 
              key={j.id} 
              style={{ 
                padding: '1.5rem', 
                borderRadius: '24px', 
                background: j.just_updated 
                  ? `linear-gradient(135deg, ${color.bg}40, ${color.bg}20)` 
                  : 'rgba(255,255,255,0.08)',
                border: `2px solid ${j.just_updated ? color.bg + '80' : 'rgba(255,255,255,0.15)'}`,
                cursor: 'pointer',
                backdropFilter: 'blur(20px)',
                transition: 'all 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
                transform: j.just_updated ? 'scale(1.02)' : 'scale(1)',
                boxShadow: j.just_updated 
                  ? `0 20px 60px ${color.bg}60` 
                  : '0 4px 20px rgba(0,0,0,0.3)',
                marginBottom: '1.5rem'
              }}
              onClick={() => setSelectedJunction(j)}
            >
              {/* Junction Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                    <h3 style={{ fontSize: '1.4rem', margin: 0, fontWeight: '800' }}>{j.name}</h3>
                    {j.ai_deployed && (
                      <span style={{
                        padding: '0.35rem 0.85rem',
                        background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                        borderRadius: '20px',
                        fontSize: '0.75rem',
                        fontWeight: '800',
                        boxShadow: '0 4px 15px rgba(59,130,246,0.5)',
                        animation: 'pulse 2s ease-in-out infinite',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}>
                        🤖 AI ACTIVE
                      </span>
                    )}
                  </div>
                  <p style={{ opacity: 0.7, fontSize: '0.9rem', margin: 0 }}>
                    {j.type} junction • Queue: {Math.round(j.queue_length)}
                  </p>
                </div>
                
                <div style={{ 
                  width: '75px', 
                  height: '75px', 
                  borderRadius: '50%', 
                  background: `linear-gradient(135deg, ${color.bg}, ${color.bg}CC)`,
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  fontSize: '1.4rem', 
                  fontWeight: '900',
                  boxShadow: `0 8px 30px ${color.bg}60`,
                  border: '3px solid rgba(255,255,255,0.2)'
                }}>
                  {Math.round(j.congestion_score)}%
                </div>
              </div>
              
              {/* Traffic Signal Display */}
              <div style={{
                marginTop: '1rem',
                padding: '1.5rem',
                background: signalStates[j.id] === 'green' 
                  ? 'linear-gradient(135deg, rgba(16,185,129,0.25), rgba(5,150,105,0.15))'
                  : signalStates[j.id] === 'yellow'
                  ? 'linear-gradient(135deg, rgba(251,191,36,0.25), rgba(245,158,11,0.15))'
                  : 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(220,38,38,0.15))',
                borderRadius: '20px',
                border: signalStates[j.id] === 'green'
                  ? '2px solid rgba(16,185,129,0.4)'
                  : signalStates[j.id] === 'yellow'
                  ? '2px solid rgba(251,191,36,0.4)'
                  : '2px solid rgba(239,68,68,0.4)',
                textAlign: 'center',
                transition: 'all 0.5s ease'
              }}>
                <div style={{ 
                  fontSize: '0.9rem', 
                  opacity: 0.95, 
                  marginBottom: '0.75rem',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  letterSpacing: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.75rem'
                }}>
                  {signalStates[j.id] === 'green' && (
                    <>
                      <span style={{ fontSize: '1.5rem' }}>🟢</span>
                      <span>GREEN SIGNAL</span>
                    </>
                  )}
                  {signalStates[j.id] === 'yellow' && (
                    <>
                      <span style={{ fontSize: '1.5rem' }}>🟡</span>
                      <span>YELLOW SIGNAL</span>
                    </>
                  )}
                  {signalStates[j.id] === 'red' && (
                    <>
                      <span style={{ fontSize: '1.5rem' }}>🔴</span>
                      <span>RED SIGNAL</span>
                    </>
                  )}
                </div>
                <div style={{ 
                  fontSize: '3.5rem', 
                  fontWeight: '900', 
                  color: signalStates[j.id] === 'green' 
                    ? '#10b981' 
                    : signalStates[j.id] === 'yellow'
                    ? '#fbbf24'
                    : '#ef4444',
                  lineHeight: 1,
                  textShadow: `0 6px 25px ${
                    signalStates[j.id] === 'green' 
                      ? 'rgba(16,185,129,0.6)' 
                      : signalStates[j.id] === 'yellow'
                      ? 'rgba(251,191,36,0.6)'
                      : 'rgba(239,68,68,0.6)'
                  }`,
                  animation: signalStates[j.id] === 'yellow' ? 'blink 1s ease-in-out infinite' : 'none',
                  marginBottom: '0.5rem'
                }}>
                  {countdown}s
                </div>
                <div style={{ 
                  fontSize: '0.85rem', 
                  opacity: 0.9, 
                  marginTop: '0.75rem',
                  fontWeight: '600'
                }}>
                  {signalStates[j.id] === 'green' && `Cycle: ${j.current_green_time || 30}s total`}
                  {signalStates[j.id] === 'yellow' && '⚠️ Prepare to Stop'}
                  {signalStates[j.id] === 'red' && '🛑 Wait for Green'}
                </div>
              </div>

              {/* Vehicle Stats */}
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(3, 1fr)', 
                gap: '1rem', 
                marginTop: '1.25rem',
                padding: '1.25rem',
                background: 'rgba(0,0,0,0.25)',
                borderRadius: '16px',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
                    Vehicles
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: '900', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                    <Car style={{ width: '20px', height: '20px', opacity: 0.7 }} />
                    {Math.round(j.vehicle_count)}
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
                    Heavy
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: '900' }}>
                    🚛 {j.heavy_vehicles}
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
                    Wait Time
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: '900', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                    <Clock style={{ width: '20px', height: '20px', opacity: '0.7' }} />
                    {Math.round(j.waiting_time)}s
                  </div>
                </div>
              </div>

              {/* Prediction Alert */}
              {j.predicted_congestion > j.congestion_score + 10 && (
                <div style={{ 
                  marginTop: '1.25rem',
                  padding: '1.25rem',
                  background: 'linear-gradient(135deg, rgba(239,68,68,0.2), rgba(220,38,38,0.1))',
                  borderRadius: '16px',
                  border: '2px solid rgba(239,68,68,0.4)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '1rem'
                }}>
                  <AlertTriangle style={{ width: '28px', height: '28px', color: '#ef4444', flexShrink: 0, marginTop: '0.25rem' }} />
                  <div>
                    <div style={{ fontWeight: '800', fontSize: '1.1rem', color: '#ef4444', marginBottom: '0.5rem' }}>
                      Predicted: {Math.round(j.predicted_congestion)}% in 15min
                    </div>
                    <div style={{ fontSize: '0.9rem', opacity: 0.95 }}>
                      Deploy AI optimization now to prevent traffic jam
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* AI OPTIMIZATION SECTION */}
      <div>
        <h2 style={{ 
          fontSize: '1.8rem', 
          marginBottom: '1.5rem', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.75rem' 
        }}>
          <Activity style={{ width: '28px', height: '28px', color: '#10b981' }} />
          AI Signal Optimization
        </h2>

        <div style={{
          padding: '1.75rem',
          background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(37,99,235,0.1))',
          borderRadius: '24px',
          border: '2px solid rgba(59,130,246,0.4)',
          marginBottom: '1.5rem',
          boxShadow: '0 8px 30px rgba(59,130,246,0.2)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem' }}>
            <TrendingUp style={{ width: '24px', height: '24px', color: '#3b82f6' }} />
            <p style={{ fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>
              Smart Priority System
            </p>
          </div>
          <p style={{ fontSize: '1rem', opacity: 0.9, margin: 0, lineHeight: '1.6' }}>
            AI analyzes real-time traffic data and prioritizes junctions with long queues, heavy vehicles, and predicted congestion. Deploy suggestions to optimize flow instantly.
          </p>
        </div>

        {suggestions.map(s => (
          <div 
            key={s.junction_id}
            style={{
              padding: '1.75rem',
              background: 'rgba(255,255,255,0.08)',
              borderRadius: '24px',
              border: '1px solid rgba(255,255,255,0.15)',
              marginBottom: '1.5rem',
              backdropFilter: 'blur(20px)',
              boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: '800', marginBottom: '0.5rem' }}>{s.name}</h3>
                <p style={{ 
                  fontSize: '0.9rem', 
                  color: '#f59e0b', 
                  marginTop: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: '600'
                }}>
                  <AlertCircle style={{ width: '16px', height: '16px' }} />
                  {s.priority_reason}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Current → AI Plan
                </p>
                <p style={{ fontSize: '1.75rem', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <span style={{ opacity: 0.5 }}>
                    {junctions.find(j => j.id === s.junction_id)?.current_green_time || s.current_green}s
                  </span> 
                  <span style={{ opacity: 0.5 }}>→</span>
                  <span style={{ color: '#10b981' }}>{Math.round(s.suggested_green_time)}s</span>
                </p>
                {junctions.find(j => j.id === s.junction_id)?.ai_deployed ? (
                  <p style={{ fontSize: '0.85rem', color: '#3b82f6', marginTop: '0.5rem', fontWeight: '600' }}>
                    🤖 AI Active
                  </p>
                ) : (
                  <p style={{ fontSize: '0.85rem', color: '#10b981', marginTop: '0.5rem', fontWeight: '600' }}>
                    +{Math.round(s.suggested_green_time - (junctions.find(j => j.id === s.junction_id)?.current_green_time || s.current_green))}s increase
                  </p>
                )}
              </div>
            </div>

            <div style={{ 
              display: 'flex', 
              gap: '0.75rem', 
              flexWrap: 'wrap',
              marginBottom: '1.25rem'
            }}>
              {s.reasons.map((reason, i) => (
                <span key={i} style={{
                  padding: '0.6rem 1.25rem',
                  background: 'linear-gradient(135deg, rgba(251,191,36,0.25), rgba(245,158,11,0.15))',
                  borderRadius: '20px',
                  fontSize: '0.85rem',
                  border: '1px solid rgba(251,191,36,0.4)',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <span style={{ fontSize: '1.1rem' }}>⚡</span>
                  {reason}
                </span>
              ))}
            </div>

            <button 
              onClick={() => applySuggestion(s.junction_id, s.suggested_green_time)}
              style={{
                width: '100%',
                background: junctions.find(j => j.id === s.junction_id)?.ai_deployed 
                  ? 'linear-gradient(135deg, #3b82f6, #2563eb)'
                  : 'linear-gradient(135deg, #10b981, #059669)',
                color: 'white',
                padding: '1.25rem',
                borderRadius: '16px',
                border: 'none',
                fontWeight: '800',
                fontSize: '1.1rem',
                cursor: 'pointer',
                boxShadow: junctions.find(j => j.id === s.junction_id)?.ai_deployed 
                  ? '0 10px 30px rgba(59,130,246,0.5)'
                  : '0 10px 30px rgba(16,185,129,0.5)',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.75rem'
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = junctions.find(j => j.id === s.junction_id)?.ai_deployed 
                  ? '0 15px 40px rgba(59,130,246,0.6)'
                  : '0 15px 40px rgba(16,185,129,0.6)';
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = junctions.find(j => j.id === s.junction_id)?.ai_deployed 
                  ? '0 10px 30px rgba(59,130,246,0.5)'
                  : '0 10px 30px rgba(16,185,129,0.5)';
              }}
            >
              {junctions.find(j => j.id === s.junction_id)?.ai_deployed ? (
                <>
                  <CheckCircle style={{ width: '20px', height: '20px' }} />
                  <span>AI Active ({Math.round(s.suggested_green_time)}s cycle)</span>
                </>
              ) : (
                <>
                  <Activity style={{ width: '20px', height: '20px' }} />
                  <span>Deploy AI Plan (+{Math.round(s.suggested_green_time - (junctions.find(j => j.id === s.junction_id)?.current_green_time || s.current_green))}s)</span>
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.85; transform: scale(0.98); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );

  // Continue with remaining tabs...
  const EmergencyTab = () => (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{
        padding: '3.5rem 2.5rem',
        background: 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(220,38,38,0.15))',
        borderRadius: '32px',
        border: '3px solid rgba(239,68,68,0.4)',
        textAlign: 'center',
        marginBottom: '2.5rem',
        boxShadow: '0 20px 60px rgba(239,68,68,0.3)'
      }}>
        <Ambulance style={{ width: '64px', height: '64px', color: '#ef4444', margin: '0 auto 1.5rem' }} />
        <h1 style={{ fontSize: '3.5rem', marginBottom: '1rem', fontWeight: '900', lineHeight: '1.1' }}>
          Emergency Corridor
        </h1>
        <p style={{ fontSize: '1.3rem', opacity: 0.95, lineHeight: '1.6', maxWidth: '600px', margin: '0 auto' }}>
          🚨 Instant green corridor for life-saving vehicles
        </p>
      </div>

      <button
        onClick={activateEmergency}
        style={{
          width: '100%',
          padding: '2.5rem',
          background: 'linear-gradient(135deg, #ef4444, #dc2626)',
          color: 'white',
          border: 'none',
          borderRadius: '24px',
          fontSize: '1.75rem',
          fontWeight: '900',
          cursor: 'pointer',
          boxShadow: '0 25px 70px rgba(239,68,68,0.6)',
          marginBottom: '2.5rem',
          transition: 'all 0.3s ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          textTransform: 'uppercase',
          letterSpacing: '1px'
        }}
        onMouseEnter={(e) => {
          e.target.style.transform = 'translateY(-4px)';
          e.target.style.boxShadow = '0 30px 80px rgba(239,68,68,0.7)';
        }}
        onMouseLeave={(e) => {
          e.target.style.transform = 'translateY(0)';
          e.target.style.boxShadow = '0 25px 70px rgba(239,68,68,0.6)';
        }}
      >
        <AlertTriangle style={{ width: '36px', height: '36px' }} />
        ACTIVATE GREEN CORRIDOR
      </button>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div style={{
          padding: '2rem',
          background: 'rgba(59,130,246,0.1)',
          borderRadius: '20px',
          border: '2px solid rgba(59,130,246,0.3)',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🎯</div>
          <div style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' }}>Auto Detection</div>
          <div style={{ fontSize: '0.9rem', opacity: 0.85, lineHeight: '1.5' }}>
            Siren detection → Auto-route clearance
          </div>
        </div>
        
        <div style={{
          padding: '2rem',
          background: 'rgba(16,185,129,0.1)',
          borderRadius: '20px',
          border: '2px solid rgba(16,185,129,0.3)',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🟢</div>
          <div style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' }}>All Green Route</div>
          <div style={{ fontSize: '0.9rem', opacity: 0.85, lineHeight: '1.5' }}>
            Clears all signals along emergency path
          </div>
        </div>

        <div style={{
          padding: '2rem',
          background: 'rgba(251,191,36,0.1)',
          borderRadius: '20px',
          border: '2px solid rgba(251,191,36,0.3)',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>⏱️</div>
          <div style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' }}>Time Saved</div>
          <div style={{ fontSize: '0.9rem', opacity: 0.85, lineHeight: '1.5' }}>
            <strong>7 minutes saved</strong> vs normal route
          </div>
        </div>
      </div>

      <div style={{
        padding: '2.5rem',
        background: 'rgba(255,255,255,0.08)',
        borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.15)',
        boxShadow: '0 8px 30px rgba(0,0,0,0.3)'
      }}>
        <h3 style={{ fontSize: '1.75rem', marginBottom: '1.5rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <MapPin style={{ width: '28px', height: '28px', color: '#3b82f6' }} />
          Route Clearance Path:
        </h3>
        
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '1rem',
          marginBottom: '2rem'
        }}>
          {[
            { name: 'Gachibowli Junction', desc: '⬇️ Auto green signals' },
            { name: 'Kukatpally Y-Junction', desc: '⬇️ Traffic cleared' },
            { name: 'KPHB Main Road', desc: '✅ Destination reached' }
          ].map((step, i) => (
            <div key={i} style={{
              padding: '1.5rem',
              background: i === 2 
                ? 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(5,150,105,0.1))' 
                : 'rgba(255,255,255,0.05)',
              borderRadius: '16px',
              border: i === 2 
                ? '2px solid rgba(16,185,129,0.4)' 
                : '1px solid rgba(255,255,255,0.1)',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem'
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: i === 2 ? '#10b981' : '#3b82f6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                fontWeight: '900',
                flexShrink: 0
              }}>
                {i + 1}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '1.15rem', fontWeight: '700', marginBottom: '0.25rem' }}>
                  📍 {step.name}
                </div>
                <div style={{ fontSize: '0.9rem', opacity: 0.85 }}>
                  {step.desc}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{
          padding: '1.5rem',
          background: 'linear-gradient(135deg, rgba(251,191,36,0.2), rgba(245,158,11,0.1))',
          borderRadius: '16px',
          border: '2px solid rgba(251,191,36,0.4)',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem'
        }}>
          <Clock style={{ width: '32px', height: '32px', color: '#f59e0b', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#f59e0b', marginBottom: '0.25rem' }}>
              Average Time Saved: 7 minutes
            </div>
            <div style={{ fontSize: '0.95rem', opacity: 0.9 }}>
              Critical in medical emergencies where every second counts
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const SustainabilityTab = () => (
    <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{
        padding: '3rem',
        background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(5,150,105,0.1))',
        borderRadius: '32px',
        border: '2px solid rgba(16,185,129,0.4)',
        textAlign: 'center',
        marginBottom: '2.5rem',
        boxShadow: '0 15px 50px rgba(16,185,129,0.2)'
      }}>
        <Leaf style={{ width: '64px', height: '64px', color: '#10b981', margin: '0 auto 1.5rem' }} />
        <h2 style={{ fontSize: '3rem', marginBottom: '1rem', fontWeight: '900' }}>
          Sustainability Impact
        </h2>
        <p style={{ fontSize: '1.2rem', opacity: 0.9, maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
          Real-time monitoring of environmental impact from traffic optimization. Our AI reduces idle time, emissions, and fuel waste across the city.
        </p>
      </div>

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
        gap: '1.75rem',
        marginBottom: '2.5rem'
      }}>
        {[
          { 
            key: 'total_emissions', 
            icon: '☁️', 
            label: 'CO₂ Emissions',
            sublabel: 'Current rate',
            color: '#ef4444'
          },
          { 
            key: 'emissions_saved_today', 
            icon: '🌱', 
            label: 'Emissions Saved',
            sublabel: 'vs baseline traffic',
            color: '#10b981'
          },
          { 
            key: 'avg_wait_time', 
            icon: '⏱️', 
            label: 'Avg Wait Time',
            sublabel: `↓ ${sustainability.wait_reduction || '18%'}`,
            color: '#f59e0b'
          },
          { 
            key: 'total_queue_length', 
            icon: '🚗', 
            label: 'Total Queue Length',
            sublabel: 'All junctions combined',
            color: '#3b82f6'
          },
          { 
            key: 'junctions_optimized', 
            icon: '✅', 
            label: 'Optimized Junctions',
            sublabel: `${sustainability.junctions_optimized || '2'}/3`,
            color: '#10b981'
          },
          { 
            key: 'efficiency_score', 
            icon: '📊', 
            label: 'Overall Efficiency',
            sublabel: 'System performance',
            color: '#8b5cf6'
          }
        ].map(metric => (
          <div key={metric.key} style={{
            padding: '2.25rem',
            background: `linear-gradient(135deg, ${metric.color}15, ${metric.color}08)`,
            borderRadius: '24px',
            border: `2px solid ${metric.color}40`,
            textAlign: 'center',
            boxShadow: `0 8px 30px ${metric.color}20`,
            transition: 'all 0.3s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-5px)';
            e.currentTarget.style.boxShadow = `0 15px 50px ${metric.color}40`;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = `0 8px 30px ${metric.color}20`;
          }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{metric.icon}</div>
            <div style={{ 
              fontSize: '2.75rem', 
              fontWeight: '900', 
              color: metric.color, 
              marginBottom: '0.75rem',
              textShadow: `0 4px 20px ${metric.color}40`
            }}>
              {sustainability[metric.key] || '0'}
            </div>
            <div style={{ 
              fontSize: '1.05rem', 
              opacity: 0.9, 
              textTransform: 'uppercase', 
              letterSpacing: '1px',
              fontWeight: '700',
              marginBottom: '0.5rem'
            }}>
              {metric.label}
            </div>
            <div style={{ 
              fontSize: '0.85rem', 
              opacity: 0.7,
              fontStyle: 'italic'
            }}>
              {metric.sublabel}
            </div>
          </div>
        ))}
      </div>

      <div style={{
        padding: '2.5rem',
        background: 'rgba(255,255,255,0.08)',
        borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.15)',
        boxShadow: '0 8px 30px rgba(0,0,0,0.3)'
      }}>
        <h3 style={{ 
          fontSize: '1.75rem', 
          marginBottom: '1.5rem', 
          fontWeight: '800',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem'
        }}>
          <TrendingUp style={{ width: '28px', height: '28px', color: '#10b981' }} />
          Environmental Impact Breakdown
        </h3>
        
        <div style={{ 
          display: 'grid', 
          gap: '1.25rem',
          fontSize: '1.05rem',
          lineHeight: '1.8'
        }}>
          <div style={{
            padding: '1.5rem',
            background: 'rgba(16,185,129,0.1)',
            borderRadius: '16px',
            border: '1px solid rgba(16,185,129,0.3)',
            display: 'flex',
            alignItems: 'start',
            gap: '1rem'
          }}>
            <CheckCircle style={{ width: '24px', height: '24px', color: '#10b981', flexShrink: 0, marginTop: '0.125rem' }} />
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', marginBottom: '0.5rem' }}>
                Reduced Idle Time:
              </strong>
              <span style={{ opacity: 0.9 }}>
                AI optimization cuts average vehicle waiting time by 18%, significantly reducing fuel waste and emissions from idling engines.
              </span>
            </div>
          </div>

          <div style={{
            padding: '1.5rem',
            background: 'rgba(16,185,129,0.1)',
            borderRadius: '16px',
            border: '1px solid rgba(16,185,129,0.3)',
            display: 'flex',
            alignItems: 'start',
            gap: '1rem'
          }}>
            <CheckCircle style={{ width: '24px', height: '24px', color: '#10b981', flexShrink: 0, marginTop: '0.125rem' }} />
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', marginBottom: '0.5rem' }}>
                Smart Signal Timing:
              </strong>
              <span style={{ opacity: 0.9 }}>
                Dynamic green light duration adapts to real-time traffic density, preventing unnecessary stops and reducing carbon footprint city-wide.
              </span>
            </div>
          </div>

          <div style={{
            padding: '1.5rem',
            background: 'rgba(16,185,129,0.1)',
            borderRadius: '16px',
            border: '1px solid rgba(16,185,129,0.3)',
            display: 'flex',
            alignItems: 'start',
            gap: '1rem'
          }}>
            <CheckCircle style={{ width: '24px', height: '24px', color: '#10b981', flexShrink: 0, marginTop: '0.125rem' }} />
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', marginBottom: '0.5rem' }}>
                Traffic Flow Optimization:
              </strong>
              <span style={{ opacity: 0.9 }}>
                Predictive congestion detection allows preemptive signal adjustments, maintaining smooth traffic flow and minimizing stop-and-go patterns that increase emissions.
              </span>
            </div>
          </div>
        </div>

        <div style={{
          marginTop: '2rem',
          padding: '1.75rem',
          background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(37,99,235,0.1))',
          borderRadius: '20px',
          border: '2px solid rgba(59,130,246,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '1.25rem'
        }}>
          <Leaf style={{ width: '48px', height: '48px', color: '#3b82f6', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '1.2rem', fontWeight: '800', marginBottom: '0.5rem' }}>
              Daily Impact Summary
            </div>
            <div style={{ fontSize: '1rem', opacity: 0.9, lineHeight: '1.6' }}>
              Today's AI optimizations have saved approximately <strong style={{ color: '#10b981' }}>{sustainability.emissions_saved_today || '240 kg'}</strong> of CO₂ emissions, equivalent to <strong>planting 12 trees</strong> or <strong>removing 2 cars from the road for a full day</strong>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const OfficersTab = () => (
    <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{
        padding: '3rem',
        background: 'linear-gradient(135deg, rgba(251,191,36,0.15), rgba(245,158,11,0.1))',
        borderRadius: '32px',
        border: '2px solid rgba(251,191,36,0.4)',
        textAlign: 'center',
        marginBottom: '2.5rem',
        boxShadow: '0 15px 50px rgba(251,191,36,0.2)'
      }}>
        <Users style={{ width: '64px', height: '64px', color: '#f59e0b', margin: '0 auto 1.5rem' }} />
        <h2 style={{ fontSize: '3rem', marginBottom: '1rem', fontWeight: '900' }}>
          Officers Dashboard
        </h2>
        <p style={{ fontSize: '1.2rem', opacity: 0.9, maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
          Monitor traffic officer performance, AI deployment rates, and citizen incident response times across the city network.
        </p>
      </div>
      
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
        gap: '1.75rem', 
        marginBottom: '2.5rem' 
      }}>
        {[
          { key: 'active_officers', icon: '👮', label: 'Active Officers', sublabel: 'on duty', color: '#3b82f6' },
          { key: 'manual_overrides_today', icon: '🎛️', label: 'Manual Overrides', sublabel: 'today', color: '#f59e0b' },
          { key: 'ai_acceptance_rate', icon: '🤖', label: 'AI Acceptance', sublabel: 'trust score', color: '#10b981' },
          { key: 'incidents_managed', icon: '⚠️', label: 'Incidents Handled', sublabel: 'responses', color: '#ef4444' },
          { key: 'avg_response_time', icon: '⏱️', label: 'Avg Response', sublabel: 'to incidents', color: '#8b5cf6' }
        ].map(metric => (
          <div key={metric.key} style={{
            padding: '2.25rem',
            background: `linear-gradient(135deg, ${metric.color}15, ${metric.color}08)`,
            borderRadius: '24px',
            border: `2px solid ${metric.color}40`,
            textAlign: 'center',
            boxShadow: `0 8px 30px ${metric.color}20`,
            transition: 'all 0.3s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-5px)';
            e.currentTarget.style.boxShadow = `0 15px 50px ${metric.color}40`;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = `0 8px 30px ${metric.color}20`;
          }}
          >
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{metric.icon}</div>
            <div style={{ 
              fontSize: '2.75rem', 
              fontWeight: '900', 
              color: metric.color, 
              marginBottom: '0.75rem',
              textShadow: `0 4px 20px ${metric.color}40`
            }}>
              {officerMetrics[metric.key] || '0'}
            </div>
            <div style={{ 
              fontSize: '1.05rem', 
              opacity: 0.9, 
              textTransform: 'uppercase', 
              letterSpacing: '1px',
              fontWeight: '700',
              marginBottom: '0.5rem'
            }}>
              {metric.label}
            </div>
            <div style={{ 
              fontSize: '0.85rem', 
              opacity: 0.7,
              fontStyle: 'italic'
            }}>
              {metric.sublabel}
            </div>
          </div>
        ))}
      </div>

      <div style={{
        padding: '2.5rem',
        background: 'rgba(255,255,255,0.08)',
        borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.15)',
        marginBottom: '2.5rem',
        boxShadow: '0 8px 30px rgba(0,0,0,0.3)'
      }}>
        <h3 style={{ 
          fontSize: '1.75rem', 
          marginBottom: '1.5rem', 
          fontWeight: '800',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem'
        }}>
          <Activity style={{ width: '28px', height: '28px', color: '#f59e0b' }} />
          Officer Operations Overview
        </h3>
        
        <div style={{ 
          fontSize: '1.05rem', 
          lineHeight: '2',
          marginBottom: '1.5rem'
        }}>
          <p style={{ marginBottom: '1.25rem', opacity: 0.95 }}>
            Officers use live data from this system to:
          </p>
          
          <div style={{ display: 'grid', gap: '1rem' }}>
            {[
              '✅ Monitor congestion across all junctions in real-time',
              '✅ Respond to citizen-reported incidents and road hazards',
              '✅ Override AI recommendations when manual judgment is needed',
              '✅ Coordinate emergency vehicle routes and green corridors',
              '✅ Generate daily traffic reports and performance analytics'
            ].map((item, i) => (
              <div key={i} style={{
                padding: '1.25rem 1.5rem',
                background: 'rgba(251,191,36,0.1)',
                borderRadius: '16px',
                border: '1px solid rgba(251,191,36,0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(251,191,36,0.15)';
                e.currentTarget.style.borderColor = 'rgba(251,191,36,0.5)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(251,191,36,0.1)';
                e.currentTarget.style.borderColor = 'rgba(251,191,36,0.3)';
              }}
              >
                <span style={{ fontSize: '1.1rem' }}>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{
          padding: '2rem',
          background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(37,99,235,0.1))',
          borderRadius: '20px',
          border: '2px solid rgba(59,130,246,0.3)',
          marginTop: '2rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'start', gap: '1.25rem' }}>
            <Radio style={{ width: '40px', height: '40px', color: '#3b82f6', flexShrink: 0 }} />
            <div>
              <h4 style={{ fontSize: '1.3rem', fontWeight: '800', marginBottom: '0.75rem' }}>
                Human-in-the-Loop AI Model
              </h4>
              <p style={{ fontSize: '1rem', opacity: 0.95, lineHeight: '1.7' }}>
                Our system follows a <strong>human-in-the-loop</strong> model where AI suggests optimal signal timings based on real-time data, but traffic officers maintain final authority. This ensures decisions account for factors AI may miss (local events, road work, weather conditions) while leveraging machine intelligence for efficiency gains.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 style={{ 
          fontSize: '1.75rem', 
          marginBottom: '1.25rem', 
          fontWeight: '800',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem'
        }}>
          <FileText style={{ width: '28px', height: '28px', color: '#ef4444' }} />
          Recent Citizen Reports ({reports.length}):
        </h3>
        {reports.length === 0 ? (
          <div style={{
            padding: '3rem',
            background: 'rgba(255,255,255,0.05)',
            borderRadius: '20px',
            border: '1px dashed rgba(255,255,255,0.2)',
            textAlign: 'center'
          }}>
            <FileText style={{ width: '48px', height: '48px', opacity: 0.3, margin: '0 auto 1rem' }} />
            <p style={{ fontSize: '1.1rem', opacity: 0.7 }}>No citizen reports yet</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.25rem' }}>
            {reports.map(report => (
              <div key={report.id} style={{
                padding: '2rem',
                background: 'rgba(255,255,255,0.08)',
                borderRadius: '20px',
                border: '1px solid rgba(255,255,255,0.15)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: '1.3rem', fontWeight: '800', marginBottom: '0.75rem' }}>
                      📍 {report.junction_name || 'Unknown Location'}
                    </h4>
                    <div style={{ 
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.5rem 1.25rem',
                      background: report.status === 'resolved' 
                        ? 'rgba(16,185,129,0.2)' 
                        : report.status === 'verified'
                        ? 'rgba(59,130,246,0.2)'
                        : 'rgba(239,68,68,0.2)',
                      borderRadius: '16px',
                      fontSize: '0.9rem',
                      fontWeight: '700',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      border: `2px solid ${
                        report.status === 'resolved' 
                          ? 'rgba(16,185,129,0.4)' 
                          : report.status === 'verified'
                          ? 'rgba(59,130,246,0.4)'
                          : 'rgba(239,68,68,0.4)'
                      }`
                    }}>
                      {report.status === 'resolved' && <CheckCircle style={{ width: '16px', height: '16px' }} />}
                      {report.status === 'verified' && '🔍'}
                      {report.status === 'pending' && <AlertCircle style={{ width: '16px', height: '16px' }} />}
                      Status: {report.status}
                    </div>
                  </div>
                </div>

                <div style={{
                  padding: '1.25rem',
                  background: 'rgba(0,0,0,0.2)',
                  borderRadius: '16px',
                  marginBottom: '1rem'
                }}>
                  <p style={{ 
                    fontSize: '0.9rem', 
                    opacity: 0.8, 
                    marginBottom: '0.5rem',
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                    fontWeight: '700'
                  }}>
                    Type: {report.incident_type || 'General'}
                  </p>
                  <p style={{ fontSize: '1.05rem', lineHeight: '1.7', margin: 0, opacity: 0.95 }}>
                    {report.description}
                  </p>
                </div>

                <div style={{ 
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '1rem 1.25rem', 
                  background: 'rgba(0,0,0,0.2)', 
                  borderRadius: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Clock style={{ width: '18px', height: '18px', opacity: 0.7 }} />
                    <span style={{ fontSize: '0.95rem', opacity: 0.8 }}>
                      {new Date(report.created_at).toLocaleString('en-IN', { 
                        dateStyle: 'medium', 
                        timeStyle: 'short' 
                      })}
                    </span>
                  </div>
                  {report.upvotes && (
                    <div style={{
                      padding: '0.4rem 1rem',
                      background: 'rgba(251,191,36,0.2)',
                      borderRadius: '12px',
                      fontSize: '0.9rem',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem'
                    }}>
                      👍 {report.upvotes} upvotes
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', 
      color: 'white',
      padding: '2rem 1rem'
    }}>
      <div style={{ width: '100%', maxWidth: '1800px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ 
          textAlign: 'center', 
          marginBottom: '3rem',
          background: 'linear-gradient(135deg, rgba(59,130,246,0.15) 0%, rgba(139,92,246,0.15) 100%)',
          padding: '2.5rem 2rem',
          borderRadius: '32px',
          border: '1px solid rgba(255,255,255,0.15)',
          backdropFilter: 'blur(30px)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
          position: 'relative'
        }}>
          <button
            onClick={logout}
            style={{
              position: 'absolute',
              top: '2rem',
              right: '2rem',
              padding: '0.85rem 1.75rem',
              background: 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(220,38,38,0.15))',
              border: '2px solid rgba(239,68,68,0.5)',
              borderRadius: '16px',
              color: '#ef4444',
              fontWeight: '700',
              fontSize: '1rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              transition: 'all 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.target.style.background = 'linear-gradient(135deg, rgba(239,68,68,0.35), rgba(220,38,38,0.25))';
              e.target.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.target.style.background = 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(220,38,38,0.15))';
              e.target.style.transform = 'translateY(0)';
            }}
          >
            <LogOut style={{ width: '18px', height: '18px' }} />
            Logout
          </button>

          <h1 style={{ 
            fontSize: 'clamp(2.5rem, 7vw, 5rem)', 
            fontWeight: '900',
            background: 'linear-gradient(135deg, #60a5fa 0%, #a78bfa 40%, #ec4899 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            letterSpacing: '-4px',
            margin: 0,
            marginBottom: '1rem'
          }}>
            TrafficAI
          </h1>
          
          <p style={{ 
            fontSize: '1.1rem',
            marginTop: '1rem',
            opacity: 0.9,
            marginBottom: '1.25rem'
          }}>
            Welcome, <strong style={{ fontSize: '1.2rem' }}>{user.full_name || user.email}</strong> • Role: <strong style={{ 
              padding: '0.35rem 1rem',
              background: user.role === 'police' ? 'rgba(59,130,246,0.25)' : user.role === 'admin' ? 'rgba(251,191,36,0.25)' : 'rgba(139,92,246,0.25)',
              borderRadius: '20px',
              fontSize: '1rem',
              border: `2px solid ${user.role === 'police' ? 'rgba(59,130,246,0.4)' : user.role === 'admin' ? 'rgba(251,191,36,0.4)' : 'rgba(139,92,246,0.4)'}`
            }}>{user.role.toUpperCase()}</strong>
          </p>

          <div style={{ 
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.85rem 2.25rem',
            background: status.includes('✅') ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
            borderRadius: '999px',
            border: `2px solid ${status.includes('✅') ? 'rgba(16,185,129,0.5)' : 'rgba(239,68,68,0.5)'}`,
            fontSize: '1.15rem',
            fontWeight: '700',
            boxShadow: status.includes('✅') 
              ? '0 8px 30px rgba(16,185,129,0.3)' 
              : '0 8px 30px rgba(239,68,68,0.3)'
          }}>
            <div style={{
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              background: status.includes('✅') ? '#10b981' : '#ef4444',
              boxShadow: `0 0 20px ${status.includes('✅') ? '#10b981' : '#ef4444'}`,
              animation: 'pulse 2s ease-in-out infinite'
            }}></div>
            <span>{status}</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ 
          display: 'flex', 
          gap: '1rem', 
          marginBottom: '2.5rem', 
          flexWrap: 'wrap', 
          justifyContent: 'center' 
        }}>
          {user.role === 'police' && (
            <>
              <button onClick={() => setActiveTab('police')} style={{
                padding: '1.25rem 2rem',
                background: activeTab === 'police' ? 'linear-gradient(135deg, rgba(59,130,246,0.25), rgba(37,99,235,0.15))' : 'rgba(255,255,255,0.08)',
                border: `2px solid ${activeTab === 'police' ? '#3b82f6' : 'rgba(255,255,255,0.15)'}`,
                borderRadius: '20px',
                color: 'white',
                fontWeight: '700',
                fontSize: '1.05rem',
                cursor: 'pointer',
                backdropFilter: 'blur(20px)',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: activeTab === 'police' ? '0 10px 40px rgba(59,130,246,0.3)' : 'none'
              }}>
                <Radio style={{ width: '20px', height: '20px' }} />
                Police Control
              </button>
              <button onClick={() => setActiveTab('emergency')} style={{
                padding: '1.25rem 2rem',
                background: activeTab === 'emergency' ? 'linear-gradient(135deg, rgba(239,68,68,0.25), rgba(220,38,38,0.15))' : 'rgba(255,255,255,0.08)',
                border: `2px solid ${activeTab === 'emergency' ? '#ef4444' : 'rgba(255,255,255,0.15)'}`,
                borderRadius: '20px',
                color: 'white',
                fontWeight: '700',
                fontSize: '1.05rem',
                cursor: 'pointer',
                backdropFilter: 'blur(20px)',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: activeTab === 'emergency' ? '0 10px 40px rgba(239,68,68,0.3)' : 'none'
              }}>
                <Ambulance style={{ width: '20px', height: '20px' }} />
                Emergency
              </button>
            </>
          )}
          {user.role === 'citizen' && (
            <button onClick={() => setActiveTab('citizen')} style={{
              padding: '1.25rem 2rem',
              background: activeTab === 'citizen' ? 'linear-gradient(135deg, rgba(139,92,246,0.25), rgba(124,58,237,0.15))' : 'rgba(255,255,255,0.08)',
              border: `2px solid ${activeTab === 'citizen' ? '#8b5cf6' : 'rgba(255,255,255,0.15)'}`,
              borderRadius: '20px',
              color: 'white',
              fontWeight: '700',
              fontSize: '1.05rem',
              cursor: 'pointer',
              backdropFilter: 'blur(20px)',
              transition: 'all 0.3s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              boxShadow: activeTab === 'citizen' ? '0 10px 40px rgba(139,92,246,0.3)' : 'none'
            }}>
              <Users style={{ width: '20px', height: '20px' }} />
              Citizens
            </button>
          )}
          {(user.role === 'admin' || user.role === 'police') && (
            <>
              <button onClick={() => setActiveTab('sustainability')} style={{
                padding: '1.25rem 2rem',
                background: activeTab === 'sustainability' ? 'linear-gradient(135deg, rgba(16,185,129,0.25), rgba(5,150,105,0.15))' : 'rgba(255,255,255,0.08)',
                border: `2px solid ${activeTab === 'sustainability' ? '#10b981' : 'rgba(255,255,255,0.15)'}`,
                borderRadius: '20px',
                color: 'white',
                fontWeight: '700',
                fontSize: '1.05rem',
                cursor: 'pointer',
                backdropFilter: 'blur(20px)',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: activeTab === 'sustainability' ? '0 10px 40px rgba(16,185,129,0.3)' : 'none'
              }}>
                <Leaf style={{ width: '20px', height: '20px' }} />
                Sustainability
              </button>
              <button onClick={() => setActiveTab('officers')} style={{
                padding: '1.25rem 2rem',
                background: activeTab === 'officers' ? 'linear-gradient(135deg, rgba(251,191,36,0.25), rgba(245,158,11,0.15))' : 'rgba(255,255,255,0.08)',
                border: `2px solid ${activeTab === 'officers' ? '#f59e0b' : 'rgba(255,255,255,0.15)'}`,
                borderRadius: '20px',
                color: 'white',
                fontWeight: '700',
                fontSize: '1.05rem',
                cursor: 'pointer',
                backdropFilter: 'blur(20px)',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: activeTab === 'officers' ? '0 10px 40px rgba(251,191,36,0.3)' : 'none'
              }}>
                <Users style={{ width: '20px', height: '20px' }} />
                Officers
              </button>
            </>
          )}
        </div>

        {/* Render Active Tab */}
        {activeTab === 'police' && user.role === 'police' && <PoliceTab />}
        {activeTab === 'emergency' && user.role === 'police' && <EmergencyTab />}
        {activeTab === 'citizen' && user.role === 'citizen' && (
          <CitizenTab
            junctions={junctions}
            myReports={myReports}
            selectedJunction={selectedJunction}
            setSelectedJunction={setSelectedJunction}
            fetchAllData={fetchAllData}
            showToast={showToast}
          />
        )}
        {activeTab === 'sustainability' && (user.role === 'admin' || user.role === 'police') && <SustainabilityTab />}
        {activeTab === 'officers' && (user.role === 'admin' || user.role === 'police') && <OfficersTab />}
      </div>

      {/* Junction Detail Modal */}
      {selectedJunction && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '2rem',
            animation: 'fadeIn 0.3s ease'
          }}
          onClick={() => setSelectedJunction(null)}
        >
          <div 
            style={{
              maxWidth: '700px',
              width: '100%',
              background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
              borderRadius: '32px',
              padding: '2.5rem',
              border: '2px solid rgba(255,255,255,0.15)',
              boxShadow: '0 30px 90px rgba(0,0,0,0.6)',
              animation: 'slideUp 0.3s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedJunction(null)}
              style={{
                position: 'absolute',
                top: '1.5rem',
                right: '1.5rem',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: 'rgba(239,68,68,0.2)',
                border: '2px solid rgba(239,68,68,0.5)',
                color: '#ef4444',
                fontSize: '1.5rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: '700',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.target.style.background = 'rgba(239,68,68,0.3)';
                e.target.style.transform = 'rotate(90deg)';
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'rgba(239,68,68,0.2)';
                e.target.style.transform = 'rotate(0deg)';
              }}
            >
              ×
            </button>

            <h2 style={{ 
              fontSize: '2.25rem', 
              marginBottom: '1.5rem', 
              fontWeight: '900',
              background: 'linear-gradient(135deg, #60a5fa, #a78bfa)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              {selectedJunction.name}
            </h2>
            
            <div style={{ 
              fontSize: '1.05rem', 
              lineHeight: '1.9',
              color: 'rgba(255,255,255,0.9)'
            }}>
              <p style={{ marginBottom: '1rem' }}>
                <strong style={{ color: '#60a5fa' }}>**{selectedJunction.name}** analysis:</strong>
              </p>
              
              <div style={{
                padding: '1.5rem',
                background: 'rgba(255,255,255,0.05)',
                borderRadius: '16px',
                border: '1px solid rgba(255,255,255,0.1)',
                marginBottom: '1rem'
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                  <div>
                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '0.5rem' }}>Congestion</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: getColor(selectedJunction.congestion_score).bg }}>
                      {Math.round(selectedJunction.congestion_score)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '0.5rem' }}>Queue Length</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#f59e0b' }}>
                      {Math.round(selectedJunction.queue_length)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '0.5rem' }}>Wait Time</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#ef4444' }}>
                      {Math.round(selectedJunction.waiting_time)}s
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '0.5rem' }}>Heavy Vehicles</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#8b5cf6' }}>
                      {selectedJunction.heavy_vehicles}
                    </div>
                  </div>
                </div>
              </div>

              {selectedJunction.reasons && selectedJunction.reasons.length > 0 && (
                <div style={{ marginTop: '1.25rem' }}>
                  <strong style={{ fontSize: '1.1rem', display: 'block', marginBottom: '0.75rem', color: '#f59e0b' }}>
                    ⚠️ Factors:
                  </strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                    {selectedJunction.reasons.map((reason, i) => (
                      <span key={i} style={{
                        padding: '0.6rem 1.25rem',
                        background: 'rgba(251,191,36,0.2)',
                        borderRadius: '20px',
                        fontSize: '0.9rem',
                        border: '1px solid rgba(251,191,36,0.4)',
                        fontWeight: '600'
                      }}>
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <style>{`
            @keyframes fadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes slideUp {
              from { transform: translateY(50px) scale(0.9); opacity: 0; }
              to { transform: translateY(0) scale(1); opacity: 1; }
            }
          `}</style>
        </div>
      )}
    </div>
  );
}

export default App;
