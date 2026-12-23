import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Trash2 } from 'lucide-react';

const ActionPanel = ({ onRecordingComplete }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // Cleanup object URL when component unmounts to prevent memory leaks
  useEffect(() => {
    return () => {
      if (recordedAudioUrl) {
        URL.revokeObjectURL(recordedAudioUrl);
      }
    };
  }, [recordedAudioUrl]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setPermissionDenied(false);
      
      const mediaRecorder = new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(audioBlob);
        setRecordedAudioUrl(url);
        setHasRecorded(true);
        if (onRecordingComplete) {
          onRecordingComplete(audioBlob);
        }
        
        // Stop all tracks to release the microphone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordedAudioUrl(null); // clear previous
      setHasRecorded(false);
      
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setPermissionDenied(true);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const toggleRecording = () => {
    if (!isRecording) {
      startRecording();
    } else {
      stopRecording();
    }
  };

  const discardRecording = () => {
    if (recordedAudioUrl) {
      URL.revokeObjectURL(recordedAudioUrl);
    }
    setRecordedAudioUrl(null);
    setHasRecorded(false);
    if (onRecordingComplete) {
      onRecordingComplete(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col">
      <div className="glass-card p-8 sm:p-12 flex-1 flex flex-col items-center justify-center text-center relative overflow-hidden">
        
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {isRecording ? "Recording..." : hasRecorded ? "Review Recording" : "Your Turn"}
        </h2>
        
        {permissionDenied ? (
          <p className="text-red-500 mb-8 max-w-sm">
            Microphone access was denied. Please allow microphone permissions in your browser to continue.
          </p>
        ) : (
          <p className="text-gray-500 mb-8 max-w-sm">
            {isRecording 
              ? "Speak clearly into your microphone..." 
              : hasRecorded 
                ? "Listen to your shadowing before submitting."
                : "Tap the microphone to start shadowing."
            }
          </p>
        )}

        {/* Audio Wave Visualizer OR Playback Player */}
        <div className="h-24 mb-8 flex items-center justify-center w-full">
          {isRecording ? (
            // Animated waves when recording
            <div className="flex items-end justify-center gap-1.5 h-full">
              {Array.from({ length: 15 }).map((_, i) => (
                <div 
                  key={i} 
                  className="w-1.5 bg-gold rounded-full animate-wave"
                  style={{ 
                    height: `${Math.max(20, Math.random() * 100)}%`,
                    animationDelay: `${i * 0.1}s`,
                    animationDuration: `${0.5 + Math.random() * 0.5}s`
                  }}
                ></div>
              ))}
            </div>
          ) : hasRecorded && recordedAudioUrl ? (
            // Native playback player for review
            <audio src={recordedAudioUrl} controls className="w-full max-w-xs outline-none" />
          ) : (
            // Flat line when idle
            <div className="flex items-end justify-center gap-1.5 h-full">
              {Array.from({ length: 15 }).map((_, i) => (
                <div key={i} className="w-1.5 bg-gray-200 rounded-full h-2"></div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Discard button (only shows after recording) */}
          {hasRecorded && !isRecording && (
            <button
              onClick={discardRecording}
              className="w-12 h-12 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
              title="Discard Recording"
            >
              <Trash2 size={24} />
            </button>
          )}

          {/* Big Mic / Stop Button */}
          <button
            onClick={toggleRecording}
            className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-all duration-300 z-10 ${
              isRecording 
                ? 'bg-gold text-white animate-pulse-gold' 
                : 'bg-white text-gray-800 shadow-xl border border-gray-100 hover:scale-105'
            }`}
          >
            {isRecording ? <Square size={36} fill="currentColor" /> : <Mic size={40} className="text-gold" />}
          </button>
          
          {/* Placeholder to balance the flex if Discard is present */}
          {hasRecorded && !isRecording && (
             <div className="w-12"></div>
          )}
        </div>
        
      </div>
    </div>
  );
};

export default ActionPanel;
