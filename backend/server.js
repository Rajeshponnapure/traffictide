const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

// Imports
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const {
  initializeDefaultUsers,
  login,
  signup,
  authenticateToken,
  requireRole,
  supabase
} = require('./auth');

const app = express();

app.use(cors());
app.use(express.json());

// Serve uploaded images
app.use('/uploads', express.static('uploads'));

// Create uploads folder if not exists
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// ✅ UPDATED: Multer config for MULTIPLE images (memory storage for Supabase)
const storage = multer.memoryStorage(); // Use memory for Supabase upload

const upload = multer({
  storage,
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB per file
    files: 5 // Maximum 5 files
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images allowed'));
    }
  }
});

// Initialize default users
initializeDefaultUsers();

const API_BASE = 'http://localhost:5000/api';

// REAL HYDERABAD JUNCTION COORDINATES
const JUNCTIONS = [
  {
    id: 1,
    name: 'Gachibowli Junction',
    lat: 17.4401,
    lng: 78.3489,
    type: 'major',
    capacity: 100
  },
  {
    id: 2,
    name: 'Kukatpally Y-Junction',
    lat: 17.4900,
    lng: 78.3950,
    type: 'medium',
    capacity: 80
  },
  {
    id: 3,
    name: 'KPHB Main Road',
    lat: 17.4952,
    lng: 78.3914,
    type: 'residential',
    capacity: 60
  }
];

// REAL-WORLD SIMULATION (Urban patterns)
let trafficData = JUNCTIONS.map(j => ({
  ...j,
  vehicle_count: Math.random() * 80 + 20,
  avg_speed: Math.random() * 20 + 10,
  waiting_time: Math.random() * 40 + 10,
  heavy_vehicles: Math.floor(Math.random() * 15),
  two_wheelers: Math.floor(Math.random() * 40),
  cars: Math.floor(Math.random() * 30),
  emergency_flag: false,
  weather: 'clear',
  time_of_day: getCurrentTimeCategory(),
  queue_length: Math.floor(Math.random() * 50 + 10),
  emission_rate: 0
}));

function getCurrentTimeCategory() {
  const hour = new Date().getHours();
  if (hour >= 7 && hour <= 10) return 'morning_peak';
  if (hour >= 17 && hour <= 20) return 'evening_peak';
  if (hour >= 22 || hour <= 6) return 'night';
  return 'normal';
}

// REALISTIC TRAFFIC SIMULATION
setInterval(() => {
  const timeCategory = getCurrentTimeCategory();
  const isPeak = timeCategory.includes('peak');

  trafficData.forEach(j => {
    const peakFactor = isPeak ? 1.8 : 1.0;
    j.vehicle_count += (Math.random() - 0.45) * 15 * peakFactor;
    j.vehicle_count = Math.max(10, Math.min(j.capacity * 1.2, j.vehicle_count));
    j.avg_speed = Math.max(5, 40 - (j.vehicle_count / j.capacity) * 30);
    j.queue_length += (j.vehicle_count > j.capacity * 0.7) ?
      Math.floor(Math.random() * 5) : -Math.floor(Math.random() * 3);
    j.queue_length = Math.max(0, Math.min(100, j.queue_length));
    j.waiting_time = 10 + (j.queue_length / 100) * 60;
    j.heavy_vehicles = Math.floor(j.vehicle_count * 0.15);
    j.two_wheelers = Math.floor(j.vehicle_count * 0.45);
    j.cars = Math.floor(j.vehicle_count * 0.40);

    const idleVehicles = j.queue_length * 0.6;
    j.emission_rate = (idleVehicles * 0.12).toFixed(2);
    j.time_of_day = timeCategory;
  });
}, 8000);

// AI ENGINE FUNCTIONS
function calculateCongestion(junction) {
  const densityScore = (junction.vehicle_count / junction.capacity) * 40;
  const speedScore = ((40 - junction.avg_speed) / 40) * 30;
  const queueScore = (junction.queue_length / 100) * 30;
  return Math.min(100, densityScore + speedScore + queueScore);
}

function predictCongestion(junction) {
  const current = calculateCongestion(junction);
  const timeMultiplier = junction.time_of_day.includes('peak') ? 1.2 : 0.9;
  const trendMultiplier = junction.queue_length > 50 ? 1.15 : 1.0;
  return Math.min(100, current * timeMultiplier * trendMultiplier);
}

function getReasons(junction, congestion, prediction) {
  const reasons = [];
  if (junction.queue_length > 60) reasons.push('Long queue detected');
  if (junction.heavy_vehicles > 10) reasons.push('High capacity vehicles present');
  if (congestion > 70) reasons.push('High density');
  if (prediction > congestion + 10) reasons.push('Predicted jam in 15min');
  if (junction.time_of_day.includes('peak')) reasons.push('Peak hour traffic');
  if (junction.weather === 'rain') reasons.push('Weather impact');
  if (junction.emergency_flag) reasons.push('Emergency priority active');
  return reasons;
}

