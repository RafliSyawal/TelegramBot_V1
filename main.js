const TelegramBot = require('node-telegram-bot-api');
const env = require('dotenv');
const fetchWeatherAPI = require('openmeteo');
const JpBot = require('./app/JpBot');
env.config();

const token = process.env.TELEGRAM_TOKEN

const options = { polling: true }

console.log("Starting Bot....")
const jpBOT = new JpBot(token, options) 

const main = () => {
    console.log("Checking Features....")
    jpBOT.getStiker()
    jpBOT.getStarted()
    jpBOT.getWeather()
    jpBOT.getNews()
    jpBOT.getQuake()
    jpBOT.getJapanQuake()
    jpBOT.getHelp()
    console.log("All Features Loaded!")
}

main()
console.log("Bot Running....")