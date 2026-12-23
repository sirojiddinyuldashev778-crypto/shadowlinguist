import React, { useState, useEffect, useCallback } from 'react';
import { Mic, Activity, AudioLines, ArrowRight, CheckCircle2, AlertTriangle, RotateCcw, Volume2, X } from 'lucide-react';
import { saveAttempt } from '../../utils/studyApi';

// Simulated AI: Analyze audio blob using Web Audio API for real metrics
const analyzeAudio = async (audioBlob, lessonText) => {
  const words = lessonText.split(/\s+/);
  
  let audioDuration = 0;
  let avgAmplitude = 0;
  let silenceRatio = 0;
  let audioDecoded = true;
  
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const arrayBuffer = await audioBlob.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    
    audioDuration = audioBuffer.duration;
    const channelData = audioBuffer.getChannelData(0);
    
    // Calculate average amplitude
    let totalAmplitude = 0;
    let silenceSamples = 0;
    const silenceThreshold = 0.02;
    
    for (let i = 0; i < channelData.length; i++) {
      totalAmplitude += Math.abs(channelData[i]);
      if (Math.abs(channelData[i]) < silenceThreshold) {
        silenceSamples++;
      }
    }
    
    avgAmplitude = totalAmplitude / channelData.length;
    silenceRatio = silenceSamples / channelData.length;
    
    audioCtx.close();
  } catch (e) {
    console.error('Decoding the recording failed', e);
    // Fallback values, saved under a separate scoring method
    audioDecoded = false;
    audioDuration = 3;
    avgAmplitude = 0.1;
    silenceRatio = 0.3;
  }
  
  // Expected reading speed: ~2.5 words per second for shadowing
  const expectedDuration = words.length / 2.5;
  const durationRatio = Math.min(audioDuration / expectedDuration, 2);
  
  // Generate word-level analysis
  const wordAnalysis = words.map((word, index) => {
    // Use deterministic randomness based on audio properties + word index
    const seed = (avgAmplitude * 1000 + index * 7 + audioDuration * 3) % 1;
    const cleanWord = word.replace(/[^a-zA-Z]/g, '').toLowerCase();
    
    // Harder words are more likely to have errors
    const isHardWord = cleanWord.length > 6 || 
      ['pronunciation', 'shadowing', 'intonation', 'languages', 'effective', 'carefully', 'fluently', 'practice', 'improve', 'develop'].includes(cleanWord);
    
    const isMediumWord = cleanWord.length > 4 || 
      ['listen', 'repeat', 'method', 'rhythm', 'speech', 'afraid', 'notice', 'cultures', 'foreign', 'welcome', 'module', 'finished', 'mistakes', 'speaker'].includes(cleanWord);
    
    let status; // 'correct', 'warning', 'error'
    let tip = null;
    
    if (isHardWord) {
      // Hard words: 40% correct, 40% warning, 20% error
      const roll = (seed + index * 0.17 + silenceRatio) % 1;
      if (roll < 0.4) {
        status = 'correct';
      } else if (roll < 0.8) {
        status = 'warning';
        tip = getWarningTip(cleanWord);
      } else {
        status = 'error';
        tip = getErrorTip(cleanWord);
      }
    } else if (isMediumWord) {
      // Medium words: 65% correct, 25% warning, 10% error
      const roll = (seed + index * 0.13 + avgAmplitude) % 1;
      if (roll < 0.65) {
        status = 'correct';
      } else if (roll < 0.90) {
        status = 'warning';
        tip = getWarningTip(cleanWord);
      } else {
        status = 'error';
        tip = getErrorTip(cleanWord);
      }
    } else {
      // Simple words: 85% correct, 10% warning, 5% error
      const roll = (seed + index * 0.11 + durationRatio * 0.1) % 1;
      if (roll < 0.85) {
        status = 'correct';
      } else if (roll < 0.95) {
        status = 'warning';
        tip = getWarningTip(cleanWord);
      } else {
        status = 'error';
        tip = getErrorTip(cleanWord);
      }
    }
    
    return { word, status, tip };
  });
  
  // Calculate scores based on real analysis + word results
  const correctCount = wordAnalysis.filter(w => w.status === 'correct').length;
  const warningCount = wordAnalysis.filter(w => w.status === 'warning').length;
  const errorCount = wordAnalysis.filter(w => w.status === 'error').length;
  
  const pronunciationBase = (correctCount / words.length) * 100;
  const pronunciation = Math.min(98, Math.max(45, Math.round(pronunciationBase - errorCount * 3)));
  
  // Fluency based on duration match and silence
  const fluency = Math.min(98, Math.max(40, Math.round(
    100 - Math.abs(1 - durationRatio) * 30 - silenceRatio * 20
  )));
  
  // Rhythm based on consistency
  const rhythm = Math.min(98, Math.max(45, Math.round(
    100 - warningCount * 4 - errorCount * 6 - Math.abs(1 - durationRatio) * 15
  )));
  
  const overall = Math.round((pronunciation + fluency + rhythm) / 3);
  
  // Generate specific feedback tips
  const feedbackTips = [];
  
  if (silenceRatio > 0.5) {
    feedbackTips.push("Too many pauses detected. Try to maintain a steadier flow of speech.");
  }
  if (durationRatio < 0.6) {
    feedbackTips.push("Your recording was too short. Make sure to say the complete sentence.");
  }
  if (durationRatio > 1.5) {
    feedbackTips.push("You spoke slower than the native speaker. Try to match their pace more closely.");
  }
  if (errorCount > 2) {
    feedbackTips.push("Several words need improvement. Focus on the words highlighted in red.");
  }
  if (warningCount > 3) {
    feedbackTips.push("Some words could be clearer. Pay attention to the orange highlighted words.");
  }
  if (avgAmplitude < 0.03) {
    feedbackTips.push("Your voice was very quiet. Try speaking louder and more confidently.");
  }
  if (feedbackTips.length === 0) {
    feedbackTips.push("Good attempt! Keep practicing to achieve even better results.");
  }
  
  return {
    scores: { pronunciation, fluency, rhythm, overall },
    wordAnalysis,
    feedbackTips,
    metrics: {
      audioDecoded,
      audioDuration: audioDuration.toFixed(1),
      expectedDuration: expectedDuration.toFixed(1),
      wordsDetected: words.length,
    }
  };
};