function optimizeSignalTiming(junction, congestion) {
  let greenTime = 30;
  if (junction.queue_length > 60) greenTime += 20;
  else if (junction.queue_length > 40) greenTime += 12;
  if (junction.heavy_vehicles > 10) greenTime += 8;
  if (congestion > 75) greenTime += 15;
  else if (congestion < 30) greenTime -= 8;
  if (junction.time_of_day.includes('peak')) greenTime += 10;
  return Math.max(15, Math.min(60, greenTime));
}

// ==================== AUTH ROUTES ====================

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password required' });
  }

  const result = await login(email, password);
  if (result.success) {
    res.json(result);
  } else {
    res.status(401).json(result);
  }
});

app.post('/api/auth/signup', async (req, res) => {
  const { email, password, fullName, phone } = req.body;
  if (!email || !password || !fullName) {
    return res.status(400).json({ success: false, message: 'All fields required' });
  }

  const result = await signup(email, password, fullName, phone);
  if (result.success) {
    res.json(result);
  } else {
    res.status(400).json(result);
  }
});

app.get('/api/auth/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

// ==================== TRAFFIC DATA ROUTES ====================

app.get('/api/junctions', (req, res) => {
  const data = trafficData.map(j => {
    const congestion = calculateCongestion(j);
    const predicted = predictCongestion(j);
    return {
      ...j,
      congestion_score: congestion,
      predicted_congestion: predicted,
      reasons: getReasons(j, congestion, predicted)
    };
  });
  res.json(data);
});

app.get('/api/ai/suggestions', (req, res) => {
  const suggestions = trafficData.map(j => {
    const congestion = calculateCongestion(j);
    const predicted = predictCongestion(j);
    const currentGreen = j.current_green_time || 30;
    const suggestedGreen = optimizeSignalTiming(j, congestion);

    return {
      junction_id: j.id,
      name: j.name,
      congestion_score: congestion,
      predicted_congestion: predicted,
      current_green: currentGreen,
      suggested_green_time: suggestedGreen,
      increase_seconds: suggestedGreen - currentGreen,
      queue_length: j.queue_length,
      heavy_vehicles: j.heavy_vehicles,
      reasons: getReasons(j, congestion, predicted),
      priority_reason: j.queue_length > 60 ? 'Long Queue Priority' :
        j.heavy_vehicles > 10 ? 'Heavy Vehicle Priority' : 'Standard'
    };
  });

  suggestions.sort((a, b) => b.queue_length - a.queue_length);
  res.json(suggestions);
});

app.post('/api/ai/apply-suggestion', authenticateToken, requireRole('police'), async (req, res) => {
  const { junction_id, green_time } = req.body;
  const junction = trafficData.find(j => j.id === junction_id);

  if (junction) {
    const oldGreenTime = junction.current_green_time || 30;
    junction.current_green_time = green_time;
    junction.last_updated = new Date();
    junction.ai_deployed = true;
    junction.queue_length = Math.max(0, junction.queue_length * 0.7);
    junction.vehicle_count = Math.max(20, junction.vehicle_count * 0.8);
    junction.waiting_time = Math.max(10, junction.waiting_time * 0.75);

    await supabase.from('signal_deployments').insert({
      junction_id,
      junction_name: junction.name,
      officer_email: req.user.email,
      old_green_time: oldGreenTime,
      new_green_time: green_time,
      reason: `AI deployment by ${req.user.email}`
    });

    res.json({
      success: true,
      message: `Signal updated to ${Math.round(green_time)}s`,
      junction_name: junction.name,
      new_queue_length: junction.queue_length,
      old_green_time: oldGreenTime,
      new_green_time: green_time
    });
  } else {
    res.status(404).json({ success: false, message: 'Junction not found' });
  }
});

// ==================== CITIZEN REPORTS (ENHANCED) ====================

// ✅ NEW: Submit report with MULTIPLE images to Supabase Storage
// ==================== CITIZEN REPORTS (ENHANCED) ====================

// Find your POST /api/citizen/report endpoint and update it:
app.post('/api/citizen/report', upload.array('images', 5), async (req, res) => {
  try {
    const { incident_type, description, location_address, location_lat, location_lng, junction_id } = req.body;
    
    // Validate required fields
    if (!incident_type || !description) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if files were uploaded
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'At least one image is required' });
    }

    console.log(`Received ${req.files.length} images, total size: ${(req.files.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024)).toFixed(2)}MB`);

    // Your existing Supabase upload code...
    const imageUrls = [];
    for (const file of req.files) {
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
      const { data, error } = await supabase.storage
        .from('traffic-images')
        .upload(fileName, file.buffer, {
          contentType: 'image/jpeg',
          cacheControl: '3600'
        });

      if (error) {
        console.error('Supabase upload error:', error);
        throw error;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('traffic-images')
        .getPublicUrl(fileName);
      
      imageUrls.push(publicUrl);
    }

    // Insert report into database
    const { data: report, error: dbError } = await supabase
      .from('citizen_reports')
      .insert([{
        incident_type,
        description,
        location_address: location_address || 'Location not specified',
        location_lat: location_lat || null,
        location_lng: location_lng || null,
        junction_id: junction_id || null,
        images: imageUrls,
        status: 'pending'
      }])
      .select()
      .single();

    if (dbError) throw dbError;

    res.json({
      success: true,
      message: 'Report submitted successfully',
      images_uploaded: imageUrls.length,
      report_id: report.id
    });

  } catch (error) {
    console.error('Report submission error:', error);
    
    // Handle specific Multer errors
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        error: 'Images too large. Please use smaller images (max 10MB each)' 
      });
    }
    
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        error: 'Too many files. Maximum 5 images allowed' 
      });
    }

    res.status(500).json({ 
      error: 'Failed to submit report. Please try again.',
      details: error.message 
    });
  }
});


