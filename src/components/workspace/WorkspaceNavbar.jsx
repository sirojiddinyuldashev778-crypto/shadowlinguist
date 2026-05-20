import React, { useState } from 'react';
import { LogOut, BookOpen, X, Globe } from 'lucide-react';

const WorkspaceNavbar = ({ onLogout, currentLessonNumber, totalLessons, globalLang, setGlobalLang }) => {
  const [showAbout, setShowAbout] = useState(false);

  return (
    <>
      <header className="w-full py-4 px-6 sm:px-8 flex justify-between items-center max-w-7xl mx-auto z-10 relative">
        {/* Left: Logo + Author */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-gold/20">
            S
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="text-xl font-extrabold tracking-tight text-gray-900 leading-tight">
              Shadow<span className="text-gold">Linguist</span>
            </span>
            <span className="text-[10px] font-medium text-gold/70 tracking-widest uppercase leading-none">
              by M. Zafarova
            </span>
          </div>
        </div>

        {/* Center: Lesson Progress */}
        <div className="glass-card px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 shadow-sm border border-gold/20">
          Lesson <span className="text-gold">{currentLessonNumber}</span> of <span className="text-gray-500">{totalLessons}</span>
        </div>

        {/* Right: Lang Toggle + About + End Session */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Language Toggle */}
          <div className="glass-card p-1 flex items-center gap-0.5 rounded-xl">
            <button 
              onClick={() => setGlobalLang('RU')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 ${
                globalLang === 'RU' ? 'bg-gold text-white shadow-md' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              RU
            </button>
            <button 
              onClick={() => setGlobalLang('UZ')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 ${
                globalLang === 'UZ' ? 'bg-gold text-white shadow-md' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              UZ
            </button>
          </div>

          {/* About Research */}
          <button 
            onClick={() => setShowAbout(true)}
            className="glass-card p-2 sm:px-3 sm:py-2 flex items-center gap-1.5 rounded-xl text-xs font-semibold text-gray-600 hover:text-gold hover:border-gold/30 transition-all duration-300"
            title="About Research"
          >
            <BookOpen size={16} />
            <span className="hidden md:block">About Research</span>
          </button>

          {/* End Session */}
          <button 
            onClick={onLogout}
            className="glass-card p-2 sm:px-3 sm:py-2 flex items-center gap-1.5 rounded-xl text-xs font-semibold text-red-500 hover:text-red-600 hover:bg-red-50/50 transition-all duration-300"
          >
            <LogOut size={16} />
            <span className="hidden md:block">End Session</span>
          </button>
        </div>
      </header>

      {/* About Research Modal */}
      {showAbout && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-md bg-black/20"
          onClick={(e) => { if (e.target === e.currentTarget) setShowAbout(false); }}
        >
          <div className="bg-white/95 backdrop-blur-2xl max-w-md w-full rounded-3xl shadow-2xl border border-gold/20 overflow-hidden relative">
            {/* Gold Accent Top */}
            <div className="h-1.5 w-full bg-gradient-to-r from-gold to-gold-dark"></div>
            
            <div className="p-8 sm:p-10">
              {/* Close Button */}
              <button 
                onClick={() => setShowAbout(false)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-700 transition-colors"
              >
                <X size={16} />
              </button>

              {/* Content */}
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold/20 to-gold/5 flex items-center justify-center mb-5 border border-gold/20">
                  <BookOpen size={28} className="text-gold" />
                </div>
                
                <h3 className="text-xl font-bold text-gray-900 mb-2">PhD Research Project</h3>
                
                <div className="w-12 h-0.5 bg-gold/30 rounded-full mb-5"></div>
                
                <p className="text-gray-600 leading-relaxed mb-6 text-sm">
                  <span className="font-semibold text-gray-800">Development of speaking skills using the Shadowing method</span>
                </p>

                <div className="w-full bg-gray-50 rounded-2xl p-5 border border-gray-100 space-y-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">Author</span>
                    <span className="font-bold text-gray-900">Malika Zafarova</span>
                  </div>
                  <div className="w-full h-px bg-gray-200"></div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">Type</span>
                    <span className="font-semibold text-gray-700">PhD Dissertation</span>
                  </div>
                  <div className="w-full h-px bg-gray-200"></div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">Year</span>
                    <span className="font-semibold text-gray-700">2026</span>
                  </div>
                  <div className="w-full h-px bg-gray-200"></div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">Method</span>
                    <span className="font-semibold text-gold">Shadowing Technique</span>
                  </div>
                </div>

                <button 
                  onClick={() => setShowAbout(false)}
                  className="mt-6 w-full bg-gray-900 hover:bg-black text-white font-bold py-3 px-4 rounded-xl transition-all duration-300 text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default WorkspaceNavbar;
