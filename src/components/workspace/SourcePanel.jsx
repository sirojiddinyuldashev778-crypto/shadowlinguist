import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';

const SourcePanel = ({ lesson, globalLang }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState('0:00');
  const [duration, setDuration] = useState('0:00');
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef(null);

  // Reset state when lesson changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.load();
    }
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime('0:00');
    setDuration('0:00');
  }, [lesson]);

  const formatTime = (time) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const togglePlay = () => {
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleRestart = () => {
    audioRef.current.currentTime = 0;
    if (!isPlaying) {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
    }
    setIsMuted(!isMuted);
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const current = audioRef.current.currentTime;
    const dur = audioRef.current.duration;
    if (!isNaN(dur)) {
      setProgress((current / dur) * 100);
    }
    setCurrentTime(formatTime(current));
  };

  const handleLoadedMetadata = () => {
    if (!audioRef.current) return;
    setDuration(formatTime(audioRef.current.duration));
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setProgress(0);
    if (audioRef.current) audioRef.current.currentTime = 0;
  };

  const handleProgressClick = (e) => {
    if (!audioRef.current || isNaN(audioRef.current.duration)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = pos * audioRef.current.duration;
  };

  if (!lesson) return null;

  return (
    <div className="w-full h-full flex flex-col gap-6">
      {lesson.type === 'video' ? (
        <div className="glass-card overflow-hidden flex flex-col h-full">
          <div className="bg-gray-900 w-full rounded-t-2xl flex items-center justify-center relative" style={{ paddingTop: '56.25%' }}>
            <iframe 
              className="absolute top-0 left-0 w-full h-full rounded-t-2xl"
              src={lesson.videoUrl} 
              title="YouTube video player" 
              frameBorder="0" 
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
              allowFullScreen>
            </iframe>
          </div>
          <div className="p-6 bg-white/40 flex-1 flex flex-col justify-center text-center">
            <h3 className="font-bold text-gray-900 text-lg mb-2">Watch & Shadow</h3>
            <p className="text-gray-600 text-sm max-w-sm mx-auto">
              The transcript is hidden for Upper Intermediate level. Watch the video, listen carefully, and record your shadowing attempt. The transcript will be revealed during the feedback phase.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Hidden native audio element */}
          <audio 
            ref={audioRef} 
            src={lesson.audioUrl}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleEnded}
          />

          {/* Audio Player UI */}
          <div className="glass-card p-6 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-gray-900 text-lg">Native Speaker Audio</h3>
              <button onClick={toggleMute} className="text-gray-400 hover:text-gold transition-colors">
                {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
            </div>
            
            {/* Progress Bar */}
            <div 
              className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden cursor-pointer group"
              onClick={handleProgressClick}
            >
              <div 
                className="bg-gold h-full rounded-full group-hover:bg-gold-dark transition-colors"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-xs text-gray-400 font-medium font-mono">
              <span>{currentTime}</span>
              <span>{duration}</span>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-6 mt-2">
              <button onClick={handleRestart} className="text-gray-400 hover:text-gold transition-colors">
                <RotateCcw size={24} />
              </button>
              <button 
                onClick={togglePlay}
                className="w-14 h-14 rounded-full bg-gold hover:bg-gold-dark text-white flex items-center justify-center shadow-lg shadow-gold/30 transition-all hover:scale-105"
              >
                {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
              </button>
            </div>
          </div>

          {/* Transcript Box */}
          <div className="glass-card p-6 flex-1 flex flex-col">
            <h3 className="font-bold text-gray-900 text-lg mb-4">Transcript</h3>
            <div className="flex-1 overflow-y-auto pr-2 space-y-4">
              <div className="p-4 rounded-xl bg-white/60 border border-gray-100 text-gray-800 font-medium leading-relaxed shadow-sm">
                {lesson.en}
              </div>
              <div className="p-4 rounded-xl bg-gold/5 border border-gold/20 text-gray-700 italic leading-relaxed">
                {globalLang === 'RU' ? lesson.ru : lesson.uz}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SourcePanel;
