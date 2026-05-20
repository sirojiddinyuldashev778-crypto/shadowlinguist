import React from 'react';
import { BookOpen } from 'lucide-react';

const Hero = () => {
  return (
    <section className="text-center max-w-3xl mx-auto mt-8 sm:mt-16 mb-12 px-6 z-10 relative">
      <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full glass-card mb-8 text-gold text-sm font-bold tracking-widest uppercase shadow-sm">
        <BookOpen size={16} />
        <span>PhD Research Platform</span>
      </div>
      <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-gray-900 mb-6 leading-tight">
        Master Languages with the <br className="hidden sm:block" />
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold to-gold-dark">
          Shadowing Method
        </span>
      </h1>
      <p className="text-lg md:text-xl text-gray-600 mb-8 leading-relaxed max-w-2xl mx-auto font-medium">
        An immersive educational platform designed to accelerate foreign language acquisition through scientifically proven shadowing techniques. 
        <br/><br/>
        <span className="text-sm text-gray-400 italic font-normal">
          (RU) Инновационная платформа для изучения языков методом Shadowing. <br/>
          (UZ) Shadowing usuli orqali tillarni o'rganish uchun innovatsion platforma.
        </span>
      </p>
    </section>
  );
};

export default Hero;
