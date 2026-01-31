// src/components/Logo.jsx
export function Logo({ size = 80 }) {
  return (
    <div style={{
      position: 'relative',
      width: size,
      height: size * 2,
      background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
      borderRadius: size / 5,
      padding: size / 10,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-around',
      alignItems: 'center',
      border: `${size / 20}px solid rgba(255,255,255,0.2)`,
      boxShadow: `0 ${size / 8}px ${size / 2}px rgba(0,0,0,0.6)`,
      animation: 'float 3s ease-in-out infinite'
    }}>
      {/* Red Light */}
      <div style={{
        width: size / 2.5,
        height: size / 2.5,
        borderRadius: '50%',
        background: 'radial-gradient(circle, #ef4444 0%, #991b1b 100%)',
        boxShadow: '0 0 20px #ef4444, inset 0 2px 8px rgba(0,0,0,0.5)',
        animation: 'pulse 3s ease-in-out infinite'
      }}></div>
      
      {/* Yellow Light */}
      <div style={{
        width: size / 2.5,
        height: size / 2.5,
        borderRadius: '50%',
        background: 'radial-gradient(circle, #f59e0b 0%, #b45309 100%)',
        boxShadow: '0 0 20px #f59e0b, inset 0 2px 8px rgba(0,0,0,0.5)',
        animation: 'pulse 3s ease-in-out infinite 1s'
      }}></div>
      
      {/* Green Light (Active) */}
      <div style={{
        width: size / 2.5,
        height: size / 2.5,
        borderRadius: '50%',
        background: 'radial-gradient(circle, #10b981 0%, #065f46 100%)',
        boxShadow: '0 0 30px #10b981, 0 0 60px #10b98150, inset 0 2px 8px rgba(0,0,0,0.5)',
        animation: 'glow 2s ease-in-out infinite'
      }}></div>
      
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; transform: scale(0.95); }
          50% { opacity: 1; transform: scale(1); }
        }
        @keyframes glow {
          0%, 100% { box-shadow: 0 0 20px #10b981, 0 0 40px #10b98150; }
          50% { box-shadow: 0 0 40px #10b981, 0 0 80px #10b981; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
}
