// The built-in emergency call conversation: it answers what the elder said, reassures without
// repeating, and asks the next helpful question, in four languages, with no AI key. No browser APIs here.

import { roleOf, type Persona } from "./emergency-call";
import type { Lang } from "./i18n";
import { fill } from "./sos";

type Four = Record<Lang, string>;
type Intent = {
  id: string;
  /** Latin words match whole words when short and word starts when long; Indian-script words match anywhere. */
  words: string[];
  say: Four;
  /** Follow-up questions this answer already covers. */
  covers?: number[];
  /** The elder is closing the conversation: no further question. */
  closing?: boolean;
};

const four = (en: string, ta: string, hi: string, kn: string): Four => ({ en, ta, hi, kn });

// Order matters: specific symptoms win over general words and closing words.
export const CALL_INTENTS: Intent[] = [
  {
    id: "chest",
    covers: [1, 3],
    words: ["chest", "heart", "nenju", "seene", "seena", "chhati", "ede", "நெஞ்சு", "மார்பு", "सीने", "सीना", "छाती", "दिल", "ಎದೆ", "ಹೃದಯ"],
    say: four(
      "Please don't worry, sit down gently right now, loosen your clothes, and don't walk.",
      "கொஞ்சம் கூட பயப்படாதீங்க, உடனே மெதுவா உட்காருங்க, உடைய தளர்த்துங்க, நடக்க வேண்டாம்.",
      "बिल्कुल मत घबराइए, अभी आराम से बैठ जाइए, कपड़े ढीले कीजिए और चलिए मत।",
      "ಸ್ವಲ್ಪವೂ ಭಯಪಡಬೇಡಿ, ಈಗಲೇ ನಿಧಾನವಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ, ಬಟ್ಟೆ ಸಡಿಲ ಮಾಡಿ, ನಡೆಯಬೇಡಿ.",
    ),
  },
  {
    id: "breath",
    covers: [1],
    words: ["breath", "breathe", "breathing", "moochu", "saans", "usiru", "மூச்சு", "साँस", "सांस", "ಉಸಿರ"],
    say: four(
      "Sit upright with me and take slow, gentle breaths—in through your nose, out through your mouth.",
      "நேரா உட்கார்ந்து என்கூட சேர்ந்து மெதுவா மூச்சு விடுங்க—மூக்கால உள்ள இழுத்து வாயால விடுங்க.",
      "सीधे बैठकर मेरे साथ धीरे-धीरे साँस लीजिए—नाक से अंदर और मुँह से बाहर।",
      "ನೇರವಾಗಿ ಕುಳಿತು ನನ್ನ ಜೊತೆ ನಿಧಾನವಾಗಿ ಉಸಿರಾಡಿ—ಮೂಗಿನಿಂದ ಒಳಗೆ, ಬಾಯಿಯಿಂದ ಹೊರಗೆ.",
    ),
  },
  {
    id: "stroke",
    covers: [1],
    words: ["stroke", "numb", "slurred", "paralysis", "pakkavatham", "lakwa", "பக்கவாத", "மரத்து", "लकवा", "सुन्न", "ಪಾರ್ಶ್ವ", "ಮರಗಟ್ಟ"],
    say: four(
      "Stay completely still and comfortable. Please don't eat or drink anything—we are getting a doctor to you fast.",
      "அசையாம பத்திரமா இருங்க. இப்போ எதுவும் சாப்பிடவோ குடிக்கவோ வேண்டாம்—உடனே டாக்டர் உதவி ஏற்பாடு பண்றோம்.",
      "बिल्कुल शांत और स्थिर रहिए। अभी कुछ खाइए-पीजिए मत—जल्दी डॉक्टर की मदद पहुँच रही है।",
      "ಅಲುಗಾಡದೆ ಆರಾಮಾಗಿ ಇರಿ. ಈಗ ಏನೂ ತಿನ್ನಬೇಡಿ ಕುಡಿಯಬೇಡಿ—ತಕ್ಷಣ ವೈದ್ಯರ ಸಹಾಯ ಬರುತ್ತಿದೆ.",
    ),
  },
  {
    id: "fall",
    covers: [1],
    words: ["fell", "fall", "fallen", "slipped", "vizhundh", "vilundh", "gir gaya", "gir gayi", "bidde", "biddu", "விழுந்", "गिर", "ಬಿದ್ದ"],
    say: four(
      "Please don't try to get up quickly. Stay right where you are and tell me gently where it hurts.",
      "அவசரமா எழுந்திரிக்க முயற்சி பண்ணாதீங்க. அங்கேயே பத்திரமா இருங்க, எங்க வலிக்குதுன்னு மெதுவா சொல்லுங்க.",
      "जल्दी उठने की कोशिश बिल्कुल मत कीजिए। वहीं आराम से रहिए और बताइए कहाँ दर्द हो रहा है।",
      "ಬೇಗ ಏಳಲು ಪ್ರಯತ್ನಿಸಬೇಡಿ. ಅಲ್ಲೇ ಸುರಕ್ಷಿತವಾಗಿ ಇರಿ, ಎಲ್ಲಿ ನೋವಾಗುತ್ತಿದೆ ನಿಧಾನವಾಗಿ ಹೇಳಿ.",
    ),
  },
  {
    id: "sugar",
    covers: [1],
    words: ["sugar", "diabetes", "diabetic", "sakkarai", "shugar", "madhumeha", "சர்க்கரை", "சுகர்", "शुगर", "मधुमेह", "ಸಕ್ಕರೆ", "ಶುಗರ್"],
    say: four(
      "If you feel shaky or sweaty, please take a spoon of sugar or a little sweet drink right now.",
      "நடுக்கம், வியர்வை இருந்தா இப்பவே ஒரு ஸ்பூன் சர்க்கரை இல்ல கொஞ்சம் இனிப்பு ஜூஸ் குடிங்க.",
      "अगर कंपकंपी या पसीना लग रहा है, तो अभी एक चम्मच चीनी या थोड़ा मीठा शरबत ले लीजिए।",
      "ನಡುಕ ಅಥವಾ ಬೆವರು ಇದ್ದರೆ ಈಗಲೇ ಒಂದು ಚಮಚ ಸಕ್ಕರೆ ಅಥವಾ ಸಿಹಿ ಪಾನೀಯ ತೆಗೆದುಕೊಳ್ಳಿ.",
    ),
  },
  {
    id: "bp",
    covers: [1],
    words: ["pressure", "bp", "பிரஷர்", "அழுத்த", "बीपी", "प्रेशर", "ಬಿಪಿ", "ಒತ್ತಡ"],
    say: four(
      "Sit back quietly and breathe slowly. Please don't take any extra tablet on your own.",
      "அமைதியா சாய்ந்து உட்கார்ந்து மெதுவா மூச்சு விடுங்க. நீங்களா கூடுதல் மாத்திரை போட வேண்டாம்.",
      "आराम से टिककर बैठिए और धीरे साँस लीजिए। अपने आप कोई ज़्यादा गोली मत लीजिए।",
      "ಶಾಂತವಾಗಿ ಒರಗಿ ಕುಳಿತು ನಿಧಾನವಾಗಿ ಉಸಿರಾಡಿ. ನೀವಾಗಿ ಹೆಚ್ಚು ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ.",
    ),
  },
  {
    id: "bleed",
    covers: [1],
    words: ["bleed", "bleeding", "blood", "ratham", "raththam", "khoon", "rakta", "ரத்த", "खून", "ರಕ್ತ"],
    say: four(
      "Press a clean cloth firmly on the wound and keep that part raised gently.",
      "சுத்தமான துணிய காயத்து மேல அழுத்திப் பிடிங்க, அந்தப் பகுதிய கொஞ்சம் உயர்த்தி வெச்சுக்கோங்க.",
      "घाव पर साफ़ कपड़ा मजबूती से दबाकर रखिए और उस हिस्से को थोड़ा ऊपर रखिए।",
      "ಗಾಯದ ಮೇಲೆ ಸ್ವಚ್ಛ ಬಟ್ಟೆಯನ್ನು ಗಟ್ಟಿಯಾಗಿ ಒತ್ತಿ ಹಿಡಿಯಿರಿ, ಆ ಭಾಗವನ್ನು ಸ್ವಲ್ಪ ಎತ್ತರದಲ್ಲಿ ಇಡಿ.",
    ),
  },
  {
    id: "faint",
    covers: [1, 3],
    words: ["faint", "fainted", "unconscious", "blackout", "behosh", "மயங்கி", "बेहोश", "ಪ್ರಜ್ಞೆ"],
    say: four(
      "Lie down flat right away and raise your legs a little. Please don't stand up on your own.",
      "உடனே நேரா படுத்துக்கோங்க, கால கொஞ்சம் உயர்த்தி வெச்சுக்கோங்க. தனியா எழுந்திரிக்காதீங்க.",
      "तुरंत सीधे लेट जाइए और पैर थोड़े ऊपर रखिए। अकेले खड़े बिल्कुल मत होइए।",
      "ತಕ್ಷಣ ನೇರವಾಗಿ ಮಲಗಿ, ಕಾಲು ಸ್ವಲ್ಪ ಎತ್ತರಕ್ಕೆ ಇಡಿ. ಒಬ್ಬರೇ ಎದ್ದು ನಿಲ್ಲಬೇಡಿ.",
    ),
  },
  {
    id: "dizzy",
    covers: [1, 3],
    words: ["dizzy", "giddy", "dizziness", "mayakkam", "chakkar", "tale suttu", "மயக்க", "தலை சுத்த", "चक्कर", "ತಲೆ ಸುತ್ತ", "ತಲೆಸುತ್ತ"],
    say: four(
      "Sit or lie down right away and hold on to something steady. Take a tiny sip of water if you can.",
      "உடனே உட்காருங்க இல்ல படுத்துக்கோங்க, எதையாவது கெட்டியா பிடிச்சுக்கோங்க. முடிஞ்சா கொஞ்சம் தண்ணி குடிங்க.",
      "तुरंत बैठ जाइए या लेट जाइए और किसी मज़बूत चीज़ को पकड़ लीजिए। थोड़ा-सा पानी पी लीजिए।",
      "ತಕ್ಷಣ ಕುಳಿತುಕೊಳ್ಳಿ ಅಥವಾ ಮಲಗಿ, ಗಟ್ಟಿಯಾದದ್ದನ್ನು ಹಿಡಿದುಕೊಳ್ಳಿ. ಸಾಧ್ಯವಾದರೆ ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ.",
    ),
  },
  {
    id: "choke",
    covers: [1],
    words: ["choke", "choking", "throat", "thondai", "gale mein", "gantalu", "தொண்டை", "गले", "ಗಂಟಲ"],
    say: four(
      "Lean forward and cough firmly. Don't drink anything until your throat clears.",
      "முன்னாடி குனிஞ்சு பலமா இருமுங்க. தொண்டை சரியாகுற வரைக்கும் எதுவும் குடிக்காதீங்க.",
      "आगे झुककर ज़ोर से खाँसिए। जब तक गला साफ़ न हो, कुछ मत पीजिए।",
      "ಮುಂದಕ್ಕೆ ಬಾಗಿ ಜೋರಾಗಿ ಕೆಮ್ಮಿ. ಗಂಟಲು ಸರಿಯಾಗುವವರೆಗೆ ಏನೂ ಕುಡಿಯಬೇಡಿ.",
    ),
  },
  {
    id: "burn",
    covers: [1],
    words: ["burn", "burnt", "burned", "fire", "scald", "sudu", "jal gaya", "benki", "சுட்ட", "தீ", "जल गय", "आग", "ಸುಟ್ಟ", "ಬೆಂಕಿ"],
    say: four(
      "Hold the burn under cool running water for ten minutes. Don't apply ice or oil.",
      "சுட்ட இடத்த பத்து நிமிஷம் குளிர்ந்த தண்ணில காட்டுங்க. ஐஸ் இல்ல எண்ணெய் தடவாதீங்க.",
      "जले हुए हिस्से को दस मिनट ठंडे बहते पानी में रखिए। बर्फ़ या तेल मत लगाइए।",
      "ಸುಟ್ಟ ಜಾಗವನ್ನು ಹತ್ತು ನಿಮಿಷ ತಣ್ಣೀರಿನ ಕೆಳಗೆ ಹಿಡಿಯಿರಿ. ಐಸ್ ಅಥವಾ ಎಣ್ಣೆ ಹಚ್ಚಬೇಡಿ.",
    ),
  },
  {
    id: "allergy",
    covers: [1],
    words: ["allergy", "allergic", "swelling", "rash", "itching", "veekkam", "arippu", "sujan", "khujli", "baavu", "அலர்ஜி", "வீக்க", "அரிப்பு", "एलर्जी", "सूजन", "खुजली", "ಅಲர்ಜಿ", "ಊತ", "ತುರಿಕೆ"],
    say: four(
      "Stop whatever you just ate or took. If your lips or throat feel swollen, tell me immediately.",
      "இப்போ சாப்பிட்டத இல்ல எடுத்தத உடனே நிறுத்துங்க. உதடு, தொண்டை வீங்கினா உடனே சொல்லுங்க.",
      "अभी जो खाया या लिया है उसे बंद कीजिए। होंठ या गला सूजे तो तुरंत बताइए।",
      "ಈಗ ತಿಂದದ್ದನ್ನು ಅಥವಾ ತೆಗೆದುಕೊಂಡದ್ದನ್ನು ನಿಲ್ಲಿಸಿ. ತುಟಿ ಅಥವಾ ಗಂಟಲು ಊದಿದರೆ ತಕ್ಷಣ ಹೇಳಿ.",
    ),
  },
  {
    id: "head",
    covers: [1],
    words: ["headache", "head", "thalai vali", "thalaivali", "sir dard", "sirdard", "tale novu", "தலைவலி", "தலை வலி", "सिर दर्द", "सिरदर्द", "ತಲೆನೋವು", "ತಲೆ ನೋವು"],
    say: four(
      "Rest quietly with your eyes closed. Don't strain yourself—help is already being arranged.",
      "அமைதியா கண்ண மூடி ஓய்வெடுங்க. ரொம்ப சிரமப்படாதீங்க—உதவி ஏற்பாடு பண்ணிட்டேன்.",
      "शांत जगह पर आँखें बंद करके आराम कीजिए। ज़ोर मत डालिए—मदद का इंतज़ाम हो रहा है।",
      "ಶಾಂತವಾಗಿ ಕಣ್ಣು ಮುಚ್ಚಿ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ. ಕಷ್ಟಪಡಬೇಡಿ—ಸಹಾಯ ವ್ಯವಸ್ಥೆ ಮಾಡುತ್ತಿದ್ದೇವೆ.",
    ),
  },
  {
    id: "fever",
    covers: [1],
    words: ["fever", "kaichal", "juram", "bukhar", "jwara", "காய்ச்சல்", "ஜுரம்", "बुखार", "ಜ್ವರ"],
    say: four(
      "Rest comfortably, take small sips of water, and place a cool wet cloth on your forehead.",
      "ஆறுதலா படுத்துக்கோங்க, கொஞ்சம் கொஞ்சமா தண்ணி குடிங்க, நெத்தில ஈரத் துணி வெச்சுக்கோங்க.",
      "आराम से लेटिए, थोड़ा-थोड़ा पानी पीजिए और माथे पर ठंडा गीला कपड़ा रखिए।",
      "ಆರಾಮಾಗಿ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ, ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ, ಹಣೆಯ ಮೇಲೆ ತಂಪಾದ ಒದ್ದೆ ಬಟ್ಟೆ ಇಡಿ.",
    ),
  },
  {
    id: "vomit",
    covers: [1],
    words: ["vomit", "vomiting", "nausea", "vaanthi", "vanthi", "ulti", "vanti", "வாந்தி", "उल्टी", "ವಾಂತಿ"],
    say: four(
      "Sit up and lean forward gently. Take tiny sips of water only—nothing heavy right now.",
      "நேரா உட்கார்ந்து கொஞ்சம் முன்னாடி குனிங்க. கொஞ்சம் கொஞ்சமா தண்ணி மட்டும் குடிங்க.",
      "सीधे बैठकर थोड़ा आगे झुकिए। बस थोड़ा-थोड़ा पानी पीजिए, भारी कुछ नहीं।",
      "ನೇರವಾಗಿ ಕುಳಿತು ಸ್ವಲ್ಪ ಮುಂದೆ ಬಾಗಿ. ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನೀರು ಮಾತ್ರ ಕುಡಿಯಿರಿ.",
    ),
  },
  {
    id: "stomach",
    covers: [1],
    words: ["stomach", "tummy", "vayiru", "pet dard", "pet mein", "hotte", "வயிறு", "வயித்து", "पेट", "ಹೊಟ್ಟೆ"],
    say: four(
      "Lie gently on your side and don't eat anything for now.",
      "ஒரு பக்கமா மெதுவா படுத்துக்கோங்க, இப்போதைக்கு எதுவும் சாப்பிட வேண்டாம்.",
      "आराम से करवट लेकर लेट जाइए और अभी कुछ मत खाइए।",
      "ಒಂದು ಬದಿಗೆ ನಿಧಾನವಾಗಿ ಮಲಗಿ, ಸದ್ಯಕ್ಕೆ ಏನೂ ತಿನ್ನಬೇಡಿ.",
    ),
  },
  {
    id: "medicine",
    covers: [1],
    words: ["medicine", "tablet", "tablets", "pill", "overdose", "marundhu", "maathirai", "dawai", "dawa", "goli", "aushadhi", "maatre", "மருந்து", "மாத்திரை", "दवा", "गोली", "ಔಷಧ", "ಮಾತ್ರೆ"],
    say: four(
      "Please don't take any more tablets right now. Keep the strip or bottle next to you to show the doctor.",
      "இப்போ வேற மாத்திரை எதுவும் போடாதீங்க. டாக்டர்கிட்ட காட்ட மாத்திரை அட்டைய பக்கத்துல வெச்சுக்கோங்க.",
      "अभी और कोई गोली मत लीजिए। डॉक्टर को दिखाने के लिए पत्ता या शीशी पास रखिए।",
      "ಈಗ ಬೇರೆ ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ. ವೈದ್ಯರಿಗೆ ತೋರಿಸಲು ಮಾತ್ರೆ ಪಟ್ಟಿ ಅಥವಾ ಬಾಟಲಿ ಹತ್ತಿರ ಇಟ್ಟುಕೊಳ್ಳಿ.",
    ),
  },
  {
    id: "legs",
    covers: [1, 2],
    words: ["cannot walk", "can't walk", "cannot move", "can't move", "can't get up", "cannot get up", "leg", "legs", "knee", "hip", "kaal", "pair", "kaalu", "கால்", "எழுந்திரிக்க முடியல", "पैर", "उठ नहीं", "ಕಾಲು", "ಏಳಲು ಆಗ"],
    say: four(
      "Don't put any weight on it. Stay comfortably where you are and keep your leg still.",
      "அதுல பாரம் போடாதீங்க. அங்கேயே பத்திரமா இருங்க, கால அசைக்க வேண்டாம்.",
      "उस पर वज़न बिल्कुल मत डालिए। वहीं आराम से रहिए और पैर को हिलाइए मत।",
      "ಅದರ ಮೇಲೆ ಭಾರ ಹಾಕಬೇಡಿ. ಅಲ್ಲೇ ಆರಾಮಾಗಿ ಇರಿ, ಕಾಲನ್ನು ಅಲುಗಾಡಿಸಬೇಡಿ.",
    ),
  },
  {
    id: "lost",
    covers: [0],
    words: ["lost", "don't know where", "dont know where", "theriyala", "kho gaya", "kho gayi", "gottilla", "வழி தெரியல", "தெரியல", "தொலைஞ்சு", "खो गय", "रास्ता नहीं", "ಗೊತ್ತಿಲ್ಲ", "ಕಳೆದು"],
    say: four(
      "Please don't worry at all—your phone is showing me your exact live spot. Stay right there and don't walk further.",
      "கொஞ்சம் கூட கவலைப்படாதீங்க—உங்க ஃபோன்ல நீங்க இருக்குற சரியான இடம் எனக்குத் தெரியுது. அங்கேயே இருங்க, மேல நடக்க வேண்டாம்.",
      "बिल्कुल चिंता मत कीजिए—आपका फ़ोन मुझे आपकी सही जगह दिखा रहा है। वहीं रुकिए, आगे मत चलिए।",
      "ಸ್ವಲ್ಪವೂ ಚಿಂತಿಸಬೇಡಿ—ನಿಮ್ಮ ಫೋನ್ ನೀವು ಇರುವ ನಿಖರ ಜಾಗವನ್ನು ತೋರಿಸುತ್ತಿದೆ. ಅಲ್ಲೇ ಇರಿ, ಮುಂದೆ ನಡೆಯಬೇಡಿ.",
    ),
  },
  {
    id: "scared",
    covers: [4],
    words: ["scared", "afraid", "alone", "frightened", "bayam", "bayama", "thaniya", "akela", "akeli", "bhaya", "obbane", "obbale", "பயம்", "பயமா", "தனியா", "डर", "अकेल", "ಭಯ", "ಒಬ್ಬ"],
    say: four(
      "I am right here with you, please don't be scared at all. Keep talking to me slowly—you are completely safe.",
      "நான் உங்ககூடவே இருக்கேன், கொஞ்சம் கூட பயப்படாதீங்க. என்கிட்ட மெதுவா பேசிக்கிட்டே இருங்க—நீங்க பத்திரமா இருப்பீங்க.",
      "मैं आपके साथ ही हूँ, बिल्कुल डरिए मत। मुझसे धीरे-धीरे बात करते रहिए—आप सुरक्षित हैं।",
      "ನಾನು ನಿಮ್ಮ ಜೊತೆಯಲ್ಲೇ ಇದ್ದೇನೆ, ಸ್ವಲ್ಪವೂ ಭಯಪಡಬೇಡಿ. ನನ್ನ ಜೊತೆ ನಿಧಾನವಾಗಿ ಮಾತನಾಡುತ್ತಿರಿ—ನೀವು ಸುರಕ್ಷಿತವಾಗಿದ್ದೀರಿ.",
    ),
  },
  {
    id: "pain",
    covers: [1],
    words: ["pain", "paining", "hurts", "hurting", "vali", "valikkuthu", "valikuthu", "dard", "novu", "வலி", "दर्द", "ನೋವು"],
    say: four(
      "I'm so sorry it hurts. Please stay still and don't press on the painful spot.",
      "வலிக்குதுன்னு கேக்கவே ரொம்ப கஷ்டமா இருக்கு. அசையாம இருங்க, வலிக்கிற இடத்த அழுத்த வேண்டாம்.",
      "दर्द हो रहा है, यह सुनकर बुरा लगा। आराम से शांत रहिए और दर्द वाली जगह को मत दबाइए।",
      "ನೋವಾಗುತ್ತಿದೆ ಎಂದು ಕೇಳಿ ತುಂಬಾ ಬೇಸರವಾಯಿತು. ಅಲುಗಾಡಬೇಡಿ, ನೋವಿರುವ ಜಾಗವನ್ನು ಒತ್ತಬೇಡಿ.",
    ),
  },
  {
    id: "water",
    words: ["water", "thirsty", "thanni", "paani", "pyaas", "neeru", "தண்ணி", "தாகம்", "पानी", "प्यास", "ನೀರು", "ಬಾಯಾರಿಕೆ"],
    say: four(
      "Take small, slow sips of water and stay seated comfortably.",
      "மெதுவா கொஞ்சம் கொஞ்சமா தண்ணி குடிங்க, ஆறுதலா உட்கார்ந்தே இருங்க.",
      "धीरे-धीरे थोड़ा-थोड़ा पानी पीजिए और आराम से बैठे रहिए।",
      "ನಿಧಾನವಾಗಿ ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ, ಆರಾಮಾಗಿ ಕುಳಿತೇ ಇರಿ.",
    ),
  },
  {
    id: "eta",
    words: ["how long", "how much time", "when", "eppo", "evlo neram", "kab", "kitni der", "yaavaga", "eshtu hottu", "எப்போ", "எவ்வளவு நேரம்", "कब", "कितनी देर", "ಯಾವಾಗ", "ಎಷ್ಟು ಹೊತ್ತು"],
    say: four(
      "Just a few minutes more—we are hurrying straight to your GPS pin.",
      "இன்னும் கொஞ்ச நிமிஷம்தான்—உங்க இடத்துக்கு வேகமா வந்துக்கிட்டு இருக்கோம்.",
      "बस कुछ ही मिनट और—हम सीधे आपकी लोकेशन पर पहुँच रहे हैं।",
      "ಇನ್ನು ಕೆಲವೇ ನಿಮಿಷ—ನಿಮ್ಮ ಲೊಕೇಶನ್‌ಗೆ ಬೇಗ ಬರುತ್ತಿದ್ದೇವೆ.",
    ),
  },
  {
    id: "where",
    covers: [0],
    words: ["home", "house", "room", "bathroom", "kitchen", "road", "street", "veetla", "veedu", "ghar", "mane", "maneyalli", "வீட்ல", "வீடு", "வீட்டில்", "घर", "ಮನೆ"],
    say: four(
      "Got it—I can see your exact spot on the map. Please stay right there where it's safe.",
      "புரிஞ்சுது—மேப்ல உங்க சரியான இடம் தெரியுது. அங்கேயே பத்திரமா இருங்க.",
      "समझ गया—नक्शे पर आपकी सही जगह दिख रही है। वहीं सुरक्षित रहिए।",
      "ಅರ್ಥವಾಯಿತು—ನಕ್ಷೆಯಲ್ಲಿ ನಿಮ್ಮ ನಿಖರ ಜಾಗ ಕಾಣುತ್ತಿದೆ. ಅಲ್ಲೇ ಸುರಕ್ಷಿತವಾಗಿ ಇರಿ.",
    ),
  },
  {
    id: "bye",
    closing: true,
    words: ["bye", "goodbye", "hang up", "end call", "cut", "pothum", "podhum", "vaanga", "vanga", "bas", "saaku", "banni", "போதும்", "வாங்க", "பை", "बस", "बाय", "ಸಾಕು", "ಬನ್ನಿ"],
    say: four(
      "Okay, please rest safely and keep your phone right beside you. Help is on the way—take care.",
      "சரி, பத்திரமா ஓய்வெடுங்க, ஃபோனை பக்கத்துலயே வெச்சுக்கோங்க. உதவி வந்துட்டு இருக்கு—கவலைப்படாதீங்க.",
      "ठीक है, आराम से सुरक्षित रहिए और फ़ोन पास ही रखिए। मदद आ रही है—ध्यान रखिए।",
      "ಸರಿ, ಸುರಕ್ಷಿತವಾಗಿ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ, ಫೋನ್ ಹತ್ತಿರವೇ ಇಟ್ಟುಕೊಳ್ಳಿ. ಸಹಾಯ ಬರುತ್ತಿದೆ—ಕಾಳಜಿ ವಹಿಸಿ.",
    ),
  },
  {
    id: "thanks",
    closing: true,
    words: ["thank", "thanks", "nandri", "dhanyavad", "shukriya", "dhanyavada", "நன்றி", "धन्यवाद", "शुक्रिया", "ಧನ್ಯವಾದ"],
    say: four(
      "You never have to thank me. Stay seated safely and keep your phone close—I'm taking care of everything.",
      "எனக்கு எதுக்கு நன்றி சொல்றீங்க. பத்திரமா உட்கார்ந்திருங்க, ஃபோனை பக்கத்துல வையுங்க—நான் எல்லாம் பாத்துக்குறேன்.",
      "अरे धन्यवाद किस बात का। आप बस आराम से सुरक्षित बैठिए—मैं सब सँभाल [[रहा|रही]] हूँ।",
      "ಧನ್ಯವಾದ ಯಾಕೆ ಹೇಳ್ತೀರಾ. ನೀವು ಆರಾಮಾಗಿ ಸುರಕ್ಷಿತವಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ—ನಾನು ಎಲ್ಲವನ್ನೂ ನೋಡಿಕೊಳ್ಳುತ್ತೇನೆ.",
    ),
  },
  {
    id: "ok",
    closing: true,
    words: ["okay", "ok", "fine", "better", "safe", "sari", "seri", "paravala", "theek", "thik", "accha", "parvagilla", "சரி", "பரவால்ல", "நல்லா", "ठीक", "अच्छा", "ಸರಿ", "ಪರವಾಗಿಲ್ಲ"],
    say: four(
      "That gives me so much relief. Stay seated safely and keep your phone next to you.",
      "அதக் கேக்க ரொம்ப நிம்மதியா இருக்கு. பத்திரமா உட்கார்ந்தே இருங்க, ஃபோன பக்கத்துலயே வெச்சுக்கோங்க.",
      "यह सुनकर बहुत राहत मिली। आराम से बैठे रहिए और फ़ोन पास ही रखिए।",
      "ಇದನ್ನು ಕೇಳಿ ತುಂಬಾ ಸಮಾಧಾನವಾಯಿತು. ಸುರಕ್ಷಿತವಾಗಿ ಕುಳಿತೇ ಇರಿ, ಫೋನ್ ಹತ್ತಿರವೇ ಇಟ್ಟುಕೊಳ್ಳಿ.",
    ),
  },
  {
    id: "help",
    words: ["help", "save me", "udhavi", "kaapaathu", "madad", "bachao", "sahaya", "உதவி", "காப்பாத்து", "मदद", "बचाओ", "ಸಹಾಯ"],
    say: four(
      "I hear you clearly, please don't panic. Stay calm and sit down safely—help is moving fast.",
      "நீங்க சொல்றது நல்லா கேக்குது, கொஞ்சம் கூட பதறாதீங்க. பத்திரமா உட்கார்ந்துக்கோங்க—உதவி வேகமா வந்துட்டு இருக்கு.",
      "आपकी बात साफ़ सुनाई दे रही है, घबराइए मत। आराम से बैठ जाइए—मदद तेज़ी से आ रही है।",
      "ನಿಮ್ಮ ಮಾತು ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸುತ್ತಿದೆ, ಗಾಬರಿಯಾಗಬೇಡಿ. ಆರಾಮಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ—ಸಹಾಯ ಬೇಗ ಬರುತ್ತಿದೆ.",
    ),
  },
];

