const { GoogleGenerativeAI } = require('@google/generative-ai');

let geminiClient = null;

const getModel = () => {
  const key = process.env.GOOGLE_AI_KEY;
  if (!key || key === 'your_google_ai_studio_key_here') return null;
  if (!geminiClient) geminiClient = new GoogleGenerativeAI(key);
  return geminiClient.getGenerativeModel({ model: 'gemini-2.0-flash' });
};

// ─────────────────────────────────────────────────────────────
// NOISE FILTER — clean up Twilio STT transcription artifacts
// ─────────────────────────────────────────────────────────────
const cleanTranscript = (text) => {
  if (!text) return '';
  return text
    .replace(/\b(um|uh|hmm|ah|er|like|you know|i mean)\b/gi, '') // filler words
    .replace(/[^\w\s\u0900-\u097F\u0C80-\u0CFF\u0C00-\u0C7F\u0900-\u097F.,?!'-]/g, '') // keep Hindi/Kannada/Marathi unicode
    .replace(/\s{2,}/g, ' ')  // collapse multiple spaces
    .trim();
};

// ─────────────────────────────────────────────────────────────
// FULL CONVERSATION ANALYSIS — single Gemini call for speed
// ─────────────────────────────────────────────────────────────
const analyzeCustomerSpeech = async (rawText, bookingDetails) => {
  const text = cleanTranscript(rawText);
  console.log(`🎙️  Raw: "${rawText}"`);
  console.log(`🔇 Cleaned: "${text}"`);

  const model = getModel();

  // Always run rule-based first for instant response
  const quickLang   = detectLanguageFallback(text);
  const quickIntent = detectIntentFallback(text);

  if (!model) {
    // No Gemini — use rule-based only
    const modifications = extractModificationsFallback(text);
    return {
      language: quickLang,
      intent: quickIntent,
      modifications,
      requirements: text,
      confidence: 'rule-based',
    };
  }

  try {
    // Single Gemini call — analyze everything at once for speed
    const prompt = `You are an AI assistant for an event management company handling a booking confirmation call.

Customer's spoken text: "${text}"

Booking details:
- Service: ${bookingDetails.serviceLabel}
- Date: ${bookingDetails.eventDate}
- Time: ${bookingDetails.eventTime}
- Customer: ${bookingDetails.customerName}

Analyze the customer's speech and return a JSON object with these exact fields:
{
  "language": "english|hindi|kannada|marathi|hinglish",
  "intent": "confirm|reject|modify|unclear",
  "modifications": {
    "date": "new date if customer wants to change, else null",
    "time": "new time if customer wants to change, else null",
    "location": "new location/venue if mentioned, else null",
    "requirements": "any special requirements or additions mentioned, else null"
  },
  "summary": "one line summary of what customer said in English",
  "respondInLanguage": "english|hindi|kannada|marathi|hinglish"
}

Rules:
- If customer says change/modify/reschedule/different date/time → intent = "modify"
- If customer confirms (yes/haan/ho/howdu/bilkul/ok) → intent = "confirm"  
- If customer rejects (no/nahi/illa/nako/cancel) → intent = "reject"
- Extract ANY date/time/location changes mentioned
- Detect language from the words used
- Return ONLY valid JSON, no markdown, no explanation`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim()
      .replace(/```json/g, '').replace(/```/g, '').trim();

    const parsed = JSON.parse(responseText);
    console.log(`🤖 Gemini analysis:`, JSON.stringify(parsed, null, 2));

    return {
      language: parsed.language || quickLang,
      intent: parsed.intent || quickIntent,
      modifications: parsed.modifications || {},
      requirements: parsed.modifications?.requirements || text,
      summary: parsed.summary || text,
      confidence: 'gemini',
    };
  } catch (error) {
    console.error('Gemini analysis error:', error.message);
    // Fallback to rule-based instantly
    return {
      language: quickLang,
      intent: quickIntent,
      modifications: extractModificationsFallback(text),
      requirements: text,
      confidence: 'rule-based-fallback',
    };
  }
};

// ─────────────────────────────────────────────────────────────
// RULE-BASED FALLBACKS (instant, no API needed)
// ─────────────────────────────────────────────────────────────
const detectLanguageFallback = (text) => {
  const lower = text.toLowerCase();
  const hindiWords   = ['haan', 'nahi', 'theek', 'bilkul', 'karo', 'kar', 'hai', 'mujhe', 'chahiye', 'acha', 'thik', 'ji', 'badlo', 'taarikh'];
  const kannadaWords = ['howdu', 'illa', 'beku', 'beda', 'maadi', 'sari', 'agalla', 'namaskara', 'dina', 'badlisi'];
  const marathiWords = ['ho', 'nako', 'kara', 'aahe', 'mala', 'pahije', 'namaskar', 'badla', 'vel'];

  const h = hindiWords.filter(w => lower.includes(w)).length;
  const k = kannadaWords.filter(w => lower.includes(w)).length;
  const m = marathiWords.filter(w => lower.includes(w)).length;

  const max = Math.max(h, k, m);
  if (max === 0) return 'english';
  if (h === max) return 'hindi';
  if (k === max) return 'kannada';
  return 'marathi';
};

const detectIntentFallback = (text) => {
  const lower = text.toLowerCase();
  const modifyWords  = ['change', 'modify', 'reschedule', 'different', 'update', 'shift', 'move',
                        'badlo', 'badlao', 'change karo', 'date change', 'time change', 'location',
                        'venue', 'jagah', 'dina badlisi', 'samay', 'waqt'];
  const confirmWords = ['yes', 'haan', 'ho', 'howdu', 'bilkul', 'sure', 'ok', 'okay', 'confirm',
                        'theek', 'sari', 'acha', 'ha', 'ji', 'zaroor'];
  const rejectWords  = ['no', 'nahi', 'illa', 'nako', 'cancel', 'reject', 'nope', 'agalla', 'nai', 'beda'];

  if (modifyWords.some(w => lower.includes(w))) return 'modify';
  if (confirmWords.some(w => lower.includes(w))) return 'confirm';
  if (rejectWords.some(w => lower.includes(w))) return 'reject';
  return 'unclear';
};

const extractModificationsFallback = (text) => {
  const lower = text.toLowerCase();
  const mods = { date: null, time: null, location: null, requirements: null };

  // Date patterns
  const datePatterns = [
    /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/,
    /(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)/i,
    /(next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))/i,
    /(tomorrow|day after tomorrow|परसों|ನಾಳೆ|उद्या)/i,
  ];
  for (const p of datePatterns) {
    const m = text.match(p);
    if (m) { mods.date = m[1]; break; }
  }

  // Time patterns
  const timePatterns = [
    /(\d{1,2}:\d{2}\s*(?:am|pm)?)/i,
    /(\d{1,2}\s*(?:am|pm))/i,
    /(morning|afternoon|evening|night|सुबह|शाम|ಬೆಳಿಗ್ಗೆ|ಸಂಜೆ)/i,
  ];
  for (const p of timePatterns) {
    const m = text.match(p);
    if (m) { mods.time = m[1]; break; }
  }

  // Location patterns
  if (lower.includes('location') || lower.includes('venue') || lower.includes('place') ||
      lower.includes('jagah') || lower.includes('address') || lower.includes('hall')) {
    const locMatch = text.match(/(?:location|venue|place|jagah|at)\s+(.{3,40})/i);
    if (locMatch) mods.location = locMatch[1].trim();
  }

  return mods;
};

// ─────────────────────────────────────────────────────────────
// BOT RESPONSES — multilingual
// ─────────────────────────────────────────────────────────────
const getBotResponse = (intent, language, bookingDetails, modifications = {}) => {
  const name    = bookingDetails.customerName;
  const service = bookingDetails.serviceLabel;

  const hasChanges = modifications &&
    (modifications.date || modifications.time || modifications.location || modifications.requirements);

  const responses = {
    confirm: {
      english: `Wonderful ${name}! Your ${service} booking is confirmed. We will contact you before the event. Thank you!`,
      hindi:   `Bahut accha ${name}! Aapki ${service} booking confirm ho gayi. Hum event se pehle contact karenge. Dhanyawad!`,
      kannada: `Thumba chennagide ${name}! Nimma ${service} booking confirm aagide. Naavu munche sampark maadutteevu. Dhanyavaadagalu!`,
      marathi: `Khup chhan ${name}! Tumchi ${service} booking confirm zali. Aamhi aadhi contact karoo. Dhanyawad!`,
      hinglish:`Great ${name}! Aapki ${service} booking confirm ho gayi. We will contact you soon!`,
    },
    reject: {
      english: `We understand ${name}. Your booking has been cancelled. Feel free to rebook anytime. Thank you!`,
      hindi:   `Samajh gaye ${name}. Aapki booking cancel ho gayi. Kabhi bhi dobara booking kar sakte hain. Dhanyawad!`,
      kannada: `Artha aagide ${name}. Nimma booking cancel aagide. Yaavaagaadaru matte booking maadabahudu. Dhanyavaadagalu!`,
      marathi: `Samajle ${name}. Tumchi booking cancel zali. Kevahaahi punha booking kara. Dhanyawad!`,
      hinglish:`Samajh gaye ${name}. Booking cancel ho gayi. Anytime rebook kar sakte ho. Thank you!`,
    },
    modify: {
      english: `Sure ${name}! I have noted your change request${hasChanges ? ` — ${[modifications.date && 'date: '+modifications.date, modifications.time && 'time: '+modifications.time, modifications.location && 'location: '+modifications.location].filter(Boolean).join(', ')}` : ''}. Our team will update your booking and confirm shortly.`,
      hindi:   `Bilkul ${name}! Aapka change request note kar liya gaya hai. Hamari team booking update karke confirm karegi.`,
      kannada: `Sari ${name}! Nimma change request note maadalaagide. Naamma team booking update maadi confirm maaduttaare.`,
      marathi: `Thik aahe ${name}! Tumcha change request note kela aahe. Aamchi team booking update karun confirm karel.`,
      hinglish:`Sure ${name}! Change request note ho gaya. Team booking update karke confirm karegi.`,
    },
    unclear: {
      english: `Sorry ${name}, I didn't catch that clearly. Could you please say Yes to confirm, No to cancel, or describe what you'd like to change?`,
      hindi:   `Maafi ${name}, samajh nahi aaya. Confirm ke liye "Haan", cancel ke liye "Nahi", ya kya badalna hai woh batayein.`,
      kannada: `Kshamisi ${name}, artha aagalilla. Confirm maadalu "Howdu", cancel maadalu "Illa", athava yenu badlisabeku anutti.`,
      marathi: `Maaf kara ${name}, samajle nahi. Confirm karayla "Ho", cancel karayla "Nahi", kiva kay badlayache te sanga.`,
      hinglish:`Sorry ${name}, samajh nahi aaya. "Haan" for confirm, "Nahi" for cancel, ya change batao.`,
    },
    greeting: {
      english: `Hello ${name}! This is the Event Management Team calling to confirm your ${service} booking. Please say Yes to confirm, No to cancel, or tell us if you need any changes.`,
      hindi:   `Namaste ${name}! Hum Event Management Team se bol rahe hain. Aapki ${service} booking confirm karne ke liye call kiya. Confirm ke liye "Haan", cancel ke liye "Nahi" boliye, ya koi change batayein.`,
      kannada: `Namaskara ${name}! Naavu Event Management Team inda maatanaadutiideevi. Nimma ${service} booking confirm maadalu call maadideevi. Confirm maadalu "Howdu", cancel maadalu "Illa" anutti, athava yenu badlisabeku anutti.`,
      marathi: `Namaskar ${name}! Aamhi Event Management Team madhun bolat aahot. Tumchi ${service} booking confirm karayla call kela. Confirm karayla "Ho", cancel karayla "Nahi" mhana, kiva kaahi badlayache asel tar sanga.`,
      hinglish:`Hello ${name}! Event Management Team se call kar rahe hain. ${service} booking confirm karne ke liye. "Haan" boliye confirm ke liye, "Nahi" cancel ke liye, ya koi change batao.`,
    },
  };

  const langKey = responses[intent]?.[language] ? language : 'english';
  return responses[intent]?.[langKey] || responses[intent]?.['english'] || '';
};

// ─────────────────────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────────────────────
module.exports = {
  analyzeCustomerSpeech,
  cleanTranscript,
  detectLanguageFallback,
  detectIntentFallback,
  getBotResponse,
  // Legacy exports for voice route compatibility
  detectLanguage: async (text) => {
    const cleaned = cleanTranscript(text);
    const model = getModel();
    if (!model) return detectLanguageFallback(cleaned);
    try {
      const r = await model.generateContent(`Detect language of: "${cleaned}". Return only: english/hindi/kannada/marathi/hinglish`);
      const lang = r.response.text().trim().toLowerCase();
      const valid = ['english','hindi','kannada','marathi','hinglish'];
      return valid.find(l => lang.includes(l)) || detectLanguageFallback(cleaned);
    } catch { return detectLanguageFallback(cleaned); }
  },
  detectIntent: async (text, language) => {
    const cleaned = cleanTranscript(text);
    const model = getModel();
    if (!model) return detectIntentFallback(cleaned);
    try {
      const r = await model.generateContent(`Intent of "${cleaned}" in ${language}? Return only: confirm/reject/modify/unclear`);
      const intent = r.response.text().trim().toLowerCase();
      const valid = ['confirm','reject','modify','unclear'];
      return valid.find(i => intent.includes(i)) || detectIntentFallback(cleaned);
    } catch { return detectIntentFallback(cleaned); }
  },
  extractRequirements: async (text, language) => {
    const cleaned = cleanTranscript(text);
    const model = getModel();
    if (!model) return cleaned;
    try {
      const r = await model.generateContent(`Extract requirements from "${cleaned}" in ${language}. Translate to English. Be concise.`);
      return r.response.text().trim();
    } catch { return cleaned; }
  },
  generateBotResponse: async (intent, language, bookingDetails) => {
    return getBotResponse(intent, language, bookingDetails);
  },
  generateGreeting: (booking) => {
    return getBotResponse('greeting', 'english', {
      customerName: booking.customerName,
      serviceLabel: booking.serviceLabel,
    });
  },
};
