import React, { useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import AuthForm from './components/AuthForm';
import Workspace from './components/workspace/Workspace';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userGender, setUserGender] = useState('');
  const [studentName, setStudentName] = useState('');
  const [participant, setParticipant] = useState(null);
  const [languageLevel, setLanguageLevel] = useState('');
  const [globalLang, setGlobalLang] = useState('UZ');

  const handleLogin = (gender, fullName, level, newParticipant) => {
    setParticipant(newParticipant);
    setUserGender(gender);
    setStudentName(fullName);
    setLanguageLevel(level);
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUserGender('');
    setStudentName('');
    setParticipant(null);
  };

  // If logged in, show the main Workspace
  if (isLoggedIn) {
    return <Workspace participant={participant} onLogout={handleLogout} gender={userGender} studentName={studentName} languageLevel={languageLevel} globalLang={globalLang} setGlobalLang={setGlobalLang} />;
  }

  // Otherwise, show the Landing/Auth page
  return (
    <div className="min-h-screen flex flex-col relative pb-10 selection:bg-gold/20 selection:text-gold-dark">
      {/* Subtle Background Elements for Glassmorphism contrast */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-gold/5 blur-[120px]"></div>
        <div className="absolute top-[60%] -right-[10%] w-[40%] h-[60%] rounded-full bg-gold/5 blur-[100px]"></div>
      </div>

      <Header globalLang={globalLang} setGlobalLang={setGlobalLang} />
      
      <main className="flex-1 flex flex-col items-center justify-center w-full mt-4">
        <Hero />
        <AuthForm onLogin={handleLogin} />
      </main>
      
      <footer className="w-full text-center text-xs text-gray-400 font-medium mt-auto pt-8 pb-4 z-10 relative">
        © {new Date().getFullYear()} ShadowLinguist. Developed by{' '}
        <span className="text-gold font-semibold">M. Zafarova</span>{' '}
        as part of a PhD Research Project.
      </footer>
    </div>
  );
}

export default App;
