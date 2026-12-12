import type { Lang } from "./i18n";
import type { VisitPlace } from "./places";

export type TouristPlace = VisitPlace & {
  localSafety?: Record<Lang, string[]>;
  localAccess?: Record<Lang, string>;
};

const text = (en: string, ta: string, hi: string, kn: string): Record<Lang, string> => ({ en, ta, hi, kn });
const risks = (en: string[], ta: string[], hi: string[], kn: string[]): Record<Lang, string[]> => ({ en, ta, hi, kn });

/** Additional spoken landmarks. Coordinates marked approximate are route starting points, not surveyed entrances. */
export const EXTRA_TOURIST_PLACES: TouristPlace[] = [
  {
    id: "guide_isha", name: "Isha Yoga Center", area: "Velliangiri Foothills, Coimbatore", lat: 10.9725, lng: 76.7405, approximate: false,
    timings: "6:00 AM - 8:00 PM", quiet: "Weekday mornings", travel: "About 30 km west; taxi, bus and shuttle options are available.",
    risks: ["Long walks and midday heat", "Large crowds on festival days"], lowLight: "medium", food: [],
    aliases: ["isha", "isha yoga", "yasha", "eesha", "aisha", "issa", "adiyogi", "adi yogi", "ஈஷா", "இஷா", "ईशा", "आदियोगी", "ಈಶಾ", "ಆದಿಯೋಗಿ"],
    localSafety: risks(
      ["Long walks and heat: ask about the battery car or bullock cart", "Festival crowds can be heavy; carry water and rest often"],
      ["நீண்ட நடை மற்றும் வெயில்: மின்வண்டி அல்லது மாட்டுவண்டி வசதியைக் கேளுங்கள்", "பண்டிகை நாட்களில் கூட்டம் அதிகம்; தண்ணீர் எடுத்துச் சென்று அடிக்கடி ஓய்வெடுங்கள்"],
      ["लंबा चलना और गर्मी: बैटरी कार या बैलगाड़ी की सुविधा पूछें", "त्योहारों पर भीड़ अधिक होती है; पानी साथ रखें और बार-बार आराम करें"],
      ["ದೀರ್ಘ ನಡಿಗೆ ಮತ್ತು ಬಿಸಿಲು: ಬ್ಯಾಟರಿ ವಾಹನ ಅಥವಾ ಎತ್ತಿನ ಗಾಡಿ ಸೌಕರ್ಯ ಕೇಳಿ", "ಹಬ್ಬದ ದಿನಗಳಲ್ಲಿ ಜನಸಂದಣಿ ಹೆಚ್ಚು; ನೀರು ತೆಗೆದುಕೊಂಡು ಆಗಾಗ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ"],
    ),
    localAccess: text("Wheelchair assistance is available on request; seating and restrooms are near the main visitor area.", "கோரினால் சக்கர நாற்காலி உதவி கிடைக்கும்; முக்கிய பார்வையாளர் பகுதியில் இருக்கை மற்றும் கழிப்பறைகள் உள்ளன.", "अनुरोध पर व्हीलचेयर सहायता उपलब्ध है; मुख्य आगंतुक क्षेत्र में बैठने की जगह और शौचालय हैं।", "ಕೋರಿದರೆ ವೀಲ್‌ಚೇರ್ ಸಹಾಯ ಲಭ್ಯ; ಮುಖ್ಯ ಸಂದರ್ಶಕರ ಪ್ರದೇಶದಲ್ಲಿ ಆಸನ ಮತ್ತು ಶೌಚಾಲಯಗಳಿವೆ."),
  },
  {
    id: "guide_marudhamalai", name: "Marudhamalai Temple", area: "Marudhamalai, Coimbatore", lat: 11.0463, lng: 76.8517, approximate: false,
    timings: "6:00 AM - 1:00 PM & 4:00 PM - 8:30 PM", quiet: "Weekday mornings", travel: "Hill temple west of the city; buses and vehicles reach the upper area.",
    risks: ["Steep steps and uphill walking", "Weekend and festival crowds"], lowLight: "medium", food: [],
    aliases: ["marudhamalai", "marudamala", "maruda", "marudamalai", "maruthamalai", "மருதமலை", "मरुदमलै", "मरुधमलाई", "ಮರುಧಮಲೈ"],
    localSafety: risks(
      ["Steep stairs and a climb: use a vehicle or temple bus instead of walking uphill", "Hold rails in crowds and avoid late-evening visits"],
      ["செங்குத்தான படிகள் மற்றும் ஏற்றம்: மேலே நடந்து செல்லாமல் வாகனம் அல்லது கோவில் பேருந்தைப் பயன்படுத்துங்கள்", "கூட்டத்தில் கைப்பிடிகளைப் பிடியுங்கள்; இரவில் செல்ல வேண்டாம்"],
      ["खड़ी सीढ़ियाँ और चढ़ाई: ऊपर पैदल जाने के बजाय वाहन या मंदिर बस लें", "भीड़ में रेलिंग पकड़ें और देर शाम जाने से बचें"],
      ["ಏರಿಳಿತದ ಮೆಟ್ಟಿಲುಗಳು ಮತ್ತು ಏರಿಕೆ: ಮೇಲಕ್ಕೆ ನಡೆಯದೆ ವಾಹನ ಅಥವಾ ದೇವಸ್ಥಾನದ ಬಸ್ಸನ್ನು ಬಳಸಿ", "ಜನಸಂದಣಿಯಲ್ಲಿ ರೈಲಿಂಗ್ ಹಿಡಿಯಿರಿ ಮತ್ತು ತಡ ಸಂಜೆ ಹೋಗಬೇಡಿ"],
    ),
    localAccess: text("Vehicle access reduces the climb; wheelchair access beyond the upper drop-off is limited.", "வாகன வசதி ஏற்றத்தைக் குறைக்கும்; மேல் இறங்குமிடத்திற்கு அப்பால் சக்கர நாற்காலி வசதி குறைவு.", "वाहन से चढ़ाई कम होती है; ऊपरी उतरने की जगह के आगे व्हीलचेयर सुविधा सीमित है।", "ವಾಹನ ಸೌಕರ್ಯ ಏರಿಕೆಯನ್ನು ಕಡಿಮೆ ಮಾಡುತ್ತದೆ; ಮೇಲಿನ ಇಳಿಸುವ ಸ್ಥಳದ ನಂತರ ವೀಲ್‌ಚೇರ್ ಸೌಕರ್ಯ ಸೀಮಿತ."),
  },
  {
    id: "guide_voc", name: "VOC Park", area: "Central Coimbatore", lat: 11.0022, lng: 76.9703, approximate: false,
    timings: "10:00 AM - 7:30 PM", quiet: "Weekday mornings", travel: "Central city park with easy auto and cab access.",
    risks: ["Uneven paths", "Evening crowds and nearby traffic"], lowLight: "medium", food: [],
    aliases: ["voc", "v o c", "vo see", "voc park", "விஓசி", "வோசி", "वीओसी", "ವಿಒಸಿ"],
    localSafety: risks(["Watch uneven paths and steps", "Evenings are crowded; use the main gate and avoid road crossings alone"], ["சமமற்ற பாதைகள் மற்றும் படிகளில் கவனம் செலுத்துங்கள்", "மாலையில் கூட்டம் அதிகம்; முக்கிய வாசலைப் பயன்படுத்தி தனியாக சாலை கடக்க வேண்டாம்"], ["ऊबड़-खाबड़ रास्तों और सीढ़ियों से सावधान रहें", "शाम को भीड़ होती है; मुख्य गेट से जाएँ और अकेले सड़क पार न करें"], ["ಅಸಮ ದಾರಿಗಳು ಮತ್ತು ಮೆಟ್ಟಿಲುಗಳ ಬಗ್ಗೆ ಎಚ್ಚರಿಕೆಯಿರಿ", "ಸಂಜೆ ಜನಸಂದಣಿ ಹೆಚ್ಚು; ಮುಖ್ಯ ದ್ವಾರ ಬಳಸಿ ಮತ್ತು ಏಕಾಂಗಿಯಾಗಿ ರಸ್ತೆ ದಾಟಬೇಡಿ"]),
    localAccess: text("Ground-level entry, benches and public restrooms are available; some internal paths are uneven.", "தரைமட்ட நுழைவு, இருக்கைகள் மற்றும் பொதுக் கழிப்பறைகள் உள்ளன; சில உள் பாதைகள் சமமாக இல்லை.", "भूतल प्रवेश, बेंच और सार्वजनिक शौचालय हैं; कुछ भीतरी रास्ते ऊबड़-खाबड़ हैं।", "ನೆಲಮಟ್ಟದ ಪ್ರವೇಶ, ಬೆಂಚುಗಳು ಮತ್ತು ಸಾರ್ವಜನಿಕ ಶೌಚಾಲಯಗಳಿವೆ; ಕೆಲವು ಒಳ ದಾರಿಗಳು ಅಸಮವಾಗಿವೆ."),
  },
  {
    id: "guide_siruvani", name: "Siruvani Waterfalls", area: "Siruvani Forest, Coimbatore", lat: 10.932, lng: 76.654, approximate: true,
    timings: "10:00 AM - 3:00 PM (forest and weather rules apply)", quiet: "Weekday mornings", travel: "Forest approach west of Coimbatore; permits and a walk are required.",
    risks: ["Slippery rocks and changing water flow", "Forest road and weak mobile signal"], lowLight: "high", food: [],
    aliases: ["siruvani", "sirvani", "siruvani waterfalls", "சிறுவாணி", "सिरुवानी", "ಸಿರುವಾಣಿ"],
    localSafety: risks(["Rocks are slippery and water can rise suddenly; stay behind barriers", "Travel only in daylight with family and follow forest staff instructions"], ["பாறைகள் வழுக்கும்; நீரோட்டம் திடீரென அதிகரிக்கலாம், தடுப்புகளுக்கு பின்னால் இருங்கள்", "பகலில் குடும்பத்துடன் மட்டும் சென்று வன ஊழியர்களின் வழிமுறைகளைப் பின்பற்றுங்கள்"], ["चट्टानें फिसलन भरी हैं और पानी अचानक बढ़ सकता है; रेलिंग के पीछे रहें", "केवल दिन में परिवार के साथ जाएँ और वन कर्मियों के निर्देश मानें"], ["ಬಂಡೆಗಳು ಜಾರುತ್ತವೆ ಮತ್ತು ನೀರು ಇದ್ದಕ್ಕಿದ್ದಂತೆ ಹೆಚ್ಚಾಗಬಹುದು; ತಡೆಗೋಡೆಗಳ ಹಿಂದೆ ಇರಿ", "ಹಗಲಿನಲ್ಲಿ ಕುಟುಂಬದೊಂದಿಗೆ ಮಾತ್ರ ಹೋಗಿ ಮತ್ತು ಅರಣ್ಯ ಸಿಬ್ಬಂದಿಯ ಸೂಚನೆಗಳನ್ನು ಪಾಲಿಸಿ"]),
    localAccess: text("The trail is not wheelchair friendly; seating and restrooms are limited near the forest checkpoint.", "பாதை சக்கர நாற்காலிக்கு ஏற்றதல்ல; வன சோதனைச் சாவடி அருகே இருக்கை மற்றும் கழிப்பறை வசதி குறைவு.", "रास्ता व्हीलचेयर के लिए उपयुक्त नहीं है; वन चौकी के पास बैठने और शौचालय की सुविधा सीमित है।", "ದಾರಿ ವೀಲ್‌ಚೇರ್‌ಗೆ ಸೂಕ್ತವಲ್ಲ; ಅರಣ್ಯ ಚೆಕ್‌ಪೋಸ್ಟ್ ಬಳಿ ಆಸನ ಮತ್ತು ಶೌಚಾಲಯ ಸೌಕರ್ಯ ಸೀಮಿತ."),
  },
  {
    id: "guide_racecourse", name: "Race Course Walking Track", area: "Race Course, Coimbatore", lat: 10.9995, lng: 76.9775, approximate: false,
    timings: "5:00 AM - 9:00 AM & 4:00 PM - 8:00 PM", quiet: "Early weekday mornings", travel: "Central walking circuit, easy to reach by auto or cab.",
    risks: ["Long walking loop", "Road crossings and warm afternoons"], lowLight: "medium", food: [],
    aliases: ["race course", "racecourse", "race course walking track", "ரேஸ் கோர்ஸ்", "रेस कोर्स", "ರೇಸ್ ಕೋರ್ಸ್"],
    localSafety: risks(["The full loop is long; choose a shorter walk and use benches", "Cross only at marked junctions and avoid hot afternoons"], ["முழு சுற்றும் நீளமானது; குறுகிய நடையைத் தேர்ந்தெடுத்து இருக்கைகளைப் பயன்படுத்துங்கள்", "குறிப்பிட்ட சந்திப்புகளில் மட்டும் கடந்து வெப்பமான மதியத்தைத் தவிருங்கள்"], ["पूरा चक्कर लंबा है; छोटा रास्ता चुनें और बेंच का उपयोग करें", "केवल चिह्नित चौराहों पर सड़क पार करें और गरम दोपहर से बचें"], ["ಪೂರ್ಣ ಸುತ್ತು ಉದ್ದವಾಗಿದೆ; ಚಿಕ್ಕ ನಡಿಗೆ ಆರಿಸಿ ಮತ್ತು ಬೆಂಚುಗಳನ್ನು ಬಳಸಿ", "ಗುರುತಿಸಿದ ಜಂಕ್ಷನ್‌ಗಳಲ್ಲಿ ಮಾತ್ರ ದಾಟಿ ಮತ್ತು ಬಿಸಿಲಿನ ಮಧ್ಯಾಹ್ನವನ್ನು ತಪ್ಪಿಸಿ"]),
    localAccess: text("Mostly ground-level with benches; restroom availability varies by gate.", "பெரும்பாலும் தரைமட்டம், இருக்கைகள் உள்ளன; கழிப்பறை வசதி வாசலைப் பொறுத்தது.", "अधिकतर भूतल और बेंच उपलब्ध हैं; शौचालय गेट के अनुसार बदलते हैं।", "ಹೆಚ್ಚಾಗಿ ನೆಲಮಟ್ಟ ಮತ್ತು ಬೆಂಚುಗಳಿವೆ; ಶೌಚಾಲಯ ಸೌಕರ್ಯ ದ್ವಾರವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ."),
  },
  {
    id: "guide_brookefields", name: "Brookefields Mall", area: "Brookefields, Coimbatore", lat: 11.001, lng: 76.9739, approximate: false,
    timings: "10:00 AM - 10:00 PM", quiet: "Weekday mornings", travel: "Central mall with lift, cab and auto access.",
    risks: ["Weekend crowds", "Escalators and busy parking areas"], lowLight: "low", food: [],
    aliases: ["brookefields", "brookfield", "brooks", "brookefields mall", "புரூக்ஃபீல்ட்ஸ்", "ब्रूकफील्ड्स", "ಬ್ರೂಕ್‌ಫೀಲ್ಡ್ಸ್"],
    localSafety: risks(["Use lifts rather than escalators", "Weekends are crowded; arrange a clear meeting point at the main entrance"], ["படிக்கட்டுகளுக்கு பதிலாக லிஃப்டைப் பயன்படுத்துங்கள்", "வார இறுதிகளில் கூட்டம் அதிகம்; முக்கிய நுழைவில் சந்திக்கும் இடத்தை முன்கூட்டியே தீர்மானியுங்கள்"], ["एस्केलेटर के बजाय लिफ्ट लें", "सप्ताहांत में भीड़ होती है; मुख्य प्रवेश पर मिलने की जगह पहले तय करें"], ["ಎಸ್ಕಲೇಟರ್ ಬದಲು ಲಿಫ್ಟ್ ಬಳಸಿ", "ವಾರಾಂತ್ಯದಲ್ಲಿ ಜನಸಂದಣಿ ಹೆಚ್ಚು; ಮುಖ್ಯ ಪ್ರವೇಶದಲ್ಲಿ ಭೇಟಿಯಾಗುವ ಸ್ಥಳವನ್ನು ಮೊದಲೇ ನಿರ್ಧರಿಸಿ"]),
    localAccess: text("Step-free entrances, lifts, accessible restrooms and seating are available on multiple floors.", "படிகளற்ற நுழைவுகள், லிஃப்ட், அணுகக்கூடிய கழிப்பறைகள் மற்றும் பல தளங்களில் இருக்கைகள் உள்ளன.", "बिना सीढ़ी वाले प्रवेश, लिफ्ट, सुलभ शौचालय और कई मंजिलों पर बैठने की जगह हैं।", "ಹಂತವಿಲ್ಲದ ಪ್ರವೇಶ, ಲಿಫ್ಟ್, ಸುಲಭ ಶೌಚಾಲಯ ಮತ್ತು ಹಲವು ಮಹಡಿಗಳಲ್ಲಿ ಆಸನಗಳಿವೆ."),
  },
  {
    id: "guide_gedee", name: "Gedee Car Museum", area: "Avinashi Road, Coimbatore", lat: 10.9846, lng: 77.0027, approximate: true,
    timings: "9:00 AM - 5:00 PM (check holiday closures)", quiet: "Weekday mornings", travel: "Museum on Avinashi Road; cab or auto is easiest.",
    risks: ["Standing for long periods", "Road traffic at the entrance"], lowLight: "low", food: [],
    aliases: ["gedee", "g d", "gd", "gedee car museum", "ஜீடி கார்", "जीडी कार", "ಜಿಡಿ ಕಾರ್"],
    localSafety: risks(["Expect long standing periods; ask for a chair during the visit", "Use the designated entrance away from moving traffic"], ["நீண்ட நேரம் நிற்க வேண்டியிருக்கலாம்; வருகையின் போது நாற்காலி கேளுங்கள்", "வாகனங்கள் செல்லும் இடத்திலிருந்து விலகி நியமித்த நுழைவைப் பயன்படுத்துங்கள்"], ["लंबे समय तक खड़े रहना पड़ सकता है; कुर्सी माँगें", "चलते वाहनों से दूर निर्धारित प्रवेश का उपयोग करें"], ["ಸುದೀರ್ಘ ಸಮಯ ನಿಲ್ಲಬೇಕಾಗಬಹುದು; ಕುರ್ಚಿ ಕೇಳಿ", "ಸಂಚಾರದಿಂದ ದೂರವಿರುವ ನಿಗದಿತ ಪ್ರವೇಶವನ್ನು ಬಳಸಿ"]),
    localAccess: text("Ground-floor displays and seating are available; confirm wheelchair access before arrival.", "தரைத்தள காட்சிகள் மற்றும் இருக்கைகள் உள்ளன; வருவதற்கு முன் சக்கர நாற்காலி வசதியை உறுதி செய்யுங்கள்.", "भूतल प्रदर्शन और बैठने की जगह हैं; आने से पहले व्हीलचेयर सुविधा की पुष्टि करें।", "ನೆಲಮಹಡಿ ಪ್ರದರ್ಶನ ಮತ್ತು ಆಸನಗಳಿವೆ; ಬರುವ ಮೊದಲು ವೀಲ್‌ಚೇರ್ ಸೌಕರ್ಯ ಖಚಿತಪಡಿಸಿ."),
  },
  {
    id: "guide_blackthunder", name: "Black Thunder", area: "Mettupalayam Road, Tamil Nadu", lat: 11.299, lng: 76.879, approximate: true,
    timings: "10:00 AM - 5:30 PM", quiet: "Non-holiday weekday mornings", travel: "Towards Mettupalayam; cab or car is recommended.",
    risks: ["Slippery wet surfaces", "Ride height and health restrictions", "Holiday crowds"], lowLight: "medium", food: [],
    aliases: ["black thunder", "blackthunder", "பிளாக் தண்டர்", "ब्लैक थंडर", "ಬ್ಲ್ಯಾಕ್ ಥಂಡರ್"],
    localSafety: risks(["Wet paths are slippery; use handrails and non-slip footwear", "Check age, height and health restrictions before each ride", "Avoid crowded holidays and keep a resting meeting point"], ["ஈரமான பாதைகள் வழுக்கும்; கைப்பிடிகளைப் பிடித்து வழுக்காத காலணிகளை அணியுங்கள்", "ஒவ்வொரு சவாரிக்கும் வயது, உயரம் மற்றும் உடல்நல கட்டுப்பாடுகளைச் சரிபாருங்கள்", "கூட்டமான விடுமுறைகளைத் தவிர்த்து ஓய்வெடுக்கும் சந்திப்பிடத்தை தீர்மானியுங்கள்"], ["गीले रास्ते फिसलन भरे हैं; रेलिंग और फिसलन रोकने वाले जूते इस्तेमाल करें", "हर सवारी से पहले उम्र, लंबाई और स्वास्थ्य सीमाएँ जाँचें", "भीड़ वाली छुट्टियों से बचें और आराम के लिए मिलने की जगह तय करें"], ["ಒದ್ದೆಯಾದ ದಾರಿಗಳು ಜಾರುತ್ತವೆ; ರೈಲಿಂಗ್ ಮತ್ತು ಜಾರದ ಚಪ್ಪಲಿಗಳನ್ನು ಬಳಸಿ", "ಪ್ರತಿ ಸವಾರಿಗೂ ಮೊದಲು ವಯಸ್ಸು, ಎತ್ತರ ಮತ್ತು ಆರೋಗ್ಯ ನಿರ್ಬಂಧಗಳನ್ನು ಪರಿಶೀಲಿಸಿ", "ಜನಸಂದಣಿಯಿರುವ ರಜೆಗಳನ್ನು ತಪ್ಪಿಸಿ ಮತ್ತು ವಿಶ್ರಾಂತಿಗೆ ಭೇಟಿಯಾಗುವ ಸ್ಥಳ ನಿರ್ಧರಿಸಿ"]),
    localAccess: text("Ground-level food and seating areas are available; many rides and wet zones are not wheelchair accessible.", "தரைமட்ட உணவு மற்றும் இருக்கை பகுதிகள் உள்ளன; பல சவாரிகள் மற்றும் ஈரமான பகுதிகள் சக்கர நாற்காலிக்கு ஏற்றதல்ல.", "भूतल पर खाने और बैठने की जगह हैं; कई सवारियाँ और गीले क्षेत्र व्हीलचेयर के लिए उपयुक्त नहीं हैं।", "ನೆಲಮಟ್ಟದ ಊಟ ಮತ್ತು ಆಸನ ಪ್ರದೇಶಗಳಿವೆ; ಹಲವು ಸವಾರಿಗಳು ಮತ್ತು ಒದ್ದೆ ಪ್ರದೇಶಗಳು ವೀಲ್‌ಚೇರ್‌ಗೆ ಸೂಕ್ತವಲ್ಲ."),
  },
  {
    id: "guide_valparai", name: "Valparai", area: "Anamalai Hills, Tamil Nadu", lat: 10.327, lng: 76.955, approximate: false,
    timings: "Daylight travel recommended", quiet: "Weekdays outside holiday seasons", travel: "Hill destination via Pollachi with a long ghat road.",
    risks: ["Long winding ghat road", "Wildlife crossings", "Limited mobile signal"], lowLight: "high", food: [],
    aliases: ["valparai", "valparai hills", "வால்பாறை", "वालपाराई", "ವಾಲ್ಪಾರೈ"],
    localSafety: risks(["The long ghat road has sharp bends; travel only in daylight with an experienced driver", "Do not stop near wildlife and carry water and regular medicines"], ["நீண்ட மலைப்பாதையில் கடும் வளைவுகள் உள்ளன; பகலில் அனுபவமிக்க ஓட்டுநருடன் மட்டும் பயணம் செய்யுங்கள்", "வனவிலங்குகள் அருகே நிற்க வேண்டாம்; தண்ணீர் மற்றும் வழக்கமான மருந்துகளை எடுத்துச் செல்லுங்கள்"], ["लंबी पहाड़ी सड़क पर तेज मोड़ हैं; केवल दिन में अनुभवी ड्राइवर के साथ जाएँ", "जानवरों के पास न रुकें; पानी और नियमित दवाएँ साथ रखें"], ["ಉದ್ದದ ಘಟ್ಟ ರಸ್ತೆಯಲ್ಲಿ ತೀವ್ರ ತಿರುವುಗಳಿವೆ; ಹಗಲಿನಲ್ಲಿ ಅನುಭವಿ ಚಾಲಕರೊಂದಿಗೆ ಮಾತ್ರ ಪ್ರಯಾಣಿಸಿ", "ವನ್ಯಜೀವಿಗಳ ಬಳಿ ನಿಲ್ಲಬೇಡಿ; ನೀರು ಮತ್ತು ನಿಯಮಿತ ಔಷಧಿಗಳನ್ನು ತೆಗೆದುಕೊಂಡು ಹೋಗಿ"]),
    localAccess: text("Viewpoints vary; choose vehicle-side stops with level ground, seating and confirmed restrooms.", "பார்வை இடங்கள் மாறுபடும்; சமமான தரை, இருக்கை மற்றும் உறுதி செய்யப்பட்ட கழிப்பறைகள் உள்ள வாகனம் நிறுத்தும் இடங்களைத் தேர்ந்தெடுங்கள்.", "दृश्य स्थल अलग-अलग हैं; समतल जमीन, बैठने की जगह और पक्के शौचालय वाले वाहन-निकट ठहराव चुनें।", "ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳು ಬೇರೆಬೇರೆ; ಸಮತಟ್ಟು ನೆಲ, ಆಸನ ಮತ್ತು ಖಚಿತ ಶೌಚಾಲಯಗಳಿರುವ ವಾಹನದ ಹತ್ತಿರದ ನಿಲುಗಡೆಗಳನ್ನು ಆರಿಸಿ."),
  },
  {
    id: "guide_ooty", name: "Ooty", area: "Nilgiris, Tamil Nadu", lat: 11.4102, lng: 76.695, approximate: false,
    timings: "Daylight sightseeing recommended", quiet: "Weekdays outside summer holidays", travel: "Hill station reached by a long ghat road from Mettupalayam.",
    risks: ["Long ghat journey", "Cold weather and crowds", "Slopes at viewpoints"], lowLight: "high", food: [],
    aliases: ["ooty", "ooti", "udhagamandalam", "ஊட்டி", "ऊटी", "ಊಟಿ"],
    localSafety: risks(["Use an experienced driver on the ghat road and avoid night travel", "Carry warm clothing and choose less crowded weekday hours", "Use railings at sloping viewpoints"], ["மலைப்பாதையில் அனுபவமிக்க ஓட்டுநரைப் பயன்படுத்தி இரவு பயணத்தைத் தவிருங்கள்", "குளிர் ஆடைகளை எடுத்துக் கூட்டம் குறைந்த வார நாள் நேரத்தைத் தேர்வு செய்யுங்கள்", "சாய்வான பார்வை இடங்களில் கைப்பிடிகளைப் பயன்படுத்துங்கள்"], ["घाट सड़क पर अनुभवी ड्राइवर लें और रात की यात्रा से बचें", "गरम कपड़े रखें और कम भीड़ वाले सप्ताह के दिन चुनें", "ढलान वाले दृश्य स्थलों पर रेलिंग पकड़ें"], ["ಘಟ್ಟ ರಸ್ತೆಯಲ್ಲಿ ಅನುಭವಿ ಚಾಲಕರನ್ನು ಬಳಸಿ ಮತ್ತು ರಾತ್ರಿ ಪ್ರಯಾಣವನ್ನು ತಪ್ಪಿಸಿ", "ಬಿಸಿ ಉಡುಪುಗಳನ್ನು ತೆಗೆದುಕೊಂಡು ಕಡಿಮೆ ಜನಸಂದಣಿಯಿರುವ ವಾರದ ಸಮಯವನ್ನು ಆರಿಸಿ", "ಇಳಿಜಾರು ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳಲ್ಲಿ ರೈಲಿಂಗ್ ಬಳಸಿ"]),
    localAccess: text("Accessibility varies; prefer vehicle-side viewpoints and hotels with ground-floor rooms and lifts.", "வசதிகள் இடத்தைப் பொறுத்தது; வாகனம் அருகிலுள்ள பார்வை இடங்களையும் தரைத்தள அறைகள் மற்றும் லிஃப்ட் உள்ள விடுதிகளையும் தேர்வு செய்யுங்கள்.", "सुविधाएँ जगह के अनुसार बदलती हैं; वाहन के पास वाले दृश्य स्थल और भूतल कमरे व लिफ्ट वाले होटल चुनें।", "ಸೌಕರ್ಯಗಳು ಸ್ಥಳವನ್ನು ಅವಲಂಬಿಸಿವೆ; ವಾಹನದ ಹತ್ತಿರದ ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳು ಮತ್ತು ನೆಲಮಹಡಿ ಕೊಠಡಿ ಹಾಗೂ ಲಿಫ್ಟ್ ಇರುವ ಹೋಟೆಲ್‌ಗಳನ್ನು ಆರಿಸಿ."),
  },
  {
    id: "guide_coonoor", name: "Coonoor", area: "Nilgiris, Tamil Nadu", lat: 11.353, lng: 76.7955, approximate: false,
    timings: "Daylight sightseeing recommended", quiet: "Weekday mornings", travel: "Nilgiri hill town beyond Mettupalayam; road and toy-train options.",
    risks: ["Ghat road bends", "Steep paths at gardens and viewpoints", "Rain and low visibility"], lowLight: "high", food: [],
    aliases: ["coonoor", "conoor", "coonur", "குன்னூர்", "कुनूर", "ಕುನ್ನೂರು"],
    localSafety: risks(["Travel the ghat road in daylight and expect sharp bends", "Gardens and viewpoints have steep, sometimes wet paths; use railings", "Avoid viewpoints in heavy rain or fog"], ["மலைப்பாதையில் பகலில் பயணம் செய்யுங்கள்; கடும் வளைவுகள் இருக்கும்", "பூங்காக்கள் மற்றும் பார்வை இடங்களில் செங்குத்தான, சிலசமயம் ஈரமான பாதைகள் உள்ளன; கைப்பிடிகளைப் பயன்படுத்துங்கள்", "கனமழை அல்லது மூடுபனியில் பார்வை இடங்களைத் தவிருங்கள்"], ["घाट सड़क पर दिन में यात्रा करें और तेज मोड़ों से सावधान रहें", "बगीचों और दृश्य स्थलों पर खड़ी, कभी गीली पगडंडियाँ हैं; रेलिंग पकड़ें", "तेज बारिश या कोहरे में दृश्य स्थलों से बचें"], ["ಘಟ್ಟ ರಸ್ತೆಯಲ್ಲಿ ಹಗಲಿನಲ್ಲಿ ಪ್ರಯಾಣಿಸಿ ಮತ್ತು ತೀವ್ರ ತಿರುವುಗಳ ಬಗ್ಗೆ ಎಚ್ಚರಿಕೆಯಿರಿ", "ಉದ್ಯಾನ ಮತ್ತು ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳಲ್ಲಿ ಏರಿಳಿತದ, ಕೆಲವೊಮ್ಮೆ ಒದ್ದೆಯಾದ ದಾರಿಗಳಿವೆ; ರೈಲಿಂಗ್ ಬಳಸಿ", "ಭಾರೀ ಮಳೆ ಅಥವಾ ಮಂಜಿನಲ್ಲಿ ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳನ್ನು ತಪ್ಪಿಸಿ"]),
    localAccess: text("Choose vehicle-side viewpoints and confirmed ground-level cafés; many garden paths are not wheelchair friendly.", "வாகனம் அருகிலுள்ள பார்வை இடங்களையும் தரைமட்டம் உறுதி செய்யப்பட்ட உணவகங்களையும் தேர்வு செய்யுங்கள்; பல பூங்கா பாதைகள் சக்கர நாற்காலிக்கு ஏற்றதல்ல.", "वाहन के पास वाले दृश्य स्थल और भूतल की पुष्टि वाले कैफे चुनें; कई बगीचों के रास्ते व्हीलचेयर के लिए उपयुक्त नहीं हैं।", "ವಾಹನದ ಹತ್ತಿರದ ವೀಕ್ಷಣಾ ಸ್ಥಳಗಳು ಮತ್ತು ನೆಲಮಟ್ಟದ ಕ್ಯಾಫೆಗಳನ್ನು ಆರಿಸಿ; ಹಲವು ಉದ್ಯಾನ ದಾರಿಗಳು ವೀಲ್‌ಚೇರ್‌ಗೆ ಸೂಕ್ತವಲ್ಲ."),
  },
];
