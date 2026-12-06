// Shared general health issues (English + Marathi) and doctor quick options

export const COMMON_HEALTH_ISSUES = [
  'Fever (ताप)',
  'Cold & Cough (सर्दी व खोकला)',
  'High BP (रक्तदाब / बी.पी.)',
  'Sugar / Diabetes (मधुमेह / शुगर)',
  'Body / Joint Pain (अंगदुखी / सांधेदुखी)',
  'Back / Waist Pain (कंबरदुखी)',
  'Knee Pain (गुडघेदुखी)',
  'Headache / Migraine (डोकेदुखी)',
  'Acidity / Gas (अॅसिडिटी / गॅस)',
  'Stomach Pain (पोटदुखी)',
  'Vomiting / Loose Motion (उलटी / जुलाब)',
  'Chest Pain / Breathing (छातीत दुखणे / दम लागणे)',
  'Eye Checkup (डोळ्यांची तपासणी)',
  'Ear / Throat Pain (कान / घसा दुखणे)',
  'Tooth / Dental Pain (दातदुखी)',
  'Skin Allergy / Itching (त्वचारोग / खाज)',
  'Weakness / Dizziness (अशक्तपणा / चक्कर)',
  'Wound / Injury (जखम / दुखापत)',
  'Urinary Problem (लघवीचा त्रास)',
  'Women Health (महिला आरोग्य तपासणी)',
  'Child Checkup (लहान मुलांची तपासणी)',
  'General Checkup (सर्वसाधारण तपासणी)',
];

export const DOCTOR_DIAGNOSES = [
  'Viral Fever',
  'URTI / Cold & Cough',
  'Hypertension (High BP)',
  'Hypotension (Low BP)',
  'Type 2 Diabetes (Sugar)',
  'Osteoarthritis / Joint Pain',
  'Low Backache / Sciatica',
  'Acidity / Gastritis',
  'Acute Gastroenteritis',
  'Migraine / Tension Headache',
  'Allergy / Dermatitis / Fungal',
  'Anemia / General Weakness',
  'Vertigo / Dizziness',
  'Asthma / Bronchitis',
  'Conjunctivitis / Eye Strain',
  'ENT / Ear or Throat Infection',
  'Dental Caries / Toothache',
  'Urinary Tract Infection (UTI)',
  'Minor Wound / Dressing',
  'Normal / General Checkup',
];

export const DOCTOR_MEDICINES = [
  'Tab. Paracetamol 500mg (1-0-1 x 3 days)',
  'Tab. Cetirizine 10mg (0-0-1 x 5 days)',
  'Tab. Pantoprazole 40mg (1-0-0 empty stomach x 5 days)',
  'ORS Powder (1 packet in 1L water)',
  'Tab. Vitamin B-Complex (0-1-0 x 10 days)',
  'Tab. Calcium + D3 (0-1-0 x 15 days)',
  'Tab. Iron + Folic Acid (0-1-0 x 15 days)',
  'Tab. Ibuprofen 400mg (1-0-1 after food x 3 days)',
  'Syrup Cough Expectorant (10ml x 3 times)',
  'Tab. Azithromycin 500mg (1-0-0 x 3 days)',
  'Pain Relief Gel (Apply twice daily)',
  'Anti-Fungal / Soothing Cream (Apply twice daily)',
  'Lubricating Eye Drops (1-2 drops x 3 times)',
];

export function toggleCommaTag(currentValue, tag) {
  if (!currentValue || !currentValue.trim()) return tag;
  const parts = currentValue
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const exists = parts.some((p) => p.toLowerCase() === tag.toLowerCase());
  if (exists) {
    return parts.filter((p) => p.toLowerCase() !== tag.toLowerCase()).join(', ');
  }
  return [...parts, tag].join(', ');
}

export function isTagSelected(currentValue, tag) {
  if (!currentValue) return false;
  return currentValue
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
    .includes(tag.toLowerCase());
}

// Strips dosage schedules and duration phrases (e.g. "(1-0-1 x 3 days)", "for 5 days") for clean PDF output
export function formatMedicineNamesOnly(rawMedicine) {
  if (!rawMedicine || !String(rawMedicine).trim()) return '-';

  const lines = String(rawMedicine)
    .split(/\r?\n|,(?![^(]*\))/)
    .map((item) => {
      let cleaned = item
        .replace(/\([^)]*\)/g, '') // remove anything in parentheses like (1-0-1 x 3 days)
        .replace(/(?:\bfor\s+|\bx\s*|×\s*)?\b\d+\s*(?:day|days|week|weeks|month|months|hrs?|hours?)\b/gi, '')
        .replace(/(?:\bx\s*|×\s*)?\b[01]-[01]-[01]\b/g, '')
        .replace(/\b(?:once|twice|thrice)\s+daily\b/gi, '')
        .replace(/\b(?:before|after|empty)\s+(?:food|meal|meals|stomach)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/^[\s,\-–—•]+|[\s,\-–—•]+$/g, '')
        .trim();
      return cleaned;
    })
    .filter(Boolean);

  return lines.length > 0 ? lines.join('\n') : '-';
}