// Varied warm replies when no keyword matched, so the responder never sounds stuck on one line.
const UNKNOWN_VARIANTS: Four[] = [
  four(
    "I hear you clearly—take your time and speak slowly.",
    "நீங்க சொல்றது கேக்குது—அவசரப்படாம மெதுவா சொல்லுங்க.",
    "आपकी बात सुन [[रहा|रही]] हूँ—आराम से धीरे-धीरे बताइए।",
    "ನಿಮ್ಮ ಮಾತು ಕೇಳಿಸುತ್ತಿದೆ—ಅವಸರಪಡದೆ ನಿಧಾನವಾಗಿ ಹೇಳಿ.",
  ),
  four(
    "Okay, I'm right here listening closely to you.",
    "சரி, நான் உங்ககூடவே கவனமா கேட்டுக்கிட்டு இருக்கேன்.",
    "ठीक है, मैं यहीं हूँ और ध्यान से सुन [[रहा|रही]] हूँ।",
    "ಸರಿ, ನಾನು ಇಲ್ಲೇ ಇದ್ದು ಗಮನವಿಟ್ಟು ಕೇಳುತ್ತಿದ್ದೇನೆ.",
  ),
  four(
    "Understood—please stay seated and don't strain yourself.",
    "புரிஞ்சுது—பத்திரமா உட்கார்ந்திருங்க, சிரமப்பட வேண்டாம்.",
    "समझ [[गया|गई]]—आप आराम से बैठे रहिए, ज़्यादा ज़ोर मत डालिए।",
    "ಅರ್ಥವಾಯಿತು—ಆರಾಮಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ, ಕಷ್ಟಪಡಬೇಡಿ.",
  ),
];

