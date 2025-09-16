const TelegramBot = require("node-telegram-bot-api")
const env = require('dotenv');
const fetchWeatherAPI = require('openmeteo')
const commands = require("../libs/commands");
const helpText = require("../libs/getHelp");
env.config();


const num = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : (v ?? '-'));
const mm  = (v) => (typeof v === 'number' ? v.toFixed(2) : (v ?? '0.00'));
const int = (v) => (typeof v === 'number' ? Math.round(v) : (v ?? '-'));

// Konversi "2025-09-12T15:00" (local Asia/Tokyo dari Open-Meteo) -> HH:mm label
function labelHHmm(isoLocal) {
  if (!isoLocal) return '--:--';
  try {
    const d = new Date(isoLocal); // sudah local Asia/Tokyo karena kita minta timezone
    // Render ke jam:menit di Asia/Tokyo biar konsisten
    return d.toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

// Buat string "YYYY-MM-DDTHH:00" untuk waktu SEKARANG di zona tertentu, dibulatkan ke jam berjalan
function nowISOHourInTZ(tz) {
  const d = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(d).reduce((o, p) => (o[p.type] = p.value, o), {});
  // YYYY-MM-DDTHH:00 (abaikan menit/detik utk matching array Open-Meteo per-jam)
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:00`;
}

class JpBot extends TelegramBot {
    constructor(token, options) {
        super(token, options)
        this.on("message", (msg) => {
            const isInCommand = Object.values(commands).some((keyword) => keyword.test(msg.text))
            if(!isInCommand){
                console.log(`Invalid Command Executed By: ${msg.from.username} => ${msg.text}`)
                this.sendMessage(msg.from.id, "Mohon Maaf Command Tidak Tersedia", {
                    reply_markup: {
                        inline_keyboard: [
                            [
                                {
                                    text: "Panduan Pengguna",
                                    callback_data: "help"
                                }
                            ]
                        ]
                    }
                })
            }
        })
        this.on("callback_query", (callbackQuery) => {
            const callbackName = callbackQuery.data
            if(callbackName === "help"){
                this.sendMessage(callbackQuery.from.id, helpText(this), { parse_mode: "Markdown" })
            }
        })
    }
    getStiker(){
        this.on("sticker", (msg) => {
            console.log("Get Sticker Executed By: " + msg.from.first_name)
            this.sendMessage(msg.from.id, msg.sticker.emoji)
        })
    }
    getStarted(){
        this.onText(commands.getStarted, (msg) => {
            console.log("Get Started Executed By: " + msg.from.username)
            this.sendMessage(msg.from.id, `Hallo ${msg.from.first_name}, ada yang bisa saya bantu?`)
        })
    }
    
    getWeather () {
        this.onText(commands.weather, async (msg, match) => {
            const chatId = msg.chat.id;
            // Koordinat default (Hokkaido). Bisa override via argumen
            const lat = match?.[1] ? parseFloat(match[1]) : 43.3236;
            const lon = match?.[2] ? parseFloat(match[2]) : 145.575;
            const params = {
                latitude: String(lat),
                longitude: String(lon),
                timezone: 'Asia/Tokyo', // biar array 'time' sudah lokal (bukan UTC)
                models: 'jma_seamless',
                current: 'temperature_2m,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,rain,apparent_temperature',
                hourly:  'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,precipitation,relative_humidity_2m,dew_point_2m,apparent_temperature,cloud_cover,cloud_cover_mid,cloud_cover_high',
                daily:   'weather_code,temperature_2m_max,temperature_2m_min,rain_sum,precipitation_sum,precipitation_hours,wind_speed_10m_max,wind_gusts_10m_max,daylight_duration'
            };
            try {
                const url = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams(params).toString()}`;
                const res = await fetch(url);
                if (!res.ok) {
                    const text = await res.text();
                    throw new Error(`Open-Meteo error ${res.status}: ${text || 'no body'}`);
                }
                const data = await res.json();
                const cur = data.current || {};
                const nowBlock =
                `🌤️ 現在の天気
• 気温: ${num(cur.temperature_2m)}°C (体感 ${num(cur.apparent_temperature)}°C)
• 風速: ${num(cur.wind_speed_10m)} m/s (gust ${num(cur.wind_gusts_10m)} m/s)
• 風向: ${int(cur.wind_direction_10m)}°
• 降水量 : ${mm(cur.rain)} mm`;
                const h = data.hourly || {};
                const times = h.time || []; // contoh: ['2025-09-12T15:00','2025-09-12T16:00',...], sudah Asia/Tokyo
                const nowKey = nowISOHourInTZ('Asia/Tokyo');
                let startIdx = 0;
                for (let i = 0; i < times.length; i++) {
                    if (times[i] >= nowKey) { startIdx = i; break; }
                }
                const points = 3; // tampilkan 3 jam ke depan
                let hourlyText = '🕒 今後3時間の予報';
                for (let k = 0; k < points && (startIdx + k) < times.length; k++) {
                    const i = startIdx + k;
                    hourlyText += `\n• ${labelHHmm(times[i])}: ${num(h.temperature_2m?.[i])}°C, 風 ${num(h.wind_speed_10m?.[i])} m/s, 降水量 ${mm(h.precipitation?.[i])} mm`;
                }
                const d = data.daily || {};
                const dailyText =
    `📅 今日の予報
• 最高/最低気温: ${num(d.temperature_2m_max?.[0])}°C / ${num(d.temperature_2m_min?.[0])}°C
• 降水量合計: ${mm(d.rain_sum?.[0])} mm (${int(d.precipitation_hours?.[0])} 時間)
• 最大風速/瞬間風速: ${num(d.wind_speed_10m_max?.[0])} / ${num(d.wind_gusts_10m_max?.[0])} m/s`;
                console.log("Get Weather Executed By: " + msg.from.username)
                await this.sendMessage(chatId, `${nowBlock}\n\n${hourlyText}\n\n${dailyText}`);
            } catch (err) {
                console.error(err);
                await this.sendMessage(chatId, `Gagal ambil data cuaca: ${err.message || err}`);
            }
        });
    }
    getNews () {
        this.onText(commands.news, async(msg) => {
            const newsEndpoint = "https://jakpost.vercel.app/api/category/indonesia"
            this.sendMessage(msg.from.id, "Please Wait...")
            try {
                const apiCall = await fetch(newsEndpoint)
                const res = await apiCall.json()
                const maxNews = 3
                for (let i = 0; i < maxNews; i++) {
                    const news = res.posts[i]
                    const { title, image, headline } = news
                    const newsMessage = `<b>${title}</b>\n\n${headline}\n\n<a href="${image}">[Image]</a>`
                    console.log("Get News Executed By: " + msg.from.username)
                    await this.sendMessage(msg.from.id, newsMessage, { parse_mode: "HTML", disable_web_page_preview: false })
                }
            } catch (error) {
                console.error(error)
                this.sendMessage(msg.from.id, `Gagal mengambil berita: ${error.message || error}`)
            }
        })
    }
    getQuake(){
        const quakeEndpoint = "https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json"
        try {
            this.onText(commands.jakartaQuake, async(msg) => {
                const apiCall = await fetch(quakeEndpoint)
                const res = await apiCall.json()
                const { Tanggal, Jam, Lintang, Bujur, Magnitude, Kedalaman, Wilayah, Potensi } = res.Infogempa.gempa
                const quakeMessage =
`🌏 <b>Info Gempa Terkini</b>
📅 Tanggal: ${Tanggal}
⏰ Jam: ${Jam} WIB
📍 Lokasi: ${Wilayah} (${Lintang}, ${Bujur})
⚡ Magnitude: ${Magnitude}
📏 Kedalaman: ${Kedalaman}
⚠️ Potensi: ${Potensi}`;
                console.log("Get Quake Executed By: " + msg.from.username)
                await this.sendMessage(msg.from.id, quakeMessage, { parse_mode: "HTML" })
            })
        } catch (error) {
            console.error(error)
            this.sendMessage(msg.from.id, `Gagal mengambil info gempa: ${error.message || error}`)
        }
    }
    getJapanQuake(){
        const japanQuakeEndpoint = "https://api.wolfx.jp/jma_eew.json"
        try {
            this.onText(commands.japanQuake, async(msg) => {
                const apiCall = await fetch(japanQuakeEndpoint)
                const res = await apiCall.json()
                const { Title, CodeType, Issue, EventID, AnnouncedTime, OriginTime,  Hypocenter, Latitude, Longitude, Magunitude, Depth, isSea, MaxIntensity} = res
                const japanQuakeMessage = `
🌏 *${Title}*
🆔 イベントID: ${EventID}

📅 時刻:
• 発生時刻: ${OriginTime}
• 公表時刻: ${AnnouncedTime}

📍 震源地: ${Hypocenter} (${Latitude}, ${Longitude})
📊 マグニチュード: ${Magunitude}
📏 深さ: ${Depth} km
震度: ${MaxIntensity || "-"}

🌊 海域: ${isSea ? "はい" : "いいえ"}

📢 発表機関: ${Issue.Source} (${Issue.Status})
`;
                console.log("Get Japan Quake Executed By: " + msg.from.username)
                await this.sendMessage(msg.from.id, japanQuakeMessage, { parse_mode: "Markdown" })
            })
        } catch (error) {
            console.error(error)
            this.sendMessage(msg.from.id, `Gagal mengambil info gempa Jepang: ${error.message || error}`)
        }
    }
    getHelp () {
        this.onText(commands.help, async(msg) => {
            const botProfile = await this.getMe()
            this.sendMessage(msg.from.id, helpText(botProfile.username), { parse_mode: "Markdown" })
        })
    }
}

module.exports = JpBot