// ✅ Get all reports (NO AUTH - for police dashboard)
app.get('/api/citizen/reports', async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('citizen_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    // Map junction names
    const formattedReports = reports.map(r => {
      const junction = trafficData.find(j => j.id === r.junction_id);
      return {
        ...r,
        junction_name: junction?.name || r.location_address || 'General Area'
      };
    });

    res.json(formattedReports);
  } catch (error) {
    console.error('Fetch reports error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// ✅ Get user's own reports (NO AUTH)
app.get('/api/citizen/my-reports', async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('citizen_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const formattedReports = reports.map(r => {
      const junction = trafficData.find(j => j.id === r.junction_id);
      return {
        ...r,
        junction_name: junction?.name || r.location_address || 'General Area'
      };
    });

    res.json(formattedReports);
  } catch (error) {
    console.error('Fetch my reports error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});


// ✅ Update report status (police only)
app.patch('/api/citizen/reports/:id', authenticateToken, requireRole('police'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const { data, error } = await supabase
    .from('citizen_reports')
    .update({ status, updated_at: new Date() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return res.status(400).json({ success: false, message: error.message });
  }

  res.json({ success: true, data });
});

// ==================== ADMIN ROUTES ====================

app.get('/api/admin/sustainability', authenticateToken, requireRole('admin', 'police'), (req, res) => {
  const totalEmissions = trafficData.reduce((sum, j) => sum + parseFloat(j.emission_rate), 0);
  const avgWaitTime = trafficData.reduce((sum, j) => sum + j.waiting_time, 0) / trafficData.length;
  const totalQueueLength = trafficData.reduce((sum, j) => sum + j.queue_length, 0);
  const baselineEmissions = trafficData.length * 2.5;
  const emissionsSaved = Math.max(0, baselineEmissions - totalEmissions);

  res.json({
    total_emissions: totalEmissions.toFixed(2) + ' kg CO₂/min',
    emissions_saved_today: (emissionsSaved * 60 * 12).toFixed(1) + ' kg',
    avg_wait_time: avgWaitTime.toFixed(0) + 's',
    wait_reduction: '18%',
    total_queue_length: totalQueueLength,
    junctions_optimized: trafficData.filter(j => calculateCongestion(j) < 60).length,
    efficiency_score: ((3 - trafficData.filter(j => calculateCongestion(j) > 70).length) / 3 * 100).toFixed(0) + '%'
  });
});

app.get('/api/officers/metrics', authenticateToken, requireRole('admin', 'police'), async (req, res) => {
  const { count } = await supabase
    .from('signal_deployments')
    .select('*', { count: 'exact', head: true });

  res.json({
    active_officers: 12,
    manual_overrides_today: count || 8,
    ai_acceptance_rate: '76%',
    incidents_managed: 15,
    avg_response_time: '4.2 min'
  });
});

// ==================== EMERGENCY ROUTES ====================

app.post('/api/emergency/detect', authenticateToken, requireRole('police'), (req, res) => {
  const { junction_id, vehicle_type, route } = req.body;

  route.forEach(jId => {
    const j = trafficData.find(junction => junction.id === jId);
    if (j) {
      j.emergency_flag = true;
      j.vehicle_count *= 0.6;
    }
  });

  setTimeout(() => {
    route.forEach(jId => {
      const j = trafficData.find(junction => junction.id === jId);
      if (j) j.emergency_flag = false;
    });
  }, 120000);

  res.json({
    success: true,
    corridor_active: true,
    route: route.map(id => trafficData.find(j => j.id === id)?.name),
    eta_saved: '7 minutes'
  });
});

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'File too large',
        message: 'Images must be smaller than 10MB each'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        error: 'Too many files',
        message: 'Maximum 5 images allowed'
      });
    }
  }
  
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// ==================== SERVER START ====================

app.listen(5000, () => {
  console.log('🚦 Smart Traffic Backend LIVE on http://localhost:5000');
  console.log('📊 Real-world simulation active');
  console.log('🔐 Authentication enabled');
  console.log('🌍 Sustainability tracking enabled');
  console.log('📸 Image upload to Supabase Storage enabled');
});
