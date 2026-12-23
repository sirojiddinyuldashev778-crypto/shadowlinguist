import React, { useState } from 'react';
import { User, GraduationCap, Languages, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';
import { registerParticipant } from '../utils/studyApi';

const AuthForm = ({ onLogin }) => {
  const [formData, setFormData] = useState({
    fullName: '',
    academicGroup: '',
    languageLevel: '',
    gender: ''
  });
  const [consent, setConsent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const participant = await registerParticipant({ ...formData, consent });
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        if (onLogin) onLogin(formData.gender, formData.fullName, formData.languageLevel, participant);
      }, 2000); // Wait 2s to show success message before redirecting
      setFormData({ fullName: '', academicGroup: '', languageLevel: '' });
    } catch (error) {
      console.error('Submission failed', error);
      alert('Failed to submit form. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto relative px-4 sm:px-0 z-10 pb-10">
      <div className="absolute -inset-1 bg-gradient-to-r from-gold/30 to-gold-light/30 rounded-[2.5rem] blur-2xl opacity-60"></div>
      
      <div className="glass-card p-8 sm:p-10 relative">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Join the Study</h2>
          <p className="text-gray-500 text-sm font-medium">Enter your academic details to get started</p>
        </div>

        {isSuccess ? (
          <div className="bg-green-50/80 backdrop-blur-sm text-green-700 p-6 rounded-2xl text-center font-semibold border border-green-200 shadow-sm flex flex-col items-center gap-4 animate-in fade-in duration-500">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center text-green-600 shadow-inner">
              <CheckCircle2 size={32} />
            </div>
            <div className="space-y-1">
              <p className="text-lg">Registration Successful!</p>
              <p className="text-sm font-normal text-green-600/80">Your details have been sent to the research coordinator.</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 animate-in fade-in duration-500">
            <div className="relative">
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Full Name</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-gold">
                  <User size={18} className="text-gray-400 group-focus-within:text-gold transition-colors" />
                </div>
                <input 
                  type="text" 
                  name="fullName"
                  required
                  value={formData.fullName}
                  onChange={handleChange}
                  className="glass-input pl-11" 
                  placeholder="John Doe"
                />
              </div>
            </div>

            <div className="relative">
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Academic Group / ID</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-gold">
                  <GraduationCap size={18} className="text-gray-400 group-focus-within:text-gold transition-colors" />
                </div>
                <input 
                  type="text" 
                  name="academicGroup"
                  required
                  value={formData.academicGroup}
                  onChange={handleChange}
                  className="glass-input pl-11" 
                  placeholder="Group 101"
                />
              </div>
            </div>

            <div className="relative">
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Language Level</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-gold">
                  <Languages size={18} className="text-gray-400 group-focus-within:text-gold transition-colors" />
                </div>
                <select 
                  name="languageLevel"
                  required
                  value={formData.languageLevel}
                  onChange={handleChange}
                  className="glass-input pl-11 appearance-none bg-white/40 cursor-pointer"
                >
                  <option value="" disabled>Select your level</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Upper Intermediate">Upper Intermediate</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400 group-focus-within:text-gold transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>
              </div>
            </div>

            <div className="relative">
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Gender</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-gold">
                  <User size={18} className="text-gray-400 group-focus-within:text-gold transition-colors" />
                </div>
                <select 
                  name="gender"
                  required
                  value={formData.gender}
                  onChange={handleChange}
                  className="glass-input pl-11 appearance-none bg-white/40 cursor-pointer"
                >
                  <option value="" disabled>Select Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400 group-focus-within:text-gold transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>
              </div>
            </div>

            <label className="flex items-start gap-3 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                name="consent"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 shrink-0"
              />
              <span>I agree that my details, voice recordings and scores will be stored and used for this PhD research.</span>
            </label>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full mt-8 bg-gradient-to-r from-gold to-gold-dark hover:from-gold-dark hover:to-gold text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-gold/25 hover:shadow-xl hover:shadow-gold/40 hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0"
            >
              {isSubmitting ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <>
                  Register for Study
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default AuthForm;
