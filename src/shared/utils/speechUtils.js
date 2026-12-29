// src/utils/speechUtils.js
export const speakText = (text, lang = 'en-US', rate = 0.9) => {
  if (
    !text ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof window.SpeechSynthesisUtterance === 'undefined'
  ) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = Number(rate) > 0 ? Number(rate) : 0.9;

    const voices = typeof window.speechSynthesis.getVoices === 'function'
      ? window.speechSynthesis.getVoices()
      : [];
    if (Array.isArray(voices) && voices.length > 0) {
      const targetPrefix = lang.split('-')[0].toLowerCase();
      const matchedVoice = voices.find(
        (v) => v && typeof v.lang === 'string' && v.lang.toLowerCase().includes(targetPrefix)
      );
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
    }

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('Speech synthesis error:', err);
  }
};