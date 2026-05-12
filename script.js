// Open-Meteo doesn't provide weather conditions as text directly, but returns WMO weather interpretation codes.
// Mapping WMO codes to descriptions and FontAwesome icons
const weatherCodeMap = {
    0: { desc: 'Clear sky', icon: 'fa-sun' },
    1: { desc: 'Mainly clear', icon: 'fa-sun' },
    2: { desc: 'Partly cloudy', icon: 'fa-cloud-sun' },
    3: { desc: 'Overcast', icon: 'fa-cloud' },
    45: { desc: 'Fog', icon: 'fa-smog' },
    48: { desc: 'Depositing rime fog', icon: 'fa-smog' },
    51: { desc: 'Light drizzle', icon: 'fa-cloud-rain' },
    53: { desc: 'Moderate drizzle', icon: 'fa-cloud-rain' },
    55: { desc: 'Dense drizzle', icon: 'fa-cloud-rain' },
    56: { desc: 'Light freezing drizzle', icon: 'fa-cloud-meatball' },
    57: { desc: 'Dense freezing drizzle', icon: 'fa-cloud-meatball' },
    61: { desc: 'Slight rain', icon: 'fa-cloud-showers-heavy' },
    63: { desc: 'Moderate rain', icon: 'fa-cloud-showers-heavy' },
    65: { desc: 'Heavy rain', icon: 'fa-cloud-showers-heavy' },
    66: { desc: 'Light freezing rain', icon: 'fa-cloud-meatball' },
    67: { desc: 'Heavy freezing rain', icon: 'fa-cloud-meatball' },
    71: { desc: 'Slight snow fall', icon: 'fa-snowflake' },
    73: { desc: 'Moderate snow fall', icon: 'fa-snowflake' },
    75: { desc: 'Heavy snow fall', icon: 'fa-snowflake' },
    77: { desc: 'Snow grains', icon: 'fa-snowflake' },
    80: { desc: 'Slight rain showers', icon: 'fa-cloud-showers-heavy' },
    81: { desc: 'Moderate rain showers', icon: 'fa-cloud-showers-heavy' },
    82: { desc: 'Violent rain showers', icon: 'fa-cloud-showers-heavy' },
    85: { desc: 'Slight snow showers', icon: 'fa-snowflake' },
    86: { desc: 'Heavy snow showers', icon: 'fa-snowflake' },
    95: { desc: 'Thunderstorm', icon: 'fa-bolt' },
    96: { desc: 'Thunderstorm with slight hail', icon: 'fa-bolt' },
    99: { desc: 'Thunderstorm with heavy hail', icon: 'fa-bolt' }
};

// DOM Elements
const htmlElement = document.documentElement;
const themeToggle = document.getElementById('theme-toggle');
const searchForm = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const errorMessage = document.getElementById('error-message');
const dashboard = document.getElementById('dashboard');
const loader = document.getElementById('loader');
const recentSearchesContainer = document.getElementById('recent-searches');

// Weather DOM Elements
const cityNameEl = document.getElementById('city-name');
const currentDateEl = document.getElementById('current-date');
const currentIconEl = document.getElementById('current-icon');
const temperatureEl = document.getElementById('temperature');
const weatherConditionEl = document.getElementById('weather-condition');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('wind-speed');
const pressureEl = document.getElementById('pressure');
const visibilityEl = document.getElementById('visibility');
const forecastContainer = document.getElementById('forecast-container');

// State
let recentSearches = JSON.parse(localStorage.getItem('recentSearches')) || [];
const defaultCity = 'London';

// Initialize App
function init() {
    // Set theme
    const savedTheme = localStorage.getItem('theme') || 'dark';
    htmlElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    // Event Listeners
    themeToggle.addEventListener('click', toggleTheme);
    searchForm.addEventListener('submit', handleSearch);

    // Load recent searches
    renderRecentSearches();

    // Fetch initial weather
    getWeatherData(defaultCity);

    // Update time every minute
    updateDateTime();
    setInterval(updateDateTime, 60000);
}

// Theme Handling
function toggleTheme() {
    const currentTheme = htmlElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    htmlElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const icon = themeToggle.querySelector('i');
    if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}

// Date & Time Handling
function updateDateTime() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    currentDateEl.textContent = now.toLocaleDateString('en-US', options);
}

// Search Handling
function handleSearch(e) {
    e.preventDefault();
    const city = cityInput.value.trim();
    if (city) {
        getWeatherData(city);
        cityInput.value = '';
    }
}

function addToRecentSearches(city) {
    // Only keep last 5 unique searches
    recentSearches = recentSearches.filter(item => item.toLowerCase() !== city.toLowerCase());
    recentSearches.unshift(city);
    if (recentSearches.length > 5) {
        recentSearches.pop();
    }
    localStorage.setItem('recentSearches', JSON.stringify(recentSearches));
    renderRecentSearches();
}

function renderRecentSearches() {
    recentSearchesContainer.innerHTML = '';
    recentSearches.forEach(city => {
        const tag = document.createElement('div');
        tag.className = 'recent-tag';
        tag.textContent = city;
        tag.addEventListener('click', () => {
            cityInput.value = city;
            getWeatherData(city);
            cityInput.value = '';
        });
        recentSearchesContainer.appendChild(tag);
    });
}

// API Calls
async function getWeatherData(city) {
    showLoader();
    hideError();

    try {
        // 1. Get coordinates for city using Geocoding API
        const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error('City not found');
        }

        const location = geoData.results[0];
        const { latitude, longitude, name, country } = location;

        // 2. Fetch Weather Data using coordinates
        // We request current weather and daily forecast for next 6 days (to get 5 future days)
        const weatherResponse = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
        );
        const weatherData = await weatherResponse.json();

        // 3. Update UI
        updateUI(name, country, weatherData);
        addToRecentSearches(name);

    } catch (error) {
        console.error("Error fetching data:", error);
        showError();
    } finally {
        hideLoader();
    }
}

// UI Updates
function updateUI(cityName, country, data) {
    const current = data.current;
    
    // City Name
    cityNameEl.textContent = `${cityName}, ${country}`;

    // Current Weather
    const code = current.weather_code;
    const weatherInfo = weatherCodeMap[code] || { desc: 'Unknown', icon: 'fa-cloud' };
    
    temperatureEl.textContent = `${Math.round(current.temperature_2m)}°C`;
    weatherConditionEl.textContent = weatherInfo.desc;
    currentIconEl.innerHTML = `<i class="fa-solid ${weatherInfo.icon}"></i>`;
    
    humidityEl.textContent = `${Math.round(current.relative_humidity_2m)}%`;
    windSpeedEl.textContent = `${current.wind_speed_10m} km/h`;
    pressureEl.textContent = `${Math.round(current.surface_pressure)} hPa`;
    
    // Open-Meteo doesn't have visibility in current right away unless requested specifically. 
    // We'll use apparent temperature as an extra detail instead.
    const visibilityLabel = document.querySelector('.detail-item:nth-child(4) .label');
    visibilityLabel.textContent = 'Feels Like';
    visibilityEl.textContent = `${Math.round(current.apparent_temperature)}°C`;

    // 5-Day Forecast
    renderForecast(data.daily);

    // Show dashboard
    dashboard.style.display = 'block';
}

function renderForecast(dailyData) {
    forecastContainer.innerHTML = '';
    
    // Start from index 1 to skip today and get next 5 days
    for (let i = 1; i <= 5; i++) {
        if (!dailyData.time[i]) break;

        const date = new Date(dailyData.time[i]);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        
        const code = dailyData.weather_code[i];
        const weatherInfo = weatherCodeMap[code] || { desc: 'Unknown', icon: 'fa-cloud' };
        
        const maxTemp = Math.round(dailyData.temperature_2m_max[i]);
        const minTemp = Math.round(dailyData.temperature_2m_min[i]);

        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <span class="day">${dayName}</span>
            <i class="fa-solid ${weatherInfo.icon}"></i>
            <span class="forecast-temp">${maxTemp}° / ${minTemp}°</span>
        `;
        
        forecastContainer.appendChild(card);
    }
}

// Helpers
function showLoader() {
    loader.style.display = 'flex';
    dashboard.style.display = 'none';
}

function hideLoader() {
    loader.style.display = 'none';
}

function showError() {
    errorMessage.style.display = 'block';
    // Hide error after 3 seconds
    setTimeout(() => {
        errorMessage.style.display = 'none';
    }, 3000);
}

function hideError() {
    errorMessage.style.display = 'none';
}

// Run app
document.addEventListener('DOMContentLoaded', init);
