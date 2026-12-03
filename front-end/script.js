function initScrollReveal() {
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion || !("IntersectionObserver" in window)) return;

  document.querySelectorAll("[data-reveal-stagger]").forEach((group) => {
    Array.from(group.children).forEach((element, index) => {
      element.setAttribute("data-reveal", "");
      element.style.setProperty("--reveal-delay", `${Math.min(index * 90, 360)}ms`);
    });
  });

  document.body.classList.add("has-scroll-reveal");
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("is-visible", entry.isIntersecting);
    });
  }, {
    threshold: 0.08,
    rootMargin: "0px 0px -32px 0px"
  });

  document.querySelectorAll("[data-reveal]").forEach((element) => {
    revealObserver.observe(element);
  });
}

initScrollReveal();

const themeToggle = document.querySelector("#theme-toggle");
const themeToggleIcon = themeToggle.querySelector(".theme-toggle-icon");
const themeToggleLabel = themeToggle.querySelector(".theme-toggle-label");
const themeStorageKey = "ram-worth-theme";

function setTheme(isDark, persist = true) {
  const theme = isDark ? "dark" : "light";
  document.body.dataset.theme = theme;
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  themeToggleIcon.textContent = isDark ? "☀" : "☾";
  themeToggleLabel.textContent = isDark ? "Light mode" : "Dark mode";

  if (persist) {
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch (error) {
      console.warn("Unable to save the theme preference.", error);
    }
  }
}

let savedTheme = "light";
try {
  savedTheme = localStorage.getItem(themeStorageKey) || "light";
} catch (error) {
  console.warn("Unable to load the saved theme preference.", error);
}
setTheme(savedTheme === "dark", false);
themeToggle.addEventListener("click", () => {
  setTheme(document.body.dataset.theme !== "dark");
});

const form = document.querySelector("#prediction-form");
const formMessage = document.querySelector("#form-message");
const result = document.querySelector("#result");
const priceElement = document.querySelector("#predicted-price");
const specList = document.querySelector("#spec-list");
const submitButton = form.querySelector('button[type="submit"]');
const buttonLabel = submitButton.querySelector(".button-label");
const resetButton = document.querySelector("#reset-result");

const API_URL = "https://ram-worth-api.vercel.app/data_features"

function getPayload() {
  const data = new FormData(form);
  const payload = {
    capacity_gb: Number(data.get("capacity_gb")),
    cas_latency: Number(data.get("cas_latency")),
    release_year: Number(data.get("release_year")),
    warranty_years: Number(data.get("warranty_years")),
    ram_type: data.get("ram_type"),
    brand: data.get("brand"),
    form_factor: data.get("form_factor"),
    use_case: data.get("use_case"),
    rgb_lighting: Number(data.get("rgb_lighting")),
    heatsink_included: Number(data.get("heatsink_included"))
  };

  const clockSpeed = data.get("clock_speed_mhz");
  if (clockSpeed) payload.clock_speed_mhz = Number(clockSpeed);
  return payload;
}

function validatePayload(payload) {
  const requiredFields = [
    "capacity_gb", "cas_latency", "release_year", "warranty_years",
    "ram_type", "brand", "form_factor", "use_case", "rgb_lighting", "heatsink_included"
  ];

  if (requiredFields.some((field) => payload[field] === "" || payload[field] === null || Number.isNaN(payload[field]))) {
    return "Complete every required field before predicting.";
  }
  if (payload.capacity_gb < 1 || payload.cas_latency < 1 || payload.warranty_years < 0) {
    return "Check the numeric values and try again.";
  }
  return "";
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.classList.toggle("is-loading", isLoading);
  buttonLabel.textContent = isLoading ? "Calculating..." : "Predict Price";
}

function extractPrediction(data) {
  if (typeof data === "number") return data;
  return data.prediction.usd;
}

function formatSpecValue(key, value) {
  if (key === "clock_speed_mhz") return value ? `${value} MHz` : "Not provided";
  if (["rgb_lighting", "heatsink_included"].includes(key)) return value === 1 ? "Yes" : "No";
  if (key === "capacity_gb") return `${value} GB`;
  if (key === "warranty_years") return `${value} years`;
  return value;
}

function showResult(payload, prediction) {
  const labels = {
    capacity_gb: "Capacity",
    clock_speed_mhz: "Clock speed",
    cas_latency: "CAS latency",
    release_year: "Release year",
    warranty_years: "Warranty",
    ram_type: "RAM type",
    brand: "Brand",
    form_factor: "Form factor",
    use_case: "Use case",
    rgb_lighting: "RGB lighting",
    heatsink_included: "Heatsink"
  };

  priceElement.textContent = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2
  }).format(prediction);

  specList.replaceChildren();
  Object.entries(payload).forEach(([key, value]) => {
    const wrapper = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = labels[key];
    description.textContent = formatSpecValue(key, value);
    wrapper.append(term, description);
    specList.append(wrapper);
  });

  result.hidden = false;
  result.scrollIntoView({ behavior: "smooth", block: "start" });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = getPayload();
  const validationError = validatePayload(payload);

  formMessage.textContent = validationError;
  formMessage.className = validationError ? "error" : "";
  if (validationError) {
    form.reportValidity();
    return;
  }

  setLoading(true);
  result.hidden = true;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {

      let detail = "Unable to calculate a price.";
      try {
        const errorBody = await response.json();
        detail = errorBody.detail || errorBody.message || detail;
      } catch (_) { }
      throw new Error(detail);
    }

    const data = await response.json();
    const prediction = Number(extractPrediction(data));
    if (!Number.isFinite(prediction)) throw new Error("The server returned an invalid prediction.");

    formMessage.textContent = "";
    showResult(payload, prediction);
  } catch (error) {
    formMessage.textContent = error instanceof Error ? error.message : "Something went wrong. Please try again.";
    formMessage.className = "error";
  } finally {
    setLoading(false);
  }
});

resetButton.addEventListener("click", () => {
  result.hidden = true;
  form.reset();
  formMessage.textContent = "";
  document.querySelector("#predictor").scrollIntoView({ behavior: "smooth", block: "start" });
  document.querySelector("#capacity_gb").focus();
});