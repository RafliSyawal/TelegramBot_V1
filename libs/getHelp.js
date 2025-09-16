const helpText = (bot) => `
Hallo! Saya adalah bot yang dapat membantu Anda dengan berbagai informasi. Berikut adalah beberapa perintah yang dapat Anda gunakan:\n
• /halo - Memulai percakapan dengan bot.
• /weather [lat] [lon] - Mendapatkan laporan cuaca. Jika koordinat tidak diberikan, laporan cuaca default (Hokkaido) akan digunakan.
• /news - Mendapatkan berita terbaru dari Jepang.
• /quake - Mendapatkan informasi gempa terkini di Jakarta.
• /jquake - Mendapatkan informasi gempa terkini di Jepang.
• /help - Menampilkan pesan bantuan ini.\n
Untuk menggunakan bot, cukup ketik salah satu perintah di atas. Jika Anda memiliki pertanyaan lebih lanjut, jangan ragu untuk bertanya!\n
Saya di sini untuk membantu Anda dengan informasi yang Anda butuhkan!\n
Jika Anda ingin menambahkan fitur atau memiliki saran, silakan hubungi pembuat bot ini.
Salam,
${bot.username}
`

module.exports = helpText