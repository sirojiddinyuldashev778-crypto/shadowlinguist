import React from 'react';
import { Send } from 'lucide-react';

const BottomBar = ({ isSubmitReady, onSubmitClick }) => {
  return (
    <div className="w-full max-w-7xl mx-auto px-6 sm:px-8 pb-6 pt-4 z-10 relative">
      <div className="glass-card p-4 flex justify-between items-center sm:flex-row flex-col gap-4">
        <p className="text-sm font-medium text-gray-500 text-center sm:text-left">
          Ensure you are in a quiet environment before submitting your audio.
        </p>
        
        <button
          onClick={onSubmitClick}
          disabled={!isSubmitReady}
          className={`px-8 py-3.5 rounded-xl font-bold transition-all duration-300 flex items-center gap-2 ${
            isSubmitReady 
              ? 'bg-gradient-to-r from-gold to-gold-dark text-white shadow-lg shadow-gold/30 hover:shadow-xl hover:-translate-y-0.5 hover:from-gold-dark hover:to-gold' 
              : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
          }`}
        >
          Submit & Analyze
          <Send size={18} />
        </button>
      </div>
    </div>
  );
};

export default BottomBar;