// [[he|she]] picks the Hindi verb ending for the speaker. Spoken ONCE on the first turn, never repeated.
const REASSURE: Record<"family" | "ambulance", Four> = {
  family: four(
    "Don't worry at all—I'm already on my way to you and I've alerted the ambulance too.",
    "கொஞ்சம் கூட கவலைப்படாதீங்க—நான் இப்பவே கிளம்பி உங்ககிட்ட வர்றேன், ஆம்புலன்ஸுக்கும் சொல்லிட்டேன்.",
    "बिल्कुल चिंता मत कीजिए—मैं अभी आपके पास आ [[रहा|रही]] हूँ और एम्बुलेंस को भी बता दिया है।",
    "ಸ್ವಲ್ಪವೂ ಚಿಂತಿಸಬೇಡಿ—ನಾನು ಈಗಲೇ ನಿಮ್ಮ ಹತ್ತಿರ ಬರುತ್ತಿದ್ದೇನೆ, ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗೂ ತಿಳಿಸಿದ್ದೇನೆ.",
  ),
  ambulance: four(
    "An ambulance is already dispatched to {address}.",
    "{address} இடத்திற்கு ஆம்புலன்ஸ் ஏற்கனவே கிளம்பிவிட்டது.",
    "{address} के लिए एम्बुलेंस निकल चुकी है।",
    "{address} ಗೆ ಆಂಬ್ಯುಲೆನ್ಸ್ ಈಗಾಗಲೇ ಹೊರಟಿದೆ.",
  ),
};

