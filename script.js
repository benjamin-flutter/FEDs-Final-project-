const app = document.querySelector("#app");

// 1. THE STATE (The data our app is currently showing)
let city = "";
let weatherData = null;
let status = "idle"; // "idle" (start), "loading", "success", or "error"
let errorMessage = "";
let unit = "C"; // Celsius or Fahrenheit
let recentSearches = []; // Keeps track of the last 5 cities searched
// A. RECENT SEARCHES
// If there are recent searches, show buttons for them.
const RecentList = (recentSearches) => {
  if (recentSearches.length === 0) return ""; // Don't show anything if empty
  
  // Map through the array and create a button for each city
  const buttons = recentSearches.map(c => 
    `<button class="recent-btn" data-city="${c}">${c}</button>`
  ).join("");

  return `
    <div class="recent-searches">
      <p>Recent Searches:</p>
      <div class="recent-buttons">${buttons}</div>
    </div>
  `;
};

// B. CURRENT WEATHER CARD
// Takes the weather data and the current unit (C or F)
const CurrentWeather = (data, unit) => {
  let temp = data.current.temperature_2m;
  
  // Convert C to F if needed
  if (unit === "F") {
    temp = (temp * 9/5) + 32;
  }

  // A simple function to pick a weather emoji based on the API weather code
  const getEmoji = (code) => {
    if (code === 0) return "☀️"; // Clear sky
    if (code < 4) return "⛅"; // Partly cloudy
    if (code < 70) return "🌧️"; // Rain
    return "☁️"; // Cloudy/Other
  };

  return `
    <div class="current-card">
      <h2>${data.cityName}</h2>
      <div class="weather-icon">${getEmoji(data.current.weather_code)}</div>
      <div class="temp-display">${temp.toFixed(1)}°${unit}</div>
      <button id="toggle-unit" class="unit-btn">Switch to °${unit === "C" ? "F" : "C"}</button>
    </div>
  `;
};

// C. FORECAST DAY CARD
// Takes one day of weather data
const DayCard = (day, unit) => {
  let high = day.temp_max;
  let low = day.temp_min;
  
  if (unit === "F") {
    high = (high * 9/5) + 32;
    low = (low * 9/5) + 32;
  }

  // Format the date from "2024-05-20" to "Mon, May 20"
  const date = new Date(day.time).toLocaleDateString('en-US', { 
    weekday: 'short', month: 'short', day: 'numeric' 
  });

  return `
    <div class="day-card">
      <p class="day-date">${date}</p>
      <p class="day-high">H: ${high.toFixed(0)}°${unit}</p>
      <p class="day-low">L: ${low.toFixed(0)}°${unit}</p>
    </div>
  `;
};
const Page = (city, data, status, errorMsg, unit, recentSearches) => {
  
  // STATE 1: IDLE (The starting screen)
  if (status === "idle") {
    return `
      <div class="container">
        <h1>Bee_Jay_Weather Now</h1>
        <p>We gat you covered.</p>
        <p>Search for any city to see the weather.</p>
        <form id="search-form">
          <input type="text" id="city-input" placeholder="Enter city name..." required>
          <button type="submit">Search</button>
        </form>
        ${RecentList(recentSearches)}
      </div>
    `;
  }

  // STATE 2: LOADING (While fetching data)
  if (status === "loading") {
    return `
      <div class="container">
        <h1>Weather Now</h1>
        <p class="loading">Loading weather...</p>
      </div>
    `;
  }

  // STATE 3: ERROR (If the city isn't found)
  if (status === "error") {
    return `
      <div class="container">
        <h1>Weather Now</h1>
        <p class="error-msg">${errorMsg}</p>
        <form id="search-form">
          <input type="text" id="city-input" placeholder="Try another city..." required>
          <button type="submit">Search</button>
        </form>
        ${RecentList(recentSearches)}
      </div>
    `;
  }

  // STATE 4: SUCCESS (Show the weather!)
  if (status === "success") {
    // Loop through the 5 days of forecast and create a card for each
    const forecastHTML = data.daily.time.map((time, index) => {
      return DayCard({
        time: time,
        temp_max: data.daily.temperature_2m_max[index],
        temp_min: data.daily.temperature_2m_min[index]
      }, unit);
    }).join("");

    return `
      <div class="container">
        <h1>Weather Now</h1>
        <form id="search-form">
          <input type="text" id="city-input" placeholder="Search another city..." required>
          <button type="submit">Search</button>
        </form>
        
        ${RecentList(recentSearches)}
        ${CurrentWeather(data, unit)}
        
        <h3>5-Day Forecast</h3>
        <div class="forecast-grid">
          ${forecastHTML}
        </div>
      </div>
    `;
  }
};
// 2. THE RENDER FUNCTION
// This takes our state, builds the HTML, and puts it on the screen.
const render = () => {
  app.innerHTML = Page(city, weatherData, status, errorMessage, unit, recentSearches);
};

// Initial render to show the starting screen
render();
// API CALL 1: Get coordinates for a city
const getCoordinates = async (cityName) => {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${cityName}&count=1`;
  const response = await fetch(url);
  const data = await response.json();
  
  // If the API doesn't find the city, data.results will be undefined
  if (!data.results || data.results.length === 0) {
    throw new Error("City not found");
  }
  
  return data.results[0]; // Return the first result
};

// API CALL 2: Get weather using coordinates
const getWeather = async (lat, lon) => {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
  const response = await fetch(url);
  return await response.json();
};

// The function that runs when someone searches
const handleSearch = async (searchCity) => {
  // 1. Set state to loading and show the loading screen
  status = "loading";
  city = searchCity;
  render();

  try {
    // 2. Get coordinates
    const location = await getCoordinates(searchCity);
    
    // 3. Get weather
    const weather = await getWeather(location.latitude, location.longitude);
    
    // 4. Combine the data so we have the city name and the weather
    weatherData = {
      cityName: location.name, // The official name of the city
      ...weather               // Spread the weather data into the object
    };

    // 5. Add to recent searches (if not already there)
    if (!recentSearches.includes(location.name)) {
      recentSearches.unshift(location.name); // Add to the beginning
      recentSearches = recentSearches.slice(0, 5); // Keep only the last 5
    }

    // 6. Set state to success and show the weather screen
    status = "success";
  } catch (error) {
    // If anything fails, show the error screen
    status = "error";
    errorMessage = "Could not find that city. Please try again.";
  }

  // 7. Redraw the page
  render();
};
// Listen for form submissions (when the user hits "Search")
app.addEventListener("submit", (e) => {
  // Only run if the form submitted has the id "search-form"
  if (e.target.id === "search-form") {
    e.preventDefault(); // STOP the page from reloading
    
    // Get what the user typed
    const searchCity = document.querySelector("#city-input").value;
    
    // Run the search function
    handleSearch(searchCity);
  }
});

// Listen for clicks (for the Recent buttons and the C/F toggle)
app.addEventListener("click", (e) => {
  
  // 1. If the user clicked a recent search button
  if (e.target.classList.contains("recent-btn")) {
    const searchCity = e.target.dataset.city;
    handleSearch(searchCity);
  }

  // 2. If the user clicked the C/F toggle button
  if (e.target.id === "toggle-unit") {
    // Change state from C to F, or F to C
    unit = unit === "C" ? "F" : "C";
    
    // We don't need to fetch again! Just re-render the page with the new unit.
    render(); 
  }
});