// The built-in emergency call conversation: it answers what the elder said, reassures, and asks
// the next helpful question, in four languages, with no AI key. No browser APIs here.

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

// Order matters: the specific symptom wins over the general word.
export const CALL_INTENTS: Intent[] = [
  { id: "chest", covers: [3], words: ["chest", "heart", "nenju", "seene", "seena", "chhati", "ede", "நெஞ்சு", "மார்பு", "सीने", "सीना", "छाती", "दिल", "ಎದೆ", "ಹೃದಯ"], say: four("Chest pain is serious. Sit down right now, loosen your clothes and don't walk.", "நெஞ்சு வலி முக்கியமான விஷயம். உடனே உட்காருங்க, உடைய தளர்த்துங்க, நடக்காதீங்க.", "सीने का दर्द गंभीर बात है। अभी बैठ जाइए, कपड़े ढीले कीजिए और चलिए मत।", "ಎದೆ ನೋವು ಗಂಭೀರ ವಿಷಯ. ಈಗಲೇ ಕುಳಿತುಕೊಳ್ಳಿ, ಬಟ್ಟೆ ಸಡಿಲ ಮಾಡಿ, ನಡೆಯಬೇಡಿ.") },
  { id: "breath", words: ["breath", "breathe", "breathing", "moochu", "saans", "usiru", "மூச்சு", "साँस", "सांस", "ಉಸಿರ"], say: four("Sit upright and breathe slowly with me, in through the nose and out through the mouth.", "நேரா உட்கார்ந்து மெதுவா மூச்சு விடுங்க, மூக்கால உள்ள இழுத்து வாயால விடுங்க.", "सीधे बैठिए और धीरे-धीरे साँस लीजिए, नाक से अंदर और मुँह से बाहर।", "ನೇರವಾಗಿ ಕುಳಿತು ನಿಧಾನವಾಗಿ ಉಸಿರಾಡಿ, ಮೂಗಿನಿಂದ ಒಳಗೆ, ಬಾಯಿಯಿಂದ ಹೊರಗೆ.") },
  { id: "stroke", words: ["stroke", "numb", "slurred", "paralysis", "pakkavatham", "lakwa", "பக்கவாத", "மரத்து", "लकवा", "सुन्न", "ಪಾರ್ಶ್ವ", "ಮರಗಟ್ಟ"], say: four("That needs a doctor quickly. Stay still, don't eat or drink anything, and note the time it started.", "இதுக்கு உடனே டாக்டர் பார்க்கணும். அசையாம இருங்க, எதுவும் சாப்பிடாதீங்க, எப்போ ஆரம்பிச்சதுன்னு நினைவு வெச்சுக்கோங்க.", "इसके लिए जल्दी डॉक्टर चाहिए। हिलिए मत, कुछ खाइए-पीजिए मत, और याद रखिए कि यह कब शुरू हुआ।", "ಇದಕ್ಕೆ ಬೇಗ ವೈದ್ಯರು ಬೇಕು. ಅಲುಗಾಡಬೇಡಿ, ಏನೂ ತಿನ್ನಬೇಡಿ ಕುಡಿಯಬೇಡಿ, ಯಾವಾಗ ಶುರುವಾಯಿತು ನೆನಪಿಡಿ.") },
  { id: "fall", covers: [1], words: ["fell", "fall", "fallen", "slipped", "vizhundh", "vilundh", "gir gaya", "gir gayi", "bidde", "biddu", "விழுந்", "गिर", "ಬಿದ್ದ"], say: four("Don't try to get up quickly. Stay where you are and tell me where it hurts.", "அவசரமா எழுந்திரிக்க வேண்டாம். அங்கேயே இருங்க, எங்க வலிக்குதுன்னு சொல்லுங்க.", "जल्दी उठने की कोशिश मत कीजिए। वहीं रहिए और बताइए कहाँ दर्द है।", "ಬೇಗ ಏಳಲು ಪ್ರಯತ್ನಿಸಬೇಡಿ. ಅಲ್ಲೇ ಇರಿ, ಎಲ್ಲಿ ನೋವಿದೆ ಹೇಳಿ.") },
  { id: "sugar", words: ["sugar", "diabetes", "diabetic", "sakkarai", "shugar", "madhumeha", "சர்க்கரை", "சுகர்", "शुगर", "मधुमेह", "ಸಕ್ಕರೆ", "ಶುಗರ್"], say: four("If you feel shaky or sweaty, take a spoon of sugar or a sweet drink now.", "நடுக்கம், வியர்வை இருந்தா இப்பவே ஒரு ஸ்பூன் சர்க்கரை இல்ல இனிப்பு ஜூஸ் குடிங்க.", "अगर कंपकंपी या पसीना है तो अभी एक चम्मच चीनी या मीठा शरबत लीजिए।", "ನಡುಕ ಅಥವಾ ಬೆವರು ಇದ್ದರೆ ಈಗಲೇ ಒಂದು ಚಮಚ ಸಕ್ಕರೆ ಅಥವಾ ಸಿಹಿ ಪಾನೀಯ ತೆಗೆದುಕೊಳ್ಳಿ.") },
  { id: "bp", words: ["pressure", "bp", "பிரஷர்", "அழுத்த", "बीपी", "प्रेशर", "ಬಿಪಿ", "ಒತ್ತಡ"], say: four("Sit quietly and breathe slowly. Don't take an extra tablet on your own.", "அமைதியா உட்கார்ந்து மெதுவா மூச்சு விடுங்க. நீங்களா கூடுதல் மாத்திரை போடாதீங்க.", "शांति से बैठिए और धीरे साँस लीजिए। अपने आप ज़्यादा गोली मत लीजिए।", "ಶಾಂತವಾಗಿ ಕುಳಿತು ನಿಧಾನವಾಗಿ ಉಸಿರಾಡಿ. ನೀವಾಗಿ ಹೆಚ್ಚು ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ.") },
  { id: "bleed", words: ["bleed", "bleeding", "blood", "ratham", "raththam", "khoon", "rakta", "ரத்த", "खून", "ರಕ್ತ"], say: four("Press a clean cloth firmly on the wound and keep that part raised.", "சுத்தமான துணிய காயத்து மேல அழுத்திப் பிடிங்க, அந்தப் பகுதிய உயர்த்தி வெச்சுக்கோங்க.", "घाव पर साफ़ कपड़ा ज़ोर से दबाकर रखिए और उस हिस्से को ऊपर उठाए रखिए।", "ಗಾಯದ ಮೇಲೆ ಸ್ವಚ್ಛ ಬಟ್ಟೆಯನ್ನು ಗಟ್ಟಿಯಾಗಿ ಒತ್ತಿ ಹಿಡಿಯಿರಿ, ಆ ಭಾಗವನ್ನು ಎತ್ತರದಲ್ಲಿ ಇಡಿ.") },
  { id: "faint", words: ["faint", "fainted", "unconscious", "blackout", "behosh", "மயங்கி", "बेहोश", "ಪ್ರಜ್ಞೆ"], say: four("Lie down flat and raise your legs a little. Don't stand up on your own.", "நேரா படுத்துக்கோங்க, கால கொஞ்சம் உயர்த்தி வெச்சுக்கோங்க. தனியா எழுந்திரிக்காதீங்க.", "सीधे लेट जाइए और पैर थोड़े ऊपर रखिए। अकेले खड़े मत होइए।", "ನೇರವಾಗಿ ಮಲಗಿ, ಕಾಲು ಸ್ವಲ್ಪ ಎತ್ತರಕ್ಕೆ ಇಡಿ. ಒಬ್ಬರೇ ಎದ್ದು ನಿಲ್ಲಬೇಡಿ.") },
  { id: "dizzy", covers: [3], words: ["dizzy", "giddy", "dizziness", "mayakkam", "chakkar", "tale suttu", "மயக்க", "தலை சுத்த", "चक्कर", "ತಲೆ ಸುತ್ತ", "ತಲೆಸುತ್ತ"], say: four("Sit or lie down at once and hold on to something steady. Sip a little water.", "உடனே உட்காருங்க இல்ல படுத்துக்கோங்க, எதையாவது பிடிச்சுக்கோங்க. கொஞ்சம் தண்ணி குடிங்க.", "तुरंत बैठ जाइए या लेट जाइए और किसी मज़बूत चीज़ को पकड़ लीजिए। थोड़ा पानी पीजिए।", "ತಕ್ಷಣ ಕುಳಿತುಕೊಳ್ಳಿ ಅಥವಾ ಮಲಗಿ, ಗಟ್ಟಿಯಾದದ್ದನ್ನು ಹಿಡಿದುಕೊಳ್ಳಿ. ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ.") },
  { id: "choke", words: ["choke", "choking", "throat", "thondai", "gale mein", "gantalu", "தொண்டை", "गले", "ಗಂಟಲ"], say: four("Lean forward and cough hard. Don't drink anything until it clears.", "முன்னாடி குனிஞ்சு பலமா இருமுங்க. சரியாகுற வரைக்கும் எதுவும் குடிக்காதீங்க.", "आगे झुककर ज़ोर से खाँसिए। जब तक ठीक न हो, कुछ मत पीजिए।", "ಮುಂದಕ್ಕೆ ಬಾಗಿ ಜೋರಾಗಿ ಕೆಮ್ಮಿ. ಸರಿಯಾಗುವವರೆಗೆ ಏನೂ ಕುಡಿಯಬೇಡಿ.") },
  { id: "burn", words: ["burn", "burnt", "burned", "fire", "scald", "sudu", "jal gaya", "benki", "சுட்ட", "தீ", "जल गय", "आग", "ಸುಟ್ಟ", "ಬೆಂಕಿ"], say: four("Hold the burn under cool running water for ten minutes. No ice and no oil.", "சுட்ட இடத்த பத்து நிமிஷம் குளிர்ந்த தண்ணில காட்டுங்க. ஐஸ், எண்ணெய் வேண்டாம்.", "जले हुए हिस्से को दस मिनट ठंडे बहते पानी में रखिए। बर्फ़ या तेल मत लगाइए।", "ಸುಟ್ಟ ಜಾಗವನ್ನು ಹತ್ತು ನಿಮಿಷ ತಣ್ಣೀರಿನ ಕೆಳಗೆ ಹಿಡಿಯಿರಿ. ಐಸ್, ಎಣ್ಣೆ ಬೇಡ.") },
  { id: "allergy", words: ["allergy", "allergic", "swelling", "rash", "itching", "veekkam", "arippu", "sujan", "khujli", "baavu", "அலர்ஜி", "வீக்க", "அரிப்பு", "एलर्जी", "सूजन", "खुजली", "ಅಲರ್ಜಿ", "ಊತ", "ತುರಿಕೆ"], say: four("Stop whatever you just ate or took. If your lips or throat swell, tell me at once.", "இப்போ சாப்பிட்டத, எடுத்தத நிறுத்துங்க. உதடு, தொண்டை வீங்கினா உடனே சொல்லுங்க.", "अभी जो खाया या लिया है उसे बंद कीजिए। होंठ या गला सूजे तो तुरंत बताइए।", "ಈಗ ತಿಂದದ್ದನ್ನು ಅಥವಾ ತೆಗೆದುಕೊಂಡದ್ದನ್ನು ನಿಲ್ಲಿಸಿ. ತುಟಿ ಅಥವಾ ಗಂಟಲು ಊದಿದರೆ ತಕ್ಷಣ ಹೇಳಿ.") },
  { id: "head", words: ["headache", "head", "thalai vali", "thalaivali", "sir dard", "sirdard", "tale novu", "தலைவலி", "தலை வலி", "सिर दर्द", "सिरदर्द", "ತಲೆನೋವು", "ತಲೆ ನೋವು"], say: four("Rest in a quiet place and close your eyes. If it is sudden and very strong, don't wait.", "அமைதியான இடத்துல கண்ண மூடி ஓய்வெடுங்க. திடீர்னு ரொம்ப அதிகமா இருந்தா காத்திருக்க வேண்டாம்.", "शांत जगह पर आँखें बंद करके आराम कीजिए। अगर अचानक और बहुत तेज़ है तो इंतज़ार मत कीजिए।", "ಶಾಂತ ಜಾಗದಲ್ಲಿ ಕಣ್ಣು ಮುಚ್ಚಿ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ. ಇದ್ದಕ್ಕಿದ್ದಂತೆ ತುಂಬಾ ಜೋರಾಗಿದ್ದರೆ ಕಾಯಬೇಡಿ.") },
  { id: "fever", words: ["fever", "kaichal", "juram", "bukhar", "jwara", "காய்ச்சல்", "ஜுரம்", "बुखार", "ಜ್ವರ"], say: four("Rest, drink water little by little, and keep a wet cloth on your forehead.", "ஓய்வெடுங்க, கொஞ்சம் கொஞ்சமா தண்ணி குடிங்க, நெத்தில ஈரத் துணி வெச்சுக்கோங்க.", "आराम कीजिए, थोड़ा-थोड़ा पानी पीजिए और माथे पर गीला कपड़ा रखिए।", "ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ, ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ, ಹಣೆಯ ಮೇಲೆ ಒದ್ದೆ ಬಟ್ಟೆ ಇಡಿ.") },
  { id: "vomit", words: ["vomit", "vomiting", "nausea", "vaanthi", "vanthi", "ulti", "vanti", "வாந்தி", "उल्टी", "ವಾಂತಿ"], say: four("Sit up and lean a little forward. Take small sips of water, nothing heavy.", "நேரா உட்கார்ந்து கொஞ்சம் முன்னாடி குனிங்க. கொஞ்சம் கொஞ்சமா தண்ணி மட்டும் குடிங்க.", "सीधे बैठकर थोड़ा आगे झुकिए। बस थोड़ा-थोड़ा पानी पीजिए, भारी कुछ नहीं।", "ನೇರವಾಗಿ ಕುಳಿತು ಸ್ವಲ್ಪ ಮುಂದೆ ಬಾಗಿ. ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನೀರು ಮಾತ್ರ ಕುಡಿಯಿರಿ.") },
  { id: "stomach", words: ["stomach", "tummy", "vayiru", "pet dard", "pet mein", "hotte", "வயிறு", "வயித்து", "पेट", "ಹೊಟ್ಟೆ"], say: four("Lie on your side and don't eat anything for now.", "ஒரு பக்கமா படுத்துக்கோங்க, இப்போதைக்கு எதுவும் சாப்பிட வேண்டாம்.", "करवट लेकर लेट जाइए और अभी कुछ मत खाइए।", "ಒಂದು ಬದಿಗೆ ಮಲಗಿ, ಸದ್ಯಕ್ಕೆ ಏನೂ ತಿನ್ನಬೇಡಿ.") },
  { id: "medicine", words: ["medicine", "tablet", "tablets", "pill", "overdose", "marundhu", "maathirai", "dawai", "dawa", "goli", "aushadhi", "maatre", "மருந்து", "மாத்திரை", "दवा", "गोली", "ಔಷಧ", "ಮಾತ್ರೆ"], say: four("Don't take any more tablets now. Keep the strip or bottle with you to show the doctor.", "இப்போ வேற மாத்திரை எதுவும் போடாதீங்க. டாக்டர்கிட்ட காட்ட மாத்திரை அட்டைய கையில வெச்சுக்கோங்க.", "अभी और गोली मत लीजिए। डॉक्टर को दिखाने के लिए पत्ता या शीशी पास रखिए।", "ಈಗ ಇನ್ನೂ ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ. ವೈದ್ಯರಿಗೆ ತೋರಿಸಲು ಮಾತ್ರೆ ಪಟ್ಟಿ ಅಥವಾ ಬಾಟಲಿ ಹತ್ತಿರ ಇಟ್ಟುಕೊಳ್ಳಿ.") },
  { id: "legs", covers: [2], words: ["cannot walk", "can't walk", "cannot move", "can't move", "can't get up", "cannot get up", "leg", "legs", "knee", "hip", "kaal", "pair", "kaalu", "கால்", "எழுந்திரிக்க முடியல", "पैर", "उठ नहीं", "ಕಾಲು", "ಏಳಲು ಆಗ"], say: four("Don't put weight on it. Stay where you are and keep the leg still.", "அதுல பாரம் போடாதீங்க. அங்கேயே இருங்க, கால அசைக்காதீங்க.", "उस पर वज़न मत डालिए। वहीं रहिए और पैर को हिलाइए मत।", "ಅದರ ಮೇಲೆ ಭಾರ ಹಾಕಬೇಡಿ. ಅಲ್ಲೇ ಇರಿ, ಕಾಲನ್ನು ಅಲುಗಾಡಿಸಬೇಡಿ.") },
  { id: "lost", covers: [0], words: ["lost", "don't know where", "dont know where", "theriyala", "kho gaya", "kho gayi", "gottilla", "வழி தெரியல", "தெரியல", "தொலைஞ்சு", "खो गय", "रास्ता नहीं", "ಗೊತ್ತಿಲ್ಲ", "ಕಳೆದು"], say: four("Don't worry, your phone is showing me exactly where you are. Stay there and don't walk further.", "கவலைப்படாதீங்க, நீங்க இருக்குற இடம் உங்க ஃபோன்ல எனக்குத் தெரியுது. அங்கேயே இருங்க, மேல நடக்காதீங்க.", "घबराइए मत, आपका फ़ोन मुझे आपकी सही जगह दिखा रहा है। वहीं रुकिए, आगे मत चलिए।", "ಚಿಂತಿಸಬೇಡಿ, ನಿಮ್ಮ ಫೋನ್ ನೀವು ಇರುವ ಜಾಗವನ್ನು ನನಗೆ ತೋರಿಸುತ್ತಿದೆ. ಅಲ್ಲೇ ಇರಿ, ಮುಂದೆ ನಡೆಯಬೇಡಿ.") },
  { id: "scared", covers: [4], words: ["scared", "afraid", "alone", "frightened", "bayam", "bayama", "thaniya", "akela", "akeli", "bhaya", "obbane", "obbale", "பயம்", "பயமா", "தனியா", "डर", "अकेल", "ಭಯ", "ಒಬ್ಬ"], say: four("I'm right here with you, you are not alone. Keep talking to me.", "நான் உங்க கூடவே இருக்கேன், நீங்க தனியா இல்ல. என்கிட்ட பேசிக்கிட்டே இருங்க.", "मैं आपके साथ ही हूँ, आप अकेले नहीं हैं। मुझसे बात करते रहिए।", "ನಾನು ನಿಮ್ಮ ಜೊತೆಯಲ್ಲೇ ಇದ್ದೇನೆ, ನೀವು ಒಬ್ಬರೇ ಅಲ್ಲ. ನನ್ನ ಜೊತೆ ಮಾತನಾಡುತ್ತಿರಿ.") },
  { id: "pain", covers: [1], words: ["pain", "paining", "hurts", "hurting", "vali", "valikkuthu", "valikuthu", "dard", "novu", "வலி", "दर्द", "ನೋವು"], say: four("I'm sorry it hurts. Stay still and don't press on the painful part.", "வலிக்குதுன்னு கேக்கவே கஷ்டமா இருக்கு. அசையாம இருங்க, வலிக்கிற இடத்த அழுத்தாதீங்க.", "दर्द हो रहा है, यह सुनकर बुरा लगा। हिलिए मत और दर्द वाली जगह को दबाइए मत।", "ನೋವಾಗುತ್ತಿದೆ ಎಂದು ಕೇಳಿ ಬೇಸರವಾಯಿತು. ಅಲುಗಾಡಬೇಡಿ, ನೋವಿರುವ ಜಾಗವನ್ನು ಒತ್ತಬೇಡಿ.") },
  { id: "water", words: ["water", "thirsty", "thanni", "paani", "pyaas", "neeru", "தண்ணி", "தாகம்", "पानी", "प्यास", "ನೀರು", "ಬಾಯಾರಿಕೆ"], say: four("Take small sips of water slowly, and stay sitting.", "மெதுவா கொஞ்சம் கொஞ்சமா தண்ணி குடிங்க, உட்கார்ந்தே இருங்க.", "धीरे-धीरे थोड़ा-थोड़ा पानी पीजिए और बैठे रहिए।", "ನಿಧಾನವಾಗಿ ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ, ಕುಳಿತೇ ಇರಿ.") },
  { id: "eta", words: ["how long", "how much time", "when", "eppo", "evlo neram", "kab", "kitni der", "yaavaga", "eshtu hottu", "எப்போ", "எவ்வளவு நேரம்", "कब", "कितनी देर", "ಯಾವಾಗ", "ಎಷ್ಟು ಹೊತ್ತು"], say: four("Only a few minutes more. I'm staying on the line with you until help reaches.", "இன்னும் கொஞ்ச நிமிஷம்தான். உதவி வர்ற வரைக்கும் நான் லைன்லயே இருக்கேன்.", "बस कुछ ही मिनट और। मदद पहुँचने तक मैं लाइन पर ही हूँ।", "ಇನ್ನು ಕೆಲವೇ ನಿಮಿಷ. ಸಹಾಯ ಬರುವವರೆಗೆ ನಾನು ಲೈನ್‌ನಲ್ಲೇ ಇರುತ್ತೇನೆ.") },
  { id: "where", covers: [0], words: ["home", "house", "room", "bathroom", "kitchen", "road", "street", "veetla", "veedu", "ghar", "mane", "maneyalli", "வீட்ல", "வீடு", "வீட்டில்", "घर", "ಮನೆ"], say: four("Good, I know the place and I can see your location on the map.", "சரி, அந்த இடம் எனக்குத் தெரியும், மேப்ல உங்க இடமும் தெரியுது.", "ठीक है, वह जगह मुझे पता है और नक्शे पर आपकी जगह दिख रही है।", "ಸರಿ, ಆ ಜಾಗ ನನಗೆ ಗೊತ್ತು, ನಕ್ಷೆಯಲ್ಲಿ ನಿಮ್ಮ ಸ್ಥಳ ಕಾಣುತ್ತಿದೆ.") },
  { id: "thanks", closing: true, words: ["thank", "thanks", "nandri", "dhanyavad", "shukriya", "dhanyavada", "நன்றி", "धन्यवाद", "शुक्रिया", "ಧನ್ಯವಾದ"], say: four("Of course. Just stay calm, I'm with you on the line.", "பரவால்ல. அமைதியா இருங்க, நான் லைன்லயே இருக்கேன்.", "कोई बात नहीं। बस शांत रहिए, मैं लाइन पर ही हूँ।", "ಪರವಾಗಿಲ್ಲ. ಶಾಂತವಾಗಿರಿ, ನಾನು ಲೈನ್‌ನಲ್ಲೇ ಇದ್ದೇನೆ.") },
  { id: "ok", closing: true, words: ["okay", "ok", "fine", "better", "safe", "sari", "paravala", "theek", "thik", "accha", "parvagilla", "சரி", "பரவால்ல", "நல்லா", "ठीक", "अच्छा", "ಸರಿ", "ಪರವಾಗಿಲ್ಲ"], say: four("That's good to hear. Stay sitting and keep the phone next to you.", "அது கேக்க நிம்மதியா இருக்கு. உட்கார்ந்தே இருங்க, ஃபோன பக்கத்துலயே வெச்சுக்கோங்க.", "यह सुनकर अच्छा लगा। बैठे रहिए और फ़ोन पास ही रखिए।", "ಇದನ್ನು ಕೇಳಿ ಸಮಾಧಾನವಾಯಿತು. ಕುಳಿತೇ ಇರಿ, ಫೋನ್ ಹತ್ತಿರವೇ ಇಟ್ಟುಕೊಳ್ಳಿ.") },
  { id: "help", words: ["help", "save me", "udhavi", "kaapaathu", "madad", "bachao", "sahaya", "உதவி", "காப்பாத்து", "मदद", "बचाओ", "ಸಹಾಯ"], say: four("I'm here, I heard you. Help is already moving.", "நான் இருக்கேன், நீங்க சொன்னது கேட்டுச்சு. உதவி ஏற்கனவே கிளம்பிடுச்சு.", "मैं यहीं हूँ, आपकी बात सुन ली। मदद निकल चुकी है।", "ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ, ನಿಮ್ಮ ಮಾತು ಕೇಳಿಸಿತು. ಸಹಾಯ ಈಗಾಗಲೇ ಹೊರಟಿದೆ.") },
];

const UNKNOWN = four("I hear you, and I'm listening carefully.", "நீங்க சொல்றது கேக்குது, கவனமா கேட்டுக்கிட்டு இருக்கேன்.", "मैं आपकी बात ध्यान से सुन [[रहा|रही]] हूँ।", "ನಿಮ್ಮ ಮಾತು ಕೇಳಿಸುತ್ತಿದೆ, ಗಮನವಿಟ್ಟು ಕೇಳುತ್ತಿದ್ದೇನೆ.");

// [[he|she]] picks the Hindi verb ending for the speaker.
const REASSURE: Record<"family" | "ambulance", Four> = {
  family: four(
    "I'm coming to you right now, and I've told the ambulance too.",
    "நான் இப்பவே உங்ககிட்ட வர்றேன், ஆம்புலன்ஸுக்கும் சொல்லிட்டேன்.",
    "मैं अभी आपके पास आ [[रहा|रही]] हूँ, एम्बुलेंस को भी बता दिया है।",
    "ನಾನು ಈಗಲೇ ನಿಮ್ಮ ಹತ್ತಿರ ಬರುತ್ತಿದ್ದೇನೆ, ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗೂ ಹೇಳಿದ್ದೇನೆ.",
  ),
  ambulance: four(
    "The ambulance is dispatched to {address}.",
    "ஆம்புலன்ஸ் {address} க்கு கிளம்பிடுச்சு.",
    "एम्बुलेंस {address} के लिए निकल चुकी है।",
    "ಆಂಬ್ಯುಲೆನ್ಸ್ {address} ಗೆ ಹೊರಟಿದೆ.",
  ),
};

/** Asked one after another, skipping what the elder has already told us. */
export const FOLLOW_UPS: Four[] = [
  four("Where are you right now?", "நீங்க இப்போ எங்க இருக்கீங்க?", "आप अभी कहाँ हैं?", "ನೀವು ಈಗ ಎಲ್ಲಿದ್ದೀರಿ?"),
  four("What happened exactly?", "சரியா என்ன ஆச்சு?", "ठीक-ठीक क्या हुआ?", "ನಿಖರವಾಗಿ ಏನಾಯಿತು?"),
  four("Are you sitting down safely?", "பத்திரமா உட்கார்ந்திருக்கீங்களா?", "क्या आप ठीक से बैठे हैं?", "ನೀವು ಸುರಕ್ಷಿತವಾಗಿ ಕುಳಿತಿದ್ದೀರಾ?"),
  four("Any chest pain or dizziness?", "நெஞ்சு வலி இல்ல மயக்கம் ஏதாவது இருக்கா?", "सीने में दर्द या चक्कर तो नहीं?", "ಎದೆ ನೋವು ಅಥವಾ ತಲೆ ಸುತ್ತು ಇದೆಯಾ?"),
  four("Is anyone there with you?", "உங்க கூட யாராவது இருக்காங்களா?", "क्या आपके साथ कोई है?", "ನಿಮ್ಮ ಜೊತೆ ಯಾರಾದರೂ ಇದ್ದಾರಾ?"),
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

function voiced(text: string, persona: Persona): string {
  return text.replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g, (_m, he: string, she: string) => (persona === "daughter" ? she : he));
}

/**
 * One reply of the built-in call: advice for what was said, a reassurance in the responder's
 * role, and the next unanswered follow-up question. `asked` lists the questions already used.
 */
export function localCallTurn(input: {
  said: string;
  lang: Lang;
  persona: Persona;
  address: string;
  asked: readonly number[];
}): { reply: string; asked: number[] } {
  const { lang, persona } = input;
  const intent = CALL_INTENTS.find((i) => i.id === callIntent(input.said));
  const done = [...input.asked, ...(intent?.covers ?? [])];
  const next = intent?.closing ? -1 : FOLLOW_UPS.findIndex((_q, i) => !done.includes(i));
  const parts = [
    intent?.say[lang] ?? UNKNOWN[lang],
    fill(REASSURE[roleOf(persona)][lang], { address: input.address }),
    next >= 0 ? (FOLLOW_UPS[next]?.[lang] ?? "") : "",
  ];
  return {
    reply: voiced(parts.filter(Boolean).join(" "), persona),
    asked: next >= 0 ? [...done, next] : done,
  };
}
