# Telegram Media Downloader Bot

Bu bot Telegram ichida yuborilgan URL dan media (video/rasm) yuklab, chatga qaytaradi.

## Muhim xavfsizlik

Siz tokenni chatda yuborgansiz. Xavfsizlik uchun:
1. BotFather orqali tokenni darhol yangilang (`/revoke` yoki yangi token yarating).
2. Yangi tokenni faqat `.env` ichida saqlang.

## Talablar

- Node.js 18+
- `yt-dlp` tizimda o'rnatilgan bo'lishi kerak:
  - Windows: `winget install yt-dlp.yt-dlp`
  - Yoki Python bo'lsa: `pip install -U yt-dlp`

## O'rnatish

```bash
npm install
```

`.env` yarating:

```env
BOT_TOKEN=YOUR_NEW_TELEGRAM_BOT_TOKEN
```

## Ishga tushirish

```bash
npm run start
```

## Ishlash tartibi

- Botga URL yuborasiz.
- Bot `yt-dlp` bilan media yuklab oladi.
- Rasm bo'lsa rasm, video bo'lsa video qilib yuboradi.
- Audio-only link bo'lsa audio yubormaydi, ogohlantirish beradi.
- Juda katta fayllar yuborilmaydi (taxminan 50MB limit).

## Eslatma

- Ba'zi platformalarda private kontent yoki geo-block sabab yuklab bo'lmasligi mumkin.
- Mualliflik huquqiga rioya qilib foydalaning.

## Doimiy ishlashi (Windows)

`pm2` bilan bot fon rejimida ishlaydi, Cursor yoki papka yopilsa ham to'xtamaydi:

```bash
pm2 start bot.js --name media-bot
pm2 save
```

Kompyuter qayta yoqilganda ham avtomatik turishi uchun Scheduler task:

```bash
schtasks /Create /F /SC ONLOGON /RL HIGHEST /TN "PM2Resurrect" /TR "cmd /c \"\"C:\Users\User\AppData\Roaming\npm\pm2.cmd\" resurrect\""
```

Foydali buyruqlar:

```bash
pm2 status
pm2 logs media-bot
pm2 restart media-bot
pm2 stop media-bot
```

## 24/7 Cloud (kompyuterga bog'liq emas)

Loyiha endi cloud deploy uchun tayyor (`Dockerfile` + `railway.toml` qo'shildi).

### Railway bilan ishga tushirish

1. Loyihani GitHub'ga yuklang.
2. [Railway](https://railway.app/) ga kiring va GitHub repo'ni ulang.
3. Project -> Variables ga o'tib `BOT_TOKEN` qo'shing.
4. Deploy bosing (Dockerfile orqali build bo'ladi).
5. Deploy tugagach bot 24/7 ishlaydi.

Eslatma: 24/7 bo'lishi uchun tanlangan Railway tarifida service doimiy ishlashi kerak.
