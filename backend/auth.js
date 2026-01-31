const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Default credentials
const DEFAULT_USERS = {
  police: {
    email: process.env.POLICE_EMAIL,
    password: process.env.POLICE_PASSWORD,
    role: 'police'
  },
  admin: {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    role: 'admin'
  }
};

// Hash passwords on startup
async function initializeDefaultUsers() {
  for (const [key, user] of Object.entries(DEFAULT_USERS)) {
    const hash = await bcrypt.hash(user.password, 10);
    
    const { error } = await supabase
      .from('users')
      .upsert({
        email: user.email,
        password_hash: hash,
        role: user.role,
        full_name: key === 'police' ? 'Traffic Officer' : 'City Admin'
      }, { onConflict: 'email' });
    
    if (!error) {
      console.log(`✅ ${key} user initialized`);
    }
  }
}

// Login function
async function login(email, password) {
  // Fetch user
  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .single();
  
  if (error || !user) {
    return { success: false, message: 'User not found' };
  }
  
  // Verify password
  const validPassword = await bcrypt.compare(password, user.password_hash);
  
  if (!validPassword) {
    return { success: false, message: 'Invalid password' };
  }
  
  // Generate JWT
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
  
  return {
    success: true,
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name
    }
  };
}

// Signup function (citizens only)
async function signup(email, password, fullName, phone) {
  // Hash password
  const hash = await bcrypt.hash(password, 10);
  
  // Insert user
  const { data, error } = await supabase
    .from('users')
    .insert({
      email,
      password_hash: hash,
      role: 'citizen',
      full_name: fullName,
      phone
    })
    .select()
    .single();
  
  if (error) {
    return { success: false, message: error.message };
  }
  
  // Generate JWT
  const token = jwt.sign(
    { id: data.id, email: data.email, role: 'citizen' },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
  
  return {
    success: true,
    token,
    user: {
      id: data.id,
      email: data.email,
      role: 'citizen',
      full_name: fullName
    }
  };
}

// Middleware to verify token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'Access denied' });
  }
  
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid token' });
    }
    req.user = user;
    next();
  });
}

// Check if user has required role
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = {
  initializeDefaultUsers,
  login,
  signup,
  authenticateToken,
  requireRole,
  supabase
};
