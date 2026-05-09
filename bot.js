const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const TelegramBot = require("node-telegram-bot-api");
require("dotenv").config();

const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  throw new Error("BOT_TOKEN topilmadi. .env faylga BOT_TOKEN yozing.");
}
if (
  BOT_TOKEN.includes("YOUR_TELEGRAM_BOT_TOKEN") ||
  !/^\d+:[A-Za-z0-9_-]{20,}$/.test(BOT_TOKEN)
) {
  throw new Error(
    "BOT_TOKEN noto'g'ri. .env ichiga BotFather bergan haqiqiy tokenni qo'ying."
  );
}

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
const downloadDir = path.join(__dirname, "downloads");
if (!fs.existsSync(downloadDir)) fs.mkdirSync(downloadDir, { recursive: true });

const URL_REGEX = /(https?:\/\/[^\s]+)/i;
const MAX_FILE_SIZE = 49 * 1024 * 1024; // Telegram Bot API xavfsiz limit (taxminan 49MB)
const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
const VIDEO_EXTS = [".mp4", ".mov", ".mkv", ".webm", ".avi"];
const AUDIO_EXTS = [".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".opus"];

function resolveYtDlpBinary() {
  if (process.env.YTDLP_PATH && fs.existsSync(process.env.YTDLP_PATH)) {
    return process.env.YTDLP_PATH;
  }

  if (process.platform === "win32") {
    const wingetPackagesDir = path.join(
      process.env.LOCALAPPDATA || "",
      "Microsoft",
      "WinGet",
      "Packages"
    );
    if (fs.existsSync(wingetPackagesDir)) {
      const match = fs
        .readdirSync(wingetPackagesDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith("yt-dlp.yt-dlp"))
        .sort((a, b) => b.name.localeCompare(a.name))[0];

      if (match) {
        const exePath = path.join(wingetPackagesDir, match.name, "yt-dlp.exe");
        if (fs.existsSync(exePath)) return exePath;
      }
    }
  }

  return "yt-dlp";
}

const YTDLP_BIN = resolveYtDlpBinary();

function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    execFile(YTDLP_BIN, args, { windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || stdout || error.message));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

function safeBaseName(name) {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

async function fetchMediaInfo(url) {
  const { stdout } = await runYtDlp(["-j", "--no-playlist", url]);
  return JSON.parse(stdout);
}

function listDownloadedByBase(baseName) {
  return fs
    .readdirSync(downloadDir)
    .map((f) => path.join(downloadDir, f))
    .filter((f) => path.basename(f).startsWith(baseName))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
}

async function downloadMedia(url, titleFallback) {
  const baseName = safeBaseName(titleFallback || `media_${Date.now()}`);
  const outputTemplate = path.join(downloadDir, `${baseName}.%(ext)s`);
  const attempts = [
    // Video majburiy: vcodec bor formatni oladi (audio-only ni chiqarib tashlaydi)
    [
      "--no-playlist",
      "-f",
      "bestvideo*+bestaudio/best*[vcodec!=none]/best[vcodec!=none]",
      "--merge-output-format",
      "mp4",
      "-o",
      outputTemplate,
      url
    ],
    // Agar kontent rasm bo'lsa shu urinishda rasm tushadi
    [
      "--no-playlist",
      "-f",
      "best[ext=jpg]/best[ext=jpeg]/best[ext=png]/best[ext=webp]/best",
      "-o",
      outputTemplate,
      url
    ]
  ];

  for (const args of attempts) {
    try {
      await runYtDlp(args);
      const files = listDownloadedByBase(baseName);
      if (!files.length) continue;
      const picked = files[0];
      const ext = path.extname(picked).toLowerCase();
      if (AUDIO_EXTS.includes(ext)) {
        cleanupFile(picked);
        continue;
      }
      return picked;
    } catch {
      // Keyingi urinishga o'tamiz
    }
  }

  throw new Error("Video yoki rasm fayl topilmadi.");
}

function cleanupFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlink(filePath, () => {});
  }
}

bot.onText(/\/start/, async (msg) => {
  const text =
    "Salom! Menga video yoki rasm link yuboring.\n\n" +
    "Qo'llab-quvvatlanadigan platformalar: YouTube, Instagram, TikTok, Pinterest va yt-dlp qo'llaydigan boshqa manbalar.\n\n" +
    "Masalan: https://www.youtube.com/watch?v=...";
  await bot.sendMessage(msg.chat.id, text);
});

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text || "";

  if (text.startsWith("/start")) return;

  const match = text.match(URL_REGEX);
  if (!match) {
    await bot.sendMessage(chatId, "Iltimos, to'g'ri URL yuboring.");
    return;
  }

  const url = match[1];
  let downloadedFile = "";

  try {
    await bot.sendMessage(chatId, "Yuklab olinmoqda, biroz kuting...");

    const info = await fetchMediaInfo(url).catch(() => ({ title: "media" }));
    downloadedFile = await downloadMedia(url, info.title || "media");

    const stat = fs.statSync(downloadedFile);
    if (stat.size > MAX_FILE_SIZE) {
      await bot.sendMessage(
        chatId,
        "Fayl juda katta (50MB dan katta). Qisqaroq yoki pastroq sifatli link yuboring."
      );
      cleanupFile(downloadedFile);
      return;
    }

    const ext = path.extname(downloadedFile).toLowerCase();
    if (AUDIO_EXTS.includes(ext)) {
      await bot.sendMessage(
        chatId,
        "Bu linkdan audio chiqdi. Men hozir audio yubormayman, video/rasm link yuboring."
      );
      cleanupFile(downloadedFile);
      return;
    }

    if (IMAGE_EXTS.includes(ext)) {
      await bot.sendPhoto(chatId, downloadedFile);
    } else if (VIDEO_EXTS.includes(ext)) {
      await bot.sendVideo(chatId, downloadedFile, { supports_streaming: true });
    } else {
      await bot.sendDocument(chatId, downloadedFile);
    }
  } catch (err) {
    await bot.sendMessage(
      chatId,
      "Xatolik yuz berdi. Link yaroqli ekanini tekshiring yoki keyinroq qayta urinib ko'ring."
    );
  } finally {
    cleanupFile(downloadedFile);
  }
});

console.log(`Bot ishga tushdi... (yt-dlp: ${YTDLP_BIN})`);
