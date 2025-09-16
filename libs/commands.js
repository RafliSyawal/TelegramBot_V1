const comands = {
    getStarted: /^\/halo$/,
    news: /^\/news$/,
    weather: /^\/weather(?:\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?$/,
    jakartaQuake: /^\/quake$/,
    japanQuake: /^\/jquake$/,
    help: /^\/help$/
}

module.exports = comands