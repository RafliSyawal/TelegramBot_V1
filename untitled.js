// const TelegramBot = require('node-telegram-bot-api');
// const env = require('dotenv');
// const fetchWeatherAPI = require('openmeteo')
// env.config();

// const token = process.env.TELEGRAM_TOKEN
// const bot = new TelegramBot(token, { polling: true });
// // bot.on("message", async(msg) => {
// //     if(msg.text !== "!halo") {
// //         const botProfile = await bot.getMe()
// //         bot.sendMessage(msg.from.id, `Halo ${msg.from.first_name}! perkenalkan saya ${botProfile.username},\nada yang bisa saya bantu?`)
// //     }
// // })

// bot.on("sticker", (msg) => {
//     bot.sendMessage(msg.from.id, msg.sticker.emoji)
// })

// bot.onText(/^!halo$/, (msg) => {
//     console.log("Testing....", msg)
//     bot.sendMessage(msg.from.id, "Halo juga!")
// })

// bot.onText(/^!follow(.+)/, (msg, after) => {
//     bot.sendMessage(msg.from.id, `Kata-kata mu adalah: ${after[1]}`)
// })

// // ====== util format ======
// const num = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : (v ?? '-'));
// const mm  = (v) => (typeof v === 'number' ? v.toFixed(2) : (v ?? '0.00'));
// const int = (v) => (typeof v === 'number' ? Math.round(v) : (v ?? '-'));

// // Konversi "2025-09-12T15:00" (local Asia/Tokyo dari Open-Meteo) -> HH:mm label
// function labelHHmm(isoLocal) {
//   if (!isoLocal) return '--:--';
//   try {
//     const d = new Date(isoLocal); // sudah local Asia/Tokyo karena kita minta timezone
//     // Render ke jam:menit di Asia/Tokyo biar konsisten
//     return d.toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });
//   } catch {
//     return '--:--';
//   }
// }

// // Buat string "YYYY-MM-DDTHH:00" untuk waktu SEKARANG di zona tertentu, dibulatkan ke jam berjalan
// function nowISOHourInTZ(tz) {
//   const d = new Date();
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
//     hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
//   }).formatToParts(d).reduce((o, p) => (o[p.type] = p.value, o), {});
//   // YYYY-MM-DDTHH:00 (abaikan menit/detik utk matching array Open-Meteo per-jam)
//   return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:00`;
// }

// // ====== bot help ======
// bot.onText(/^\/start$/, (m) => {
//   bot.sendMessage(
//     m.chat.id,
//     'Hai! Ketik:\n' +
//     '• /weather → laporan cuaca default (Hokkaido)\n' +
//     '• /weather <lat> <lon> → pakai koordinat sendiri (contoh: /weather 35.68 139.76)'
//   );
// });

// ====== /weather handler ======
// bot.onText(/^\/weather(?:\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?$/, async (msg, match) => {
//   const chatId = msg.chat.id;

//   // Koordinat default (Hokkaido). Bisa override via argumen
//   const lat = match?.[1] ? parseFloat(match[1]) : 43.3236;
//   const lon = match?.[2] ? parseFloat(match[2]) : 145.575;

//   // Penting: untuk endpoint HTTP, list variabel harus STRING dipisah koma
//   const params = {
//     latitude: String(lat),
//     longitude: String(lon),
//     timezone: 'Asia/Tokyo', // biar array 'time' sudah lokal (bukan UTC)
//     models: 'jma_seamless',
//     current: 'temperature_2m,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,rain,apparent_temperature',
//     hourly:  'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,precipitation,relative_humidity_2m,dew_point_2m,apparent_temperature,cloud_cover,cloud_cover_mid,cloud_cover_high',
//     daily:   'weather_code,temperature_2m_max,temperature_2m_min,rain_sum,precipitation_sum,precipitation_hours,wind_speed_10m_max,wind_gusts_10m_max,daylight_duration'
//   };

//   try {
//     const url = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams(params).toString()}`;
//     const res = await fetch(url);
//     if (!res.ok) {
//       const text = await res.text();
//       throw new Error(`Open-Meteo error ${res.status}: ${text || 'no body'}`);
//     }
//     const data = await res.json();

//     // ===== CURRENT =====
//     const cur = data.current || {};
//     const nowBlock =
// `🌤️ 現在の天気
// • 気温: ${num(cur.temperature_2m)}°C (体感 ${num(cur.apparent_temperature)}°C)
// • 風速: ${num(cur.wind_speed_10m)} m/s (gust ${num(cur.wind_gusts_10m)} m/s)
// • 風向: ${int(cur.wind_direction_10m)}°
// • 降水量 : ${mm(cur.rain)} mm`;

//     // ===== HOURLY ===== (ambil 3 ke depan dimulai dari waktu sekarang)
//     const h = data.hourly || {};
//     const times = h.time || []; // contoh: ['2025-09-12T15:00','2025-09-12T16:00',...], sudah Asia/Tokyo
//     const nowKey = nowISOHourInTZ('Asia/Tokyo');

//     // cari index pertama yang >= jam sekarang
//     let startIdx = 0;
//     for (let i = 0; i < times.length; i++) {
//       if (times[i] >= nowKey) { startIdx = i; break; }
//     }
//     const points = 3; // tampilkan 3 jam ke depan
//     let hourlyText = '🕒 今後3時間の予報';
//     for (let k = 0; k < points && (startIdx + k) < times.length; k++) {
//       const i = startIdx + k;
//       hourlyText += `\n• ${labelHHmm(times[i])}: ${num(h.temperature_2m?.[i])}°C, 風 ${num(h.wind_speed_10m?.[i])} m/s, 降水量 ${mm(h.precipitation?.[i])} mm`;
//     }

//     // ===== DAILY ===== (hari ini = index 0)
//     const d = data.daily || {};
//     const dailyText =
// `📅 今日の予報
// • 最高/最低気温: ${num(d.temperature_2m_max?.[0])}°C / ${num(d.temperature_2m_min?.[0])}°C
// • 降水量合計: ${mm(d.rain_sum?.[0])} mm (${int(d.precipitation_hours?.[0])} 時間)
// • 最大風速/瞬間風速: ${num(d.wind_speed_10m_max?.[0])} / ${num(d.wind_gusts_10m_max?.[0])} m/s`;

//     // Kirim
//     await bot.sendMessage(chatId, `${nowBlock}\n\n${hourlyText}\n\n${dailyText}`);
//   } catch (err) {
//     console.error(err);
//     await bot.sendMessage(chatId, `Gagal ambil data cuaca: ${err.message || err}`);
//   }
// });