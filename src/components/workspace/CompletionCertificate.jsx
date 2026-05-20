import React, { useRef } from 'react';
import { Award, Download, Printer, ArrowLeft, Star, Shield } from 'lucide-react';

const CompletionCertificate = ({ studentName, scores, onClose }) => {
  const certRef = useRef(null);
  const certNumber = `SLM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const handlePrint = () => {
    const printContent = certRef.current;
    const win = window.open('', '_blank');
    win.document.write(`
      <html>
        <head>
          <title>ShadowLinguist Certificate - ${studentName}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap');
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #f5f5f5; }
            @media print {
              body { background: white; }
              .no-print { display: none !important; }
            }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => { win.print(); }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-gray-900 to-gray-800 flex flex-col">
      {/* Top Controls */}
      <div className="flex justify-between items-center px-6 py-4 shrink-0">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-white/70 hover:text-white font-medium text-sm transition-colors"
        >
          <ArrowLeft size={18} />
          Back to Home
        </button>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 bg-gold hover:bg-gold-dark text-white font-bold py-2.5 px-5 rounded-xl transition-all text-sm shadow-lg shadow-gold/30"
        >
          <Printer size={16} />
          Print Certificate
        </button>
      </div>

      {/* Certificate Display Area */}
      <div className="flex-1 overflow-auto flex items-start justify-center px-4 pb-8">
        <div ref={certRef}>
          <div 
            style={{
              width: '800px',
              maxWidth: '95vw',
              aspectRatio: '1.414',
              background: 'white',
              position: 'relative',
              overflow: 'hidden',
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {/* Decorative Gold Border */}
            <div style={{
              position: 'absolute', inset: '12px',
              border: '3px solid #D4AF37',
              borderRadius: '4px',
              pointerEvents: 'none',
            }}></div>
            <div style={{
              position: 'absolute', inset: '18px',
              border: '1px solid #D4AF3740',
              borderRadius: '2px',
              pointerEvents: 'none',
            }}></div>

            {/* Corner Ornaments */}
            {['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((corner) => (
              <div key={corner} style={{
                position: 'absolute',
                width: '60px', height: '60px',
                ...(corner.includes('top') ? { top: '24px' } : { bottom: '24px' }),
                ...(corner.includes('left') ? { left: '24px' } : { right: '24px' }),
                borderColor: '#D4AF37',
                borderStyle: 'solid',
                borderWidth: '0',
                ...(corner.includes('top') && corner.includes('left') && { borderTopWidth: '2px', borderLeftWidth: '2px' }),
                ...(corner.includes('top') && corner.includes('right') && { borderTopWidth: '2px', borderRightWidth: '2px' }),
                ...(corner.includes('bottom') && corner.includes('left') && { borderBottomWidth: '2px', borderLeftWidth: '2px' }),
                ...(corner.includes('bottom') && corner.includes('right') && { borderBottomWidth: '2px', borderRightWidth: '2px' }),
              }}></div>
            ))}

            {/* Watermark Pattern */}
            <div style={{
              position: 'absolute', inset: 0,
              backgroundImage: `radial-gradient(circle at 50% 50%, rgba(212,175,55,0.03) 0%, transparent 70%)`,
              pointerEvents: 'none',
            }}></div>

            {/* Main Content */}
            <div style={{
              position: 'relative', zIndex: 1,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              height: '100%',
              padding: '50px 60px',
              textAlign: 'center',
            }}>
              {/* Logo */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                marginBottom: '8px',
              }}>
                <div style={{
                  width: '36px', height: '36px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #D4AF37, #C5A059)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'white', fontWeight: 'bold', fontSize: '18px',
                }}>S</div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '20px', fontWeight: 800, color: '#111', letterSpacing: '-0.5px' }}>
                    Shadow<span style={{ color: '#D4AF37' }}>Linguist</span>
                  </span>
                  <span style={{ fontSize: '7px', fontWeight: 600, color: '#D4AF3799', letterSpacing: '3px', textTransform: 'uppercase' }}>
                    by M. Zafarova
                  </span>
                </div>
              </div>

              {/* Title */}
              <div style={{ marginBottom: '6px' }}>
                <p style={{ fontSize: '11px', fontWeight: 500, color: '#999', letterSpacing: '6px', textTransform: 'uppercase', marginBottom: '8px' }}>
                  This is to certify that
                </p>
                <h1 style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: '42px', fontWeight: 700, color: '#111',
                  lineHeight: 1.1,
                }}>
                  Certificate of Completion
                </h1>
              </div>

              {/* Divider */}
              <div style={{ width: '120px', height: '2px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)', margin: '14px 0' }}></div>

              {/* Student Name */}
              <p style={{ fontSize: '11px', color: '#888', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '4px' }}>
                is proudly awarded to
              </p>
              <h2 style={{
                fontFamily: "'Playfair Display', serif",
                fontSize: '32px', fontWeight: 700, color: '#D4AF37',
                borderBottom: '2px solid #D4AF3730',
                paddingBottom: '6px', marginBottom: '12px',
                minWidth: '300px',
              }}>
                {studentName || 'Student Name'}
              </h2>

              {/* Description */}
              <p style={{ fontSize: '12px', color: '#666', lineHeight: 1.7, maxWidth: '480px', marginBottom: '18px' }}>
                for successfully completing the <strong style={{ color: '#333' }}>Shadowing Method</strong> speaking skills development program,
                demonstrating proficiency in English pronunciation, fluency, and rhythm through all training modules.
              </p>

              {/* Scores Summary */}
              <div style={{
                display: 'flex', gap: '24px', marginBottom: '24px',
                background: '#FAFAF8', borderRadius: '12px',
                padding: '12px 28px', border: '1px solid #f0ebe0',
              }}>
                {[
                  { label: 'Pronunciation', value: scores?.pronunciation || 87 },
                  { label: 'Fluency', value: scores?.fluency || 82 },
                  { label: 'Rhythm', value: scores?.rhythm || 89 },
                  { label: 'Overall', value: scores?.overall || 86 },
                ].map((item) => (
                  <div key={item.label} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: item.label === 'Overall' ? '#D4AF37' : '#333' }}>
                      {item.value}%
                    </div>
                    <div style={{ fontSize: '9px', color: '#999', letterSpacing: '1px', textTransform: 'uppercase', fontWeight: 600 }}>
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom: Signatures + Seal */}
              <div style={{
                display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
                width: '100%', maxWidth: '560px',
              }}>
                {/* Left: Researcher Signature */}
                <div style={{ textAlign: 'center', flex: 1 }}>
                  <div style={{
                    fontFamily: "'Playfair Display', serif",
                    fontSize: '20px', fontStyle: 'italic', color: '#555',
                    marginBottom: '4px',
                  }}>
                    M. Zafarova
                  </div>
                  <div style={{ width: '140px', height: '1px', background: '#ccc', margin: '0 auto 4px' }}></div>
                  <div style={{ fontSize: '9px', color: '#999', fontWeight: 600, letterSpacing: '1px' }}>
                    PhD Researcher
                  </div>
                </div>

                {/* Center: Official Seal */}
                <div style={{
                  width: '90px', height: '90px',
                  borderRadius: '50%',
                  border: '3px solid #D4AF37',
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center',
                  position: 'relative',
                  margin: '0 20px',
                  flexShrink: 0,
                }}>
                  <div style={{
                    position: 'absolute', inset: '4px',
                    borderRadius: '50%',
                    border: '1.5px dashed #D4AF3770',
                  }}></div>
                  <div style={{
                    fontSize: '7px', fontWeight: 700,
                    color: '#D4AF37', letterSpacing: '2px',
                    textTransform: 'uppercase',
                    position: 'absolute', top: '14px',
                  }}>
                    VERIFIED
                  </div>
                  <div style={{
                    fontSize: '20px', fontWeight: 900,
                    color: '#D4AF37', lineHeight: 1, marginTop: '4px',
                  }}>
                    S
                  </div>
                  <div style={{
                    fontSize: '6px', fontWeight: 700,
                    color: '#D4AF37', letterSpacing: '1.5px',
                    textTransform: 'uppercase',
                    position: 'absolute', bottom: '14px',
                  }}>
                    SHADOWLINGUIST
                  </div>
                </div>

                {/* Right: Date */}
                <div style={{ textAlign: 'center', flex: 1 }}>
                  <div style={{
                    fontSize: '14px', fontWeight: 600, color: '#555',
                    marginBottom: '4px',
                  }}>
                    {dateStr}
                  </div>
                  <div style={{ width: '140px', height: '1px', background: '#ccc', margin: '0 auto 4px' }}></div>
                  <div style={{ fontSize: '9px', color: '#999', fontWeight: 600, letterSpacing: '1px' }}>
                    Date of Completion
                  </div>
                </div>
              </div>

              {/* Certificate ID */}
              <div style={{ marginTop: '16px', fontSize: '9px', color: '#bbb', letterSpacing: '2px' }}>
                Certificate No: {certNumber}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompletionCertificate;
