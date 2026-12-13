import type { Subject } from '../types.js';

// Labels, categories and sequence transcribed from the uploaded Rekap sheets.
// Contains curriculum metadata only; student identities stay out of the client bundle.
const curricula:Record<string,Subject[]>={
  "1": [
    {
      "id": "tamrin_lughoh",
      "order": 1,
      "nameId": "Tamrin Lughoh",
      "nameAr": "تمرين اللّغة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "mutholaah",
      "order": 2,
      "nameId": "Mutholaah",
      "nameAr": "المطالعة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "aqidah",
      "order": 3,
      "nameId": "Aqidah",
      "nameAr": "العقيدة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "hadist",
      "order": 4,
      "nameId": "Hadist",
      "nameAr": "الحديث",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "fiqih",
      "order": 5,
      "nameId": "Fiqih",
      "nameAr": "الفقه",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "tarikh_islam",
      "order": 6,
      "nameId": "Tarikh Islam",
      "nameAr": "التاريخ الإسلامي",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "tajwid",
      "order": 7,
      "nameId": "Tajwid",
      "nameAr": "التّجويد",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "imla",
      "order": 8,
      "nameId": "Imla",
      "nameAr": "الإملاء",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "khot",
      "order": 9,
      "nameId": "Khot",
      "nameAr": "الخطّ",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "mahfudzot",
      "order": 10,
      "nameId": "Mahfudzot",
      "nameAr": "المحفوظات",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "pai",
      "order": 11,
      "nameId": "Pendidikan Agama Islam",
      "nameAr": "التربية الدينية الإسلامية",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "bahasa_indonesia",
      "order": 12,
      "nameId": "Bahasa Indonesia",
      "nameAr": "اللغة الإندونيسية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "bahasa_inggris",
      "order": 13,
      "nameId": "Bahasa Inggris",
      "nameAr": "اللغة الإنجليزية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "matematika",
      "order": 14,
      "nameId": "Matematika",
      "nameAr": "الرياضيات",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "ipa",
      "order": 15,
      "nameId": "Ilmu Pengetahuan Alam",
      "nameAr": "علم الطبيعة",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "ips",
      "order": 16,
      "nameId": "Ilmu Pengetahuan Sosial",
      "nameAr": "علم الإجتماع",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "pkn",
      "order": 17,
      "nameId": "Pendidikan Kewarganegaraan",
      "nameAr": "التربية الوطنية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "informatika",
      "order": 18,
      "nameId": "Informatika",
      "nameAr": "علم الحاسوب الأيليكتروني",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "pjok",
      "order": 19,
      "nameId": "Pendidikan Jasmani dan Kesehatan",
      "nameAr": "الرياضة الجسمية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "seni_budaya",
      "order": 20,
      "nameId": "Seni Budaya",
      "nameAr": "الفنون الجميلة",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "bahasa_sunda",
      "order": 21,
      "nameId": "Bahasa Sunda",
      "nameAr": "اللغة السندوية",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "bahasa_arab_lisan",
      "order": 22,
      "nameId": "Bahasa Arab Lisan",
      "nameAr": "اللغة العربية الشفهيّة",
      "category": "lisan",
      "kkm": 70
    },
    {
      "id": "bahasa_inggris_lisan",
      "order": 23,
      "nameId": "Bahasa Inggris Lisan",
      "nameAr": "اللغة الإنجليزية الشفهيّة",
      "category": "lisan",
      "kkm": 70
    },
    {
      "id": "quran_ibadah_lisan",
      "order": 24,
      "nameId": "Al-Qur'an & Ibadah Amaliyah",
      "nameAr": "القرآن والعبادة العمليّة",
      "category": "lisan",
      "kkm": 70
    }
  ],
  "2": [
    {
      "id": "tamrin_lughoh",
      "order": 1,
      "nameId": "Tamrin Lughoh",
      "nameAr": "تمرين اللّغة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "nahwu",
      "order": 2,
      "nameId": "Nahwu",
      "nameAr": "النحو",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "mutholaah",
      "order": 3,
      "nameId": "Mutholaah",
      "nameAr": "المطالعة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "aqidah",
      "order": 4,
      "nameId": "Aqidah",
      "nameAr": "العقيدة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "hadist",
      "order": 5,
      "nameId": "Hadist",
      "nameAr": "الحديث",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "fiqih",
      "order": 6,
      "nameId": "Fiqih",
      "nameAr": "الفقه",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "tarikh_islam",
      "order": 7,
      "nameId": "Tarikh Islam",
      "nameAr": "التاريخ الإسلامي",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "tajwid",
      "order": 8,
      "nameId": "Tajwid",
      "nameAr": "التّجويد",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "imla",
      "order": 9,
      "nameId": "Imla",
      "nameAr": "الإملاء",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "khot",
      "order": 10,
      "nameId": "Khot",
      "nameAr": "الحديث",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "mahfudzot",
      "order": 11,
      "nameId": "Mahfudzot",
      "nameAr": "الفقه",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "pai",
      "order": 12,
      "nameId": "Pendidikan Agama Islam",
      "nameAr": "التربية الدينية الإسلامية",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "bahasa_indonesia",
      "order": 13,
      "nameId": "Bahasa Indonesia",
      "nameAr": "اللغة الإندونيسية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "bahasa_inggris",
      "order": 14,
      "nameId": "Bahasa Inggris",
      "nameAr": "اللغة الإنجليزية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "matematika",
      "order": 15,
      "nameId": "Matematika",
      "nameAr": "الرياضيات",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "ipa",
      "order": 16,
      "nameId": "Ilmu Pengetahuan Alam",
      "nameAr": "علم الطبيعة",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "ips",
      "order": 17,
      "nameId": "Ilmu Pengetahuan Sosial",
      "nameAr": "علم الإجتماع",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "pkn",
      "order": 18,
      "nameId": "Pendidikan Kewarganegaraan",
      "nameAr": "التربية الوطنية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "informatika",
      "order": 19,
      "nameId": "Informatika",
      "nameAr": "علم الحاسوب الأيليكتروني",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "pjok",
      "order": 20,
      "nameId": "Pendidikan Jasmani dan Kesehatan",
      "nameAr": "الرياضة الجسمية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "seni_budaya",
      "order": 21,
      "nameId": "Seni Budaya",
      "nameAr": "الفنون الجميلة",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "bahasa_sunda",
      "order": 22,
      "nameId": "Bahasa Sunda",
      "nameAr": "اللغة السندوية",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "bahasa_arab_lisan",
      "order": 23,
      "nameId": "Bahasa Arab Lisan",
      "nameAr": "اللغة العربية الشفهيّة",
      "category": "lisan",
      "kkm": 70
    },
    {
      "id": "bahasa_inggris_lisan",
      "order": 24,
      "nameId": "Bahasa Inggris Lisan",
      "nameAr": "اللغة الإنجليزية الشفهيّة",
      "category": "lisan",
      "kkm": 70
    },
    {
      "id": "quran_ibadah_lisan",
      "order": 25,
      "nameId": "Al-Qur'an & Ibadah Amaliyah",
      "nameAr": "القرآن والعبادة العمليّة",
      "category": "lisan",
      "kkm": 70
    }
  ],
  "3": [
    {
      "id": "tamrin_lughoh",
      "order": 1,
      "nameId": "Tamrin Lughoh",
      "nameAr": "تمرين اللّغة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "nahwu",
      "order": 2,
      "nameId": "Nahwu",
      "nameAr": "النحو",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "shorof",
      "order": 3,
      "nameId": "Shorof",
      "nameAr": "الصرف",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "mutholaah",
      "order": 4,
      "nameId": "Muthola'ah",
      "nameAr": "المطالعة",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "insya",
      "order": 5,
      "nameId": "Insya",
      "nameAr": "الإنشاء",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "hadist",
      "order": 6,
      "nameId": "Hadist",
      "nameAr": "الحديث",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "fiqih",
      "order": 7,
      "nameId": "Fiqih",
      "nameAr": "الفقه",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "faroid",
      "order": 8,
      "nameId": "Faroid",
      "nameAr": "الفرئض",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "imla",
      "order": 9,
      "nameId": "Imla",
      "nameAr": "الإملاء",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "khot",
      "order": 10,
      "nameId": "Khot",
      "nameAr": "الخطّ",
      "category": "pondok",
      "kkm": 70
    },
    {
      "id": "pai",
      "order": 11,
      "nameId": "Pendidikan Agama Islam",
      "nameAr": "التربية الدينية الإسلامية",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "bahasa_indonesia",
      "order": 12,
      "nameId": "Bahasa Indonesia",
      "nameAr": "اللغة الإندونيسية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "bahasa_inggris",
      "order": 13,
      "nameId": "Bahasa Inggris",
      "nameAr": "اللغة الإنجليزية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "matematika",
      "order": 14,
      "nameId": "Matematika",
      "nameAr": "الرياضيات",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "ipa",
      "order": 15,
      "nameId": "Ilmu Pengetahuan Alam",
      "nameAr": "علم الطبيعة",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "ips",
      "order": 16,
      "nameId": "Ilmu Pengetahuan Sosial",
      "nameAr": "علم الإجتماع",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "pkn",
      "order": 17,
      "nameId": "Pendidikan Kewarganegaraan",
      "nameAr": "التربية الوطنية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "informatika",
      "order": 18,
      "nameId": "Informatika",
      "nameAr": "علم الحاسوب الأيليكتروني",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "pjok",
      "order": 19,
      "nameId": "Pendidikan Jasmani dan Kesehatan",
      "nameAr": "الرياضة الجسمية",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "seni_budaya",
      "order": 20,
      "nameId": "Seni Budaya",
      "nameAr": "الفنون الجميلة",
      "category": "umum",
      "kkm": 70
    },
    {
      "id": "bahasa_sunda",
      "order": 21,
      "nameId": "Bahasa Sunda",
      "nameAr": "اللغة السندوية",
      "category": "umum",
      "kkm": 75
    },
    {
      "id": "bahasa_arab_lisan",
      "order": 22,
      "nameId": "Bahasa Arab Lisan",
      "nameAr": "اللغة العربية الشفهيّة",
      "category": "lisan",
      "kkm": 70
    },
    {
      "id": "bahasa_inggris_lisan",
      "order": 23,
      "nameId": "Bahasa Inggris Lisan",
      "nameAr": "اللغة الإنجليزية الشفهيّة",
      "category": "lisan",
      "kkm": 70
    },
    {
      "id": "quran_ibadah_lisan",
      "order": 24,
      "nameId": "Al-Qur'an & Ibadah Amaliyah",
      "nameAr": "القرآن والعبادة العمليّة",
      "category": "lisan",
      "kkm": 70
    }
  ]
};

export const SMP_MUKIM_REKAP_CLASSES=["1a","1b","1c","1d","1e","1f","2a","2b","2c","2d","2e","2f","2g","3a","3b","3c","3d","3e","3f"] as const;
const classes=new Set<string>(SMP_MUKIM_REKAP_CLASSES);
export const isSmpMukimRekapClass=(classId:string)=>classes.has(classId);
export function getSmpMukimRekapSubjects(classId:string):Subject[]|undefined {
 return classes.has(classId)?curricula[classId[0]].map(subject=>({...subject})):undefined;
}