/** Asked one after another, skipping what the elder has already told us. */
export const FOLLOW_UPS: Four[] = [
  four("Where are you right now?", "நீங்க இப்போ எங்க இருக்கீங்க?", "आप अभी कहाँ हैं?", "ನೀವು ಈಗ ಎಲ್ಲಿದ್ದೀರಿ?"),
  four("What happened exactly?", "சரியா என்ன ஆச்சு சொல்லுங்க?", "ठीक-ठीक क्या हुआ बताइए?", "ನಿಖರವಾಗಿ ಏನಾಯಿತು ಹೇಳಿ?"),
  four("Are you sitting down safely?", "பத்திரமா உட்கார்ந்திருக்கீங்களா?", "क्या आप आराम से बैठे हैं?", "ನೀವು ಸುರಕ್ಷಿತವಾಗಿ ಕುಳಿತಿದ್ದೀರಾ?"),
  four("Any chest pain or dizziness?", "நெஞ்சு வலி இல்ல மயக்கம் ஏதாவது இருக்கா?", "सीने में दर्द या चक्कर तो नहीं लग रहा?", "ಎದೆ ನೋವು ಅಥವಾ ತಲೆ ಸುತ್ತು ಏನಾದರೂ ಇದೆಯಾ?"),
  four("Is anyone nearby with you?", "உங்க பக்கத்துல யாராவது இருக்காங்களா?", "क्या आपके पास कोई मौजूद है?", "ನಿಮ್ಮ ಹತ್ತಿರ ಯಾರಾದರೂ ಇದ್ದಾರಾ?"),
];

