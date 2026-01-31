const express = require('express');
const router = express.Router();
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Configure multer for memory storage
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images allowed'));
    }
  }
});

// Submit report with images
router.post('/report', upload.array('images', 5), async (req, res) => {
  try {
    console.log('📥 Received report submission');
    console.log('Body:', req.body);
    console.log('Files:', req.files?.length || 0);

    const { 
      incident_type, 
      description, 
      location_lat, 
      location_lng,
      location_address,
      junction_id 
    } = req.body;

    // Upload images to Supabase Storage
    const imageUrls = [];
    
    if (req.files && req.files.length > 0) {
      console.log('📤 Uploading images...');
      
      for (const file of req.files) {
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${file.mimetype.split('/')[1]}`;
        const filePath = `reports/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('citizen-reports')
          .upload(filePath, file.buffer, {
            contentType: file.mimetype,
            upsert: false
          });

        if (uploadError) {
          console.error('Upload error:', uploadError);
          continue;
        }

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('citizen-reports')
          .getPublicUrl(filePath);

        imageUrls.push(publicUrl);
        console.log('✅ Uploaded:', publicUrl);
      }
    }

    // Insert report into database
    const { data: report, error: dbError } = await supabase
      .from('citizen_reports')
      .insert({
        user_id: 'citizen_user',
        junction_id: junction_id ? parseInt(junction_id) : null,
        incident_type,
        description,
        location_lat: location_lat ? parseFloat(location_lat) : null,
        location_lng: location_lng ? parseFloat(location_lng) : null,
        location_address: location_address || 'Not specified',
        images: imageUrls,
        is_junction_related: !!junction_id,
        status: 'pending',
        upvotes: 0
      })
      .select()
      .single();

    if (dbError) {
      console.error('❌ Database error:', dbError);
      return res.status(500).json({ error: 'Failed to save report', details: dbError.message });
    }

    console.log('✅ Report saved:', report.id);

    // Get junction name if applicable
    let junctionName = 'General Area';
    if (junction_id) {
      const { data: junction } = await supabase
        .from('junctions')
        .select('name')
        .eq('id', junction_id)
        .single();
      if (junction) junctionName = junction.name;
    }

    res.json({ 
      success: true, 
      message: 'Report submitted successfully',
      report_id: report.id,
      images_uploaded: imageUrls.length,
      junction_name: junctionName
    });

  } catch (error) {
    console.error('❌ Report submission error:', error);
    res.status(500).json({ 
      error: 'Failed to submit report',
      details: error.message 
    });
  }
});

// Get user's reports
router.get('/my-reports', async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('citizen_reports')
      .select(`
        *,
        junctions (name)
      `)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const formattedReports = reports.map(r => ({
      ...r,
      junction_name: r.junctions?.name || r.location_address || 'General Area'
    }));

    res.json(formattedReports);
  } catch (error) {
    console.error('Fetch reports error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// Get all reports (for police)
router.get('/reports', async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('citizen_reports')
      .select(`
        *,
        junctions (name)
      `)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    const formattedReports = reports.map(r => ({
      ...r,
      junction_name: r.junctions?.name || r.location_address || 'General Area'
    }));

    res.json(formattedReports);
  } catch (error) {
    console.error('Fetch all reports error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

module.exports = router;
