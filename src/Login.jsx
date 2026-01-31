import { useState } from 'react';
import { useAuth } from './AuthContext';

export function Login() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const { login, signup } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const result = isSignup 
      ? await signup(email, password, fullName, phone)
      : await login(email, password);

    if (!result.success) {
      setError(result.message);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      padding: '2rem'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '450px',
        background: 'rgba(255,255,255,0.05)',
        backdropFilter: 'blur(20px)',
        borderRadius: '32px',
        border: '1px solid rgba(255,255,255,0.1)',
        padding: '3rem',
        boxShadow: '0 30px 80px rgba(0,0,0,0.5)'
      }}>
        <h1 style={{
          fontSize: '2.5rem',
          fontWeight: '900',
          background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          textAlign: 'center',
          marginBottom: '0.5rem'
        }}>
          🚦 TrafficAI
        </h1>
        <p style={{ textAlign: 'center', opacity: 0.8, marginBottom: '2rem', color: 'white' }}>
          {isSignup ? 'Create Citizen Account' : 'Sign In'}
        </p>

        {error && (
          <div style={{
            padding: '1rem',
            background: 'rgba(239,68,68,0.2)',
            border: '1px solid rgba(239,68,68,0.5)',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            color: '#ef4444'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {isSignup && (
            <>
              <input
                type="text"
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required={isSignup}
                style={{
                  width: '100%',
                  padding: '1rem',
                  marginBottom: '1rem',
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '1rem',
                  outline: 'none'
                }}
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={{
                  width: '100%',
                  padding: '1rem',
                  marginBottom: '1rem',
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '12px',
                  color: 'white',
                  fontSize: '1rem',
                  outline: 'none'
                }}
              />
            </>
          )}

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '1rem',
              marginBottom: '1rem',
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '12px',
              color: 'white',
              fontSize: '1rem',
              outline: 'none'
            }}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '1rem',
              marginBottom: '1.5rem',
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '12px',
              color: 'white',
              fontSize: '1rem',
              outline: 'none'
            }}
          />

          <button
            type="submit"
            style={{
              width: '100%',
              padding: '1rem',
              background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
              border: 'none',
              borderRadius: '12px',
              color: 'white',
              fontSize: '1.1rem',
              fontWeight: '700',
              cursor: 'pointer',
              marginBottom: '1rem',
              boxShadow: '0 10px 30px rgba(59,130,246,0.4)'
            }}
          >
            {isSignup ? '🚀 Create Account' : '🔓 Sign In'}
          </button>
        </form>

        <button
          onClick={() => {
            setIsSignup(!isSignup);
            setError('');
          }}
          style={{
            width: '100%',
            padding: '1rem',
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '12px',
            color: 'white',
            fontSize: '1rem',
            cursor: 'pointer'
          }}
        >
          {isSignup ? 'Already have an account? Sign In' : 'New here? Create Account'}
        </button>

        {!isSignup && (
          <div style={{
            marginTop: '2rem',
            padding: '1.5rem',
            background: 'rgba(59,130,246,0.1)',
            borderRadius: '12px',
            border: '1px solid rgba(59,130,246,0.3)',
            color: 'white'
          }}>
            <p style={{ fontWeight: '700', marginBottom: '0.75rem', fontSize: '0.9rem' }}>
              🔑 Demo Credentials:
            </p>
            <p style={{ fontSize: '0.85rem', opacity: 0.9, marginBottom: '0.5rem' }}>
              <strong>Police:</strong> officer@trafficai.com / TrafficPolice123
            </p>
            <p style={{ fontSize: '0.85rem', opacity: '0.9' }}>
              <strong>Admin:</strong> admin@trafficai.com / CityAdmin123
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
