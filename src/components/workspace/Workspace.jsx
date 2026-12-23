import React, { useState } from 'react';
import WorkspaceNavbar from './WorkspaceNavbar';
import SourcePanel from './SourcePanel';
import ActionPanel from './ActionPanel';
import BottomBar from './BottomBar';
import AIFeedbackModal from './AIFeedbackModal';
import CompletionCertificate from './CompletionCertificate';
import { lessonsMale, lessonsFemale } from '../../data/lessons';
import { lessonsVideo } from '../../data/lessonsVideo';

const Workspace = ({ participant, onLogout, gender, studentName, languageLevel, globalLang, setGlobalLang }) => {
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [isSubmitReady, setIsSubmitReady] = useState(false);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [showAIFeedback, setShowAIFeedback] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [showCertificate, setShowCertificate] = useState(false);
  
  // Track scores across all lessons for the final certificate
  const [allScores, setAllScores] = useState([]);

  const lessons = languageLevel === 'Upper Intermediate' 
    ? lessonsVideo 
    : (gender === 'female' ? lessonsFemale : lessonsMale);
  const currentLesson = lessons[currentLessonIndex];

  const handleRecordingComplete = (blob) => {
    if (blob) {
      setRecordedAudioBlob(blob);
      setAttemptId(crypto.randomUUID());
      setIsSubmitReady(true);
    } else {
      setRecordedAudioBlob(null);
      setIsSubmitReady(false);
    }
  };

  const handleSubmitClick = () => {
    setShowAIFeedback(true);
  };

  const handleRetry = () => {
    setShowAIFeedback(false);
    setIsSubmitReady(false);
    setRecordedAudioBlob(null);
    setRetryKey(prev => prev + 1);
  };

  const handleNextLesson = (lessonScores) => {
    // Save this lesson's scores
    const updatedScores = [...allScores, lessonScores];
    setAllScores(updatedScores);
    
    setShowAIFeedback(false);
    
    if (currentLessonIndex < lessons.length - 1) {
      setCurrentLessonIndex(currentLessonIndex + 1);
      setIsSubmitReady(false);
      setRecordedAudioBlob(null);
      setRetryKey(prev => prev + 1);
    } else {
      // All lessons complete — calculate average scores and show certificate
      const avgScores = {
        pronunciation: Math.round(updatedScores.reduce((s, sc) => s + sc.pronunciation, 0) / updatedScores.length),
        fluency: Math.round(updatedScores.reduce((s, sc) => s + sc.fluency, 0) / updatedScores.length),
        rhythm: Math.round(updatedScores.reduce((s, sc) => s + sc.rhythm, 0) / updatedScores.length),
        overall: Math.round(updatedScores.reduce((s, sc) => s + sc.overall, 0) / updatedScores.length),
      };
      setAllScores(avgScores);
      setShowCertificate(true);
    }
  };

  // Show Certificate Screen
  if (showCertificate) {
    return (
      <CompletionCertificate 
        studentName={studentName}
        scores={allScores}
        onClose={onLogout}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative selection:bg-gold/20 selection:text-gold-dark bg-white">
      {/* Background Elements */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[10%] -left-[10%] w-[40%] h-[40%] rounded-full bg-gold/5 blur-[100px]"></div>
        <div className="absolute bottom-[10%] -right-[10%] w-[40%] h-[40%] rounded-full bg-gold/5 blur-[100px]"></div>
      </div>

      <WorkspaceNavbar 
        onLogout={onLogout} 
        currentLessonNumber={currentLessonIndex + 1}
        totalLessons={lessons.length}
        globalLang={globalLang}
        setGlobalLang={setGlobalLang}
      />
      
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 sm:px-8 py-4 z-10 relative flex flex-col">
        <div className="flex-1 flex flex-col lg:flex-row gap-6 sm:gap-8">
          <div className="w-full lg:w-1/2 flex flex-col h-full">
            <SourcePanel lesson={currentLesson} globalLang={globalLang} />
          </div>
          <div className="w-full lg:w-1/2 flex flex-col h-full">
            <ActionPanel 
              key={`${currentLessonIndex}-${retryKey}`} 
              onRecordingComplete={handleRecordingComplete} 
            />
          </div>
        </div>
      </main>

      <BottomBar 
        isSubmitReady={isSubmitReady} 
        onSubmitClick={handleSubmitClick} 
      />

      {/* Academic Footer */}
      <footer className="w-full text-center py-4 px-6 z-10 relative border-t border-gray-100/80">
        <p className="text-xs text-gray-400 font-medium">
          © {new Date().getFullYear()} ShadowLinguist. Developed by{' '}
          <span className="text-gold font-semibold">M. Zafarova</span>{' '}
          as part of a PhD Research Project.
        </p>
      </footer>

      {showAIFeedback && (
        <AIFeedbackModal 
          onContinue={handleNextLesson} 
          onRetry={handleRetry}
          isLastLesson={currentLessonIndex === lessons.length - 1}
          participant={participant}
          attemptId={attemptId}
          audioBlob={recordedAudioBlob}
          lessonText={currentLesson.en}
          lessonData={currentLesson}
          globalLang={globalLang}
        />
      )}
    </div>
  );
};

export default Workspace;