const isLatin = (s: string) => /^[\x20-\x7e]+$/.test(s);

function matches(text: string, word: string): boolean {
  if (!isLatin(word)) return text.includes(word);
  return word.length <= 4 ? text.includes(` ${word} `) : text.includes(` ${word}`);
}

/** What the elder is talking about; null when no known emergency word was heard. */
export function callIntent(said: string): string | null {
  const text = ` ${said.toLowerCase().replace(/[.,!?।]/g, " ").replace(/\s+/g, " ").trim()} `;
  return CALL_INTENTS.find((intent) => intent.words.some((w) => matches(text, w)))?.id ?? null;
}

/** True when the elder clearly says they are done, okay, or saying goodbye. */
export function isClosingIntent(said: string): boolean {
  const id = callIntent(said);
  return Boolean(CALL_INTENTS.find((i) => i.id === id)?.closing);
}

function voiced(text: string, persona: Persona): string {
  return text.replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g, (_m, he: string, she: string) => (persona === "daughter" ? she : he));
}

/**
 * One reply of the built-in call: caring advice for what was said, a single reassurance on the
 * first turn only (never repeated), and the next unanswered follow-up question.
 */
export function localCallTurn(input: {
  said: string;
  lang: Lang;
  persona: Persona;
  address: string;
  asked: readonly number[];
}): { reply: string; asked: number[]; closing: boolean } {
  const { lang, persona } = input;
  const intent = CALL_INTENTS.find((i) => i.id === callIntent(input.said));
  const closing = Boolean(intent?.closing);
  const done = Array.from(new Set([...input.asked, ...(intent?.covers ?? [])]));
  const next = closing ? -1 : FOLLOW_UPS.findIndex((_q, i) => !done.includes(i));

  const mainLine =
    intent?.say[lang] ??
    UNKNOWN_VARIANTS[input.asked.length % UNKNOWN_VARIANTS.length]?.[lang] ??
    UNKNOWN_VARIANTS[0][lang];

  // Reassure once on the first turn only so the responder never sounds repetitive.
  const includeReassure = !closing && input.asked.length === 0;
  const parts = [
    mainLine,
    includeReassure ? fill(REASSURE[roleOf(persona)][lang], { address: input.address }) : "",
    next >= 0 ? (FOLLOW_UPS[next]?.[lang] ?? "") : "",
  ];

  return {
    reply: voiced(parts.filter(Boolean).join(" "), persona),
    asked: next >= 0 ? [...done, next] : done,
    closing,
  };
}