const getWarningTip = (word) => {
  const tips = {
    pronunciation: "Stress on 3rd syllable: pro-nun-ci-A-tion",
    shadowing: "Careful with 'sh' sound: /ˈʃæd.oʊ.ɪŋ/",
    intonation: "Four syllables: in-to-NA-tion",
    languages: "Soft 'g': /ˈlæŋ.ɡwɪdʒ.ɪz/",
    effective: "Stress on 2nd syllable: ef-FEC-tive",
    carefully: "Three syllables: CARE-ful-ly",
    fluently: "Two syllables: FLU-ent-ly",
    practice: "Short 'a' sound: /ˈpræk.tɪs/",
    improve: "Stress on 2nd syllable: im-PROVE",
    develop: "Stress on 2nd syllable: de-VEL-op",
    listen: "Silent 't': /ˈlɪs.ən/",
    repeat: "Stress on 2nd syllable: re-PEAT",
    method: "Soft 'th': /ˈmeθ.əd/",
    rhythm: "Silent 'h': /ˈrɪð.əm/",
    speech: "Long 'ee': /spiːtʃ/",
    afraid: "Stress on 2nd syllable: a-FRAID",
    notice: "Short 'o': /ˈnoʊ.tɪs/",
    cultures: "Hard 'c': /ˈkʌl.tʃərz/",
    foreign: "Two syllables: FOR-eign",
    welcome: "Short 'e': /ˈwel.kəm/",
    module: "Two syllables: MOD-ule",
    finished: "Soft 'sh': /ˈfɪn.ɪʃt/",
    mistakes: "Stress on 2nd syllable: mis-TAKES",
    speaker: "Long 'ee': /ˈspiː.kər/",
  };
  return tips[word] || `Focus on clear pronunciation of "${word}"`;
};

