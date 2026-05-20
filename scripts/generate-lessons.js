const fs = require('fs');
const path = require('path');
const https = require('https');

const audioDir = path.join(__dirname, '../public/audio');

if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

const lessons = [
  {
    id: 1,
    ru: "Здравствуй! Добро пожаловать на наш первый урок. Сегодня мы будем изучать метод Shadowing. Внимательно слушайте и повторяйте за диктором.",
    uz: "Salom! Birinchi darsimizga xush kelibsiz. Bugun biz Shadowing usulini o'rganamiz. Diqqat bilan tinglang va diktor ortidan qaytaring."
  },
  {
    id: 2,
    ru: "Меня зовут Анна. Я изучаю иностранные языки каждый день, потому что мне нравится узнавать новые культуры.",
    uz: "Mening ismim Anna. Men har kuni chet tillarini o'rganaman, chunki menga yangi madaniyatlarni bilish yoqadi."
  },
  {
    id: 3,
    ru: "Чтобы свободно говорить на новом языке, нужно много практиковаться в произношении и не бояться делать ошибки.",
    uz: "Yangi tilda erkin gapirish uchun talaffuzni ko'p mashq qilish kerak va xato qilishdan qo'rqmaslik zarur."
  },
  {
    id: 4,
    ru: "Теневой повтор помогает улучшить интонацию и ритм речи. Это очень эффективный способ для развития слуха.",
    uz: "Shadowing (Soya kabi takrorlash) nutq ohangi va ritmini yaxshilashga yordam beradi. Bu eshitish qobiliyatini rivojlantirish uchun juda samarali usul."
  },
  {
    id: 5,
    ru: "Отличная работа! Вы закончили первый модуль. Продолжайте в том же духе, и скоро вы заметите большой прогресс.",
    uz: "Ajoyib ish! Siz birinchi modulni tugatdingiz. Shu ruhda davom eting va tez orada katta o'sishni sezasiz."
  }
];

const downloadAudio = (text, filename) => {
  return new Promise((resolve, reject) => {
    // Google TTS API can sometimes be picky about long text, so we encode it.
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=ru&client=tw-ob`;
    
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
  for (const lesson of lessons) {
    const filename = path.join(audioDir, `lesson-${lesson.id}.mp3`);
    try {
      await downloadAudio(lesson.ru, filename);
    } catch (err) {
      console.error(`Error downloading lesson ${lesson.id}:`, err);
    }
    // slight delay to not get rate limited
    await new Promise(r => setTimeout(r, 500));
  }
  
  // Create data/lessons.js file
  const dataDir = path.join(__dirname, '../src/data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  const dataFile = path.join(dataDir, 'lessons.js');
  const dataContent = `export const lessons = ${JSON.stringify(lessons.map(l => ({...l, audioUrl: `/audio/lesson-${l.id}.mp3`})), null, 2)};\n`;
  
  fs.writeFileSync(dataFile, dataContent);
  console.log('Created src/data/lessons.js');
}

main();
