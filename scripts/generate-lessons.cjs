const fs = require('fs');
const path = require('path');
const https = require('https');

const audioDir = path.join(__dirname, '../public/audio');

if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

const lessonsBase = [
  {
    id: 1,
    en: "Our journey to the historic city was absolutely fascinating. We stayed in a remarkable hotel near the ancient ruins and explored the narrow cobblestone streets.",
    ru: "Наше путешествие в исторический город было абсолютно захватывающим. Мы остановились в замечательном отеле недалеко от древних руин и исследовали узкие мощеные улочки.",
    uz: "Bizning tarixiy shaharga sayohatimiz mutlaqo maftunkor edi. Biz qadimiy xarobalar yaqinidagi ajoyib mehmonxonada to'xtadik va tor toshko'chalarni aylandik."
  },
  {
    id: 2,
    en: "To succeed in today's competitive job market, you need to possess a wide range of practical skills. Employers always look for candidates who show great determination.",
    ru: "Чтобы добиться успеха на современном конкурентном рынке труда, вам необходимо обладать широким спектром практических навыков. Работодатели всегда ищут кандидатов, проявляющих большую целеустремленность.",
    uz: "Bugungi raqobatbardosh mehnat bozorida muvaffaqiyatga erishish uchun siz keng ko'lamli amaliy ko'nikmalarga ega bo'lishingiz kerak. Ish beruvchilar doimo katta qat'iyat ko'rsatadigan nomzodlarni qidiradilar."
  },
  {
    id: 3,
    en: "Environmental protection is an urgent global issue. We must reduce greenhouse gas emissions and invest in renewable energy sources before it is too late.",
    ru: "Охрана окружающей среды является насущной глобальной проблемой. Мы должны сократить выбросы парниковых газов и инвестировать в возобновляемые источники энергии, пока не стало слишком поздно.",
    uz: "Atrof-muhitni muhofaza qilish - bu kechiktirib bo'lmaydigan global muammo. Biz juda kech bo'lmasdan issiqxona gazlari chiqindilarini kamaytirishimiz va qayta tiklanadigan energiya manbalariga sarmoya kiritishimiz shart."
  },
  {
    id: 4,
    en: "Modern technological advancements have completely revolutionized the way we communicate. Artificial intelligence is now being integrated into almost every aspect of our daily lives.",
    ru: "Современные технологические достижения полностью изменили способы нашего общения. Искусственный интеллект в настоящее время внедряется почти во все аспекты нашей повседневной жизни.",
    uz: "Zamonaviy texnologik yutuqlar bizning muloqot qilish uslubimizni butunlay o'zgartirib yubordi. Sun'iy intellekt hozirda kundalik hayotimizning deyarli har bir jabhasiga tatbiq etilmoqda."
  },
  {
    id: 5,
    en: "Building a strong community requires mutual respect and understanding among its members. We should encourage everyone to participate actively in local events.",
    ru: "Создание сильного сообщества требует взаимного уважения и понимания среди его членов. Мы должны поощрять всех к активному участию в местных мероприятиях.",
    uz: "Kuchli jamiyat qurish o'z a'zolari o'rtasida o'zaro hurmat va tushunishni talab qiladi. Biz hammaga mahalliy tadbirlarda faol ishtirok etishni maslahat berishimiz kerak."
  }
];

const lessonsMale = lessonsBase.map(l => ({...l}));
const lessonsFemale = lessonsBase.map(l => ({...l}));

const downloadAudio = (text, filename) => {
  return new Promise((resolve, reject) => {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=en&client=tw-ob`;
    
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to download: ${res.statusCode}`));
        return;
      }
      
      const file = fs.createWriteStream(filename);
      res.pipe(file);
      
      file.on('finish', () => {
        file.close();
        console.log(`Downloaded ${filename}`);
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(filename, () => {});
      reject(err);
    });
  });
};

async function main() {
  for (const lesson of lessonsMale) {
    const filename = path.join(audioDir, `lesson-m-${lesson.id}.mp3`);
    try {
      await downloadAudio(lesson.en, filename);
    } catch (err) {
      console.error(`Error downloading lesson ${lesson.id}:`, err);
    }
    await new Promise(r => setTimeout(r, 500));
  }
  
  for (const lesson of lessonsFemale) {
    const filename = path.join(audioDir, `lesson-f-${lesson.id}.mp3`);
    try {
      await downloadAudio(lesson.en, filename);
    } catch (err) {
      console.error(`Error downloading lesson ${lesson.id}:`, err);
    }
    await new Promise(r => setTimeout(r, 500));
  }
  
  const dataDir = path.join(__dirname, '../src/data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  const mappedMale = lessonsMale.map(l => ({...l, audioUrl: `/audio/lesson-m-${l.id}.mp3`}));
  const mappedFemale = lessonsFemale.map(l => ({...l, audioUrl: `/audio/lesson-f-${l.id}.mp3`}));
  
  const dataFile = path.join(dataDir, 'lessons.js');
  const dataContent = `
export const lessonsMale = ${JSON.stringify(mappedMale, null, 2)};
export const lessonsFemale = ${JSON.stringify(mappedFemale, null, 2)};
`;
  
  fs.writeFileSync(dataFile, dataContent.trim() + '\n');
  console.log('Created src/data/lessons.js');
}

main();