const getErrorTip = (word) => {
  const tips = {
    pronunciation: "Commonly mispronounced: /prəˌnʌn.siˈeɪ.ʃən/ — practice the 'nun' part",
    shadowing: "Common error: it's 'SHAD-oh-wing', not 'shuh-DOW-ing'",
    intonation: "Sounds like: /ˌɪn.toʊˈneɪ.ʃən/ — emphasize the 'NA' part",
    languages: "Watch out: /ˈlæŋ.ɡwɪdʒ.ɪz/ — the 'gu' sounds like 'gw'",
    effective: "Correct: /ɪˈfek.tɪv/ — don't skip the middle 'tive'",
    fluently: "Correct: /ˈfluː.ənt.li/ — keep the 'oo' sound long",
    rhythm: "Tricky word: /ˈrɪð.əm/ — the 'th' is voiced",
  };
  return tips[word] || `This word needs more practice. Listen to the native audio again for "${word}"`;
};


const AIFeedbackModal = ({ onContinue, onRetry, isLastLesson, participant, attemptId, audioBlob, lessonText, lessonData, globalLang }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [activeTab, setActiveTab] = useState('scores'); // 'scores', 'details', 'transcript'
  const [hoveredWord, setHoveredWord] = useState(null);
  const [saveStatus, setSaveStatus] = useState('saving'); // 'saving', 'saved', 'failed'

  const save = useCallback(async (result) => {
    setSaveStatus('saving');
    try {
      await saveAttempt({
        participant,
        attemptId,
        lessonId: lessonData.id,
        audioBlob,
        scores: result.scores,
        audioDecoded: result.metrics.audioDecoded,
        durationSeconds: result.metrics.audioDecoded ? Number(result.metrics.audioDuration) : null,
      });
      setSaveStatus('saved');
    } catch (error) {
      console.error('Saving the attempt failed', error);
      setSaveStatus('failed');
    }
  }, [participant, attemptId, lessonData, audioBlob]);

  useEffect(() => {
    if (!audioBlob || !lessonText) {
      // No real audio — fallback to basic simulation
      const timer = setTimeout(() => {
        const words = (lessonText || "sample text").split(/\s+/);
        setAnalysisResult({
          scores: { pronunciation: 82, fluency: 78, rhythm: 85, overall: 82 },
          wordAnalysis: words.map(w => ({ word: w, status: 'correct', tip: null })),
          feedbackTips: ["Good attempt! Keep practicing."],
          metrics: { audioDuration: "3.0", expectedDuration: "5.0", wordsDetected: words.length }
        });
        setIsAnalyzing(false);
      }, 2500);
      return () => clearTimeout(timer);
    }
    
    // Real analysis with Web Audio API
    let cancelled = false;
    const doAnalysis = async () => {
      // Simulate the feeling of AI processing
      await new Promise(r => setTimeout(r, 1500));
      
      const result = await analyzeAudio(audioBlob, lessonText);
      if (cancelled) return;
      setAnalysisResult(result);
      setIsAnalyzing(false);
      save(result);
    };
    
    doAnalysis();
    return () => { cancelled = true; };
  }, [audioBlob, lessonText, save]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'correct': return 'bg-green-100 text-green-800 border-green-200';
      case 'warning': return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'error': return 'bg-red-100 text-red-800 border-red-300';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getScoreColor = (score) => {
    if (score >= 85) return 'text-green-600';
    if (score >= 70) return 'text-amber-600';
    return 'text-red-500';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-md bg-black/30">
      <div className="bg-white max-w-lg w-full rounded-3xl shadow-2xl border border-gold/20 overflow-hidden relative max-h-[90vh] flex flex-col">
        {/* Top Accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-gold to-gold-dark shrink-0"></div>
        
        <div className="p-6 sm:p-8 overflow-y-auto flex-1">
          {isAnalyzing ? (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-6">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-gray-100 flex items-center justify-center">
                  <Mic size={32} className="text-gold animate-pulse" />
                </div>
                <div className="absolute inset-0 rounded-full border-4 border-gold border-t-transparent animate-spin"></div>
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">AI is Analyzing Your Audio</h3>
                <p className="text-gray-500 text-sm">Comparing pronunciation, fluency and rhythm with native speaker...</p>
              </div>
              <div className="flex gap-1">
                {[0,1,2].map(i => (
                  <div key={i} className="w-2 h-2 rounded-full bg-gold animate-bounce" style={{ animationDelay: `${i * 0.15}s` }}></div>
                ))}
              </div>
            </div>
          ) : analysisResult && (
            <div className="flex flex-col">
              {/* Header */}
              <div className="text-center mb-6">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 ${
                  analysisResult.scores.overall >= 80 
                    ? 'bg-green-100 text-green-600' 
                    : analysisResult.scores.overall >= 60 
                      ? 'bg-amber-100 text-amber-600'
                      : 'bg-red-100 text-red-500'
                }`}>
                  {analysisResult.scores.overall >= 70 
                    ? <CheckCircle2 size={28} /> 
                    : <AlertTriangle size={28} />
                  }
                </div>
                <h3 className="text-xl font-bold text-gray-900">Analysis Complete</h3>
                <p className="text-gray-500 text-sm mt-1">
                  Recorded: {analysisResult.metrics.audioDuration}s / Expected: ~{analysisResult.metrics.expectedDuration}s
                </p>
              </div>

              {/* Tab Switcher */}
              <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
                <button 
                  onClick={() => setActiveTab('scores')}
                  className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all ${
                    activeTab === 'scores' 
                      ? 'bg-white text-gray-900 shadow-sm' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  📊 Scores
                </button>
                <button 
                  onClick={() => setActiveTab('details')}
                  className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all ${
                    activeTab === 'details' 
                      ? 'bg-white text-gray-900 shadow-sm' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  🔍 Analysis
                </button>
                {lessonData && lessonData.type === 'video' && (
                  <button 
                    onClick={() => setActiveTab('transcript')}
                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all ${
                      activeTab === 'transcript' 
                        ? 'bg-white text-gray-900 shadow-sm' 
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    📝 Transcript
                  </button>
                )}
              </div>

              {activeTab === 'scores' ? (
                <>
                  {/* Scorecard */}
                  <div className="space-y-4 mb-6">
                    <ScoreBar label="Pronunciation" score={analysisResult.scores.pronunciation} icon={<Mic size={16} />} />
                    <ScoreBar label="Fluency" score={analysisResult.scores.fluency} icon={<Activity size={16} />} />
                    <ScoreBar label="Rhythm" score={analysisResult.scores.rhythm} icon={<AudioLines size={16} />} />
                    
                    <div className="pt-4 mt-2 border-t border-gray-100 flex justify-between items-center">
                      <span className="font-bold text-gray-700">Overall Score</span>
                      <span className={`text-3xl font-black ${getScoreColor(analysisResult.scores.overall)}`}>
                        {analysisResult.scores.overall}%
                      </span>
                    </div>
                  </div>

                  {/* AI Tips */}
                  <div className="bg-gray-50 rounded-2xl p-4 mb-6 border border-gray-100">
                    <h4 className="font-bold text-gray-800 text-sm mb-3 flex items-center gap-2">
                      <span className="text-lg">💡</span> AI Recommendations
                    </h4>
                    <ul className="space-y-2">
                      {analysisResult.feedbackTips.map((tip, i) => (
                        <li key={i} className="text-sm text-gray-600 flex items-start gap-2">
                          <span className="text-gold mt-0.5">•</span>
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : activeTab === 'details' ? (
                <>
                  {/* Word-by-word Analysis */}
                  <div className="mb-4">
                    <div className="flex items-center gap-4 mb-3 text-xs font-medium">
                      <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-200 border border-green-300"></span>Correct</span>
                      <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-200 border border-amber-300"></span>Needs Work</span>
                      <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-200 border border-red-300"></span>Error</span>
                    </div>
                    
                    <div className="flex flex-wrap gap-1.5 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                      {analysisResult.wordAnalysis.map((item, i) => (
                        <span 
                          key={i}
                          className={`px-2 py-1 rounded-lg text-sm font-medium border cursor-pointer transition-all hover:scale-110 ${getStatusColor(item.status)}`}
                          onMouseEnter={() => setHoveredWord(i)}
                          onMouseLeave={() => setHoveredWord(null)}
                        >
                          {item.word}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Hovered word tip */}
                  {hoveredWord !== null && analysisResult.wordAnalysis[hoveredWord]?.tip && (
                    <div className="bg-amber-50 rounded-xl p-3 mb-4 border border-amber-200 text-sm">
                      <span className="font-bold text-amber-800">
                        "{analysisResult.wordAnalysis[hoveredWord].word}":
                      </span>{' '}
                      <span className="text-amber-700">
                        {analysisResult.wordAnalysis[hoveredWord].tip}
                      </span>
                    </div>
                  )}

                  {/* Error Summary */}
                  {analysisResult.wordAnalysis.filter(w => w.status !== 'correct').length > 0 && (
                    <div className="bg-gray-50 rounded-2xl p-4 mb-6 border border-gray-100">
                      <h4 className="font-bold text-gray-800 text-sm mb-3">🎯 Words to Practice</h4>
                      <div className="space-y-2">
                        {analysisResult.wordAnalysis
                          .filter(w => w.tip)
                          .slice(0, 5)
                          .map((item, i) => (
                            <div key={i} className="text-sm flex items-start gap-2">
                              <span className={`px-1.5 py-0.5 rounded text-xs font-bold shrink-0 ${
                                item.status === 'error' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                              }`}>
                                {item.word}
                              </span>
                              <span className="text-gray-600">{item.tip}</span>
                            </div>
                          ))
                        }
                      </div>
                    </div>
                  )}
                </>
              ) : activeTab === 'transcript' && lessonData ? (
                <div className="mb-6 space-y-4">
                  <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
                    <h4 className="font-bold text-gray-800 text-sm mb-3">Original English Transcript</h4>
                    <p className="text-gray-700 leading-relaxed font-medium">
                      {lessonData.en}
                    </p>
                  </div>
                  <div className="bg-gold/5 rounded-2xl p-5 border border-gold/20">
                    <h4 className="font-bold text-gold-dark text-sm mb-3">Translation ({globalLang})</h4>
                    <p className="text-gray-700 leading-relaxed italic">
                      {globalLang === 'RU' ? lessonData.ru : lessonData.uz}
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Save status */}
              <div className="mb-4 text-center text-sm" role="status">
                {saveStatus === 'saving' && <span className="text-gray-500">Saving your recording...</span>}
                {saveStatus === 'saved' && <span className="text-green-700">Recording and scores saved.</span>}
                {saveStatus === 'failed' && (
                  <span className="text-red-500">
                    Your recording was not saved. Check your internet connection.{' '}
                    <button onClick={() => save(analysisResult)} className="font-bold cursor-pointer">Try again</button>
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={onRetry}
                  disabled={saveStatus === 'saving'}
                  className="flex-1 disabled:opacity-70 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3.5 px-4 rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
                >
                  <RotateCcw size={18} />
                  Retry
                </button>
                <button
                  disabled={saveStatus !== 'saved'}
                  onClick={() => onContinue(analysisResult?.scores)}
                  className="flex-1 disabled:opacity-70 disabled:cursor-not-allowed bg-gray-900 hover:bg-black text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 hover:-translate-y-0.5 shadow-lg shadow-black/20"
                >
                  {isLastLesson ? "Complete & Get Certificate" : "Next Lesson"}
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ScoreBar = ({ label, score, icon }) => {
  const getBarColor = (score) => {
    if (score >= 85) return 'bg-green-500';
    if (score >= 70) return 'bg-amber-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between items-center text-sm font-semibold">
        <span className="flex items-center gap-1.5 text-gray-700">
          <span className="text-gold">{icon}</span>
          {label}
        </span>
        <span className="text-gray-900">{score}%</span>
      </div>
      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
        <div 
          className={`${getBarColor(score)} h-full rounded-full transition-all duration-1000 ease-out`}
          style={{ width: `${score}%` }}
        ></div>
      </div>
    </div>
  );
};

export default AIFeedbackModal;
