// ==========================================================================
// CONSTANTS & STATE CONFIGURATION
// ==========================================================================

const API_BASE_URL = 'https://pokeapi.co/api/v2';
const POKEMON_LIMIT = 1025; // Generation 9 standard count

// Type Colors Mapping (HEX and RGB for glows)
const TYPE_COLORS = {
  normal: { hex: '#A8A878', rgb: '168, 168, 120' },
  fire: { hex: '#F08030', rgb: '240, 128, 48' },
  water: { hex: '#6890F0', rgb: '104, 144, 240' },
  grass: { hex: '#78C850', rgb: '120, 200, 80' },
  electric: { hex: '#F8D030', rgb: '248, 208, 48' },
  ice: { hex: '#98D8D8', rgb: '152, 216, 216' },
  fighting: { hex: '#C03028', rgb: '192, 48, 40' },
  poison: { hex: '#A040A0', rgb: '160, 64, 160' },
  ground: { hex: '#E0C068', rgb: '224, 192, 104' },
  flying: { hex: '#A890F0', rgb: '168, 144, 240' },
  psychic: { hex: '#F85888', rgb: '248, 88, 136' },
  bug: { hex: '#A8B820', rgb: '168, 184, 32' },
  rock: { hex: '#B8A038', rgb: '184, 160, 56' },
  ghost: { hex: '#705898', rgb: '112, 88, 152' },
  dragon: { hex: '#7038F8', rgb: '112, 56, 248' },
  dark: { hex: '#705848', rgb: '112, 88, 72' },
  steel: { hex: '#B8B8D0', rgb: '184, 184, 208' },
  fairy: { hex: '#EE99AC', rgb: '238, 153, 172' }
};

// Spanish translations for Pokemon types
const TYPE_TRANSLATIONS = {
  normal: 'Normal',
  fire: 'Fuego',
  water: 'Agua',
  grass: 'Planta',
  electric: 'Eléctrico',
  ice: 'Hielo',
  fighting: 'Lucha',
  poison: 'Veneno',
  ground: 'Tierra',
  flying: 'Volador',
  psychic: 'Psíquico',
  bug: 'Bicho',
  rock: 'Roca',
  ghost: 'Fantasma',
  dragon: 'Dragón',
  dark: 'Siniestro',
  steel: 'Acero',
  fairy: 'Hada'
};

// Stat translations & colors for progress bars
const STATS_CONFIG = {
  hp: { name: 'PS', rgb: '74, 222, 128' }, // Green
  attack: { name: 'Ataque', rgb: 'f87171' }, // Red
  defense: { name: 'Defensa', rgb: '60a5fa' }, // Blue
  'special-attack': { name: 'At. Esp.', rgb: 'c084fc' }, // Purple
  'special-defense': { name: 'Def. Esp.', rgb: 'fb7185' }, // Pink
  speed: { name: 'Velocidad', rgb: 'fbbf24' } // Yellow
};

// Application State
const state = {
  allPokemon: [],      // Holds { name, id, url } for all 1025 Pokemon
  filteredList: [],    // Holds currently filtered list based on type & search
  loadedCount: 0,      // Number of currently loaded cards in the grid
  pageSize: 24,        // Number of Pokemon to load per batch
  isLoading: false,    // True if fetching details
  pokemonDetailsCache: {}, // Caches full details of fetched Pokemon
  activeType: 'all',   // Active type filter
  searchQuery: '',     // Active search query
  sortBy: 'id-asc',    // Sorting order
  typePokemonCache: {} // Caches Pokemon lists per type endpoint
};

// ==========================================================================
// DOM ELEMENTS
// ==========================================================================

const pokemonGrid = document.getElementById('pokemon-grid');
const loadingElement = document.getElementById('loading');
const noResultsElement = document.getElementById('no-results');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const sortSelect = document.getElementById('sort-select');
const typeFiltersContainer = document.getElementById('type-filters');
const pokemonCountText = document.getElementById('pokemon-count');

// Modal Elements
const modalOverlay = document.querySelector('.modal-overlay');
const modalContainer = document.getElementById('pokemon-modal');
const closeModalBtn = document.getElementById('close-modal');
const modalVisual = document.getElementById('modal-visual');
const modalTypeBg = document.getElementById('modal-type-bg');
const modalId = document.getElementById('modal-id');
const modalImg = document.getElementById('modal-img');
const modalName = document.getElementById('modal-name');
const modalTypes = document.getElementById('modal-types');
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// About Tab Info
const infoHeight = document.getElementById('info-height');
const infoWeight = document.getElementById('info-weight');
const infoDescription = document.getElementById('info-description');
const infoExp = document.getElementById('info-exp');
const infoHappiness = document.getElementById('info-happiness');
const infoCaptureRate = document.getElementById('info-capture-rate');
const infoEggGroups = document.getElementById('info-egg-groups');

// Stats Tab Info
const statsBarsContainer = document.getElementById('stats-bars-container');
const statsTotalVal = document.getElementById('stats-total-val');

// Abilities Tab Info
const abilitiesList = document.getElementById('abilities-list');

// Audio Info
const playCryBtn = document.getElementById('play-cry');
const pokemonCry = document.getElementById('pokemon-cry');
const audioContainer = document.getElementById('modal-audio-container');

// ==========================================================================
// INITIALIZATION
// ==========================================================================

window.addEventListener('DOMContentLoaded', async () => {
  setupTypeFilters();
  setupEventListeners();
  await initPokedex();
});

// Create and render type buttons in header
function setupTypeFilters() {
  const fragment = document.createDocumentFragment();
  
  Object.keys(TYPE_COLORS).forEach(type => {
    const btn = document.createElement('button');
    btn.className = 'type-btn';
    btn.dataset.type = type;
    btn.textContent = TYPE_TRANSLATIONS[type];
    fragment.appendChild(btn);
  });
  
  typeFiltersContainer.appendChild(fragment);
}

// Set up UI listeners
function setupEventListeners() {
  // Infinite scroll listener
  window.addEventListener('scroll', handleScroll);
  
  // Search inputs
  searchInput.addEventListener('input', debounce(handleSearch, 300));
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearSearchBtn.classList.remove('visible');
    handleSearch();
  });
  
  // Sorting select
  sortSelect.addEventListener('change', handleSort);
  
  // Type filter clicks
  typeFiltersContainer.addEventListener('click', (e) => {
    if (e.target.classList.contains('type-btn')) {
      document.querySelector('.type-btn.active').classList.remove('active');
      e.target.classList.add('active');
      handleTypeFilter(e.target.dataset.type);
    }
  });

  // Modal events
  closeModalBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
  
  // Modal tab logic
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      document.querySelector('.tab-btn.active').classList.remove('active');
      document.querySelector('.tab-content.active').classList.remove('active');
      
      button.classList.add('active');
      const tabId = `tab-${button.dataset.tab}`;
      document.getElementById(tabId).classList.add('active');
      
      // If we clicked on stats, animate the fills
      if (button.dataset.tab === 'stats') {
        setTimeout(animateStatBars, 50);
      }
    });
  });

  // Audio Play
  playCryBtn.addEventListener('click', () => {
    pokemonCry.play().catch(e => console.log('Audio error:', e));
  });
}

// Fetch master list on load
async function initPokedex() {
  showLoader(true);
  try {
    const res = await fetch(`${API_BASE_URL}/pokemon?limit=${POKEMON_LIMIT}`);
    const data = await res.json();
    
    // Parse results to extract numerical ID
    state.allPokemon = data.results.map(item => {
      const parts = item.url.split('/');
      const id = parseInt(parts[parts.length - 2], 10);
      return {
        name: item.name,
        id: id,
        url: item.url
      };
    });
    
    state.filteredList = [...state.allPokemon];
    applySort();
    
    // Render initial batch
    await loadNextBatch();
  } catch (error) {
    console.error('Error fetching initial Pokémon list:', error);
    pokemonCountText.textContent = 'Error al cargar. Reintenta más tarde.';
  } finally {
    showLoader(false);
  }
}

// ==========================================================================
// PAGINATION & INFINITE SCROLL
// ==========================================================================

async function loadNextBatch() {
  if (state.isLoading || state.loadedCount >= state.filteredList.length) return;
  
  state.isLoading = true;
  showLoader(true);
  
  const nextBatch = state.filteredList.slice(state.loadedCount, state.loadedCount + state.pageSize);
  
  try {
    // Fetch details for all Pokemon in this batch concurrently
    const detailsPromises = nextBatch.map(pokemon => fetchPokemonDetails(pokemon.id, pokemon.name));
    const detailsList = await Promise.all(detailsPromises);
    
    // Render cards
    const fragment = document.createDocumentFragment();
    detailsList.forEach(details => {
      if (details) {
        const card = createPokemonCard(details);
        fragment.appendChild(card);
      }
    });
    
    pokemonGrid.appendChild(fragment);
    state.loadedCount += nextBatch.length;
    updateResultsSummary();
  } catch (error) {
    console.error('Error loading next batch:', error);
  } finally {
    state.isLoading = false;
    showLoader(false);
  }
}

function handleScroll() {
  const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
  
  // If we are within 250px of the bottom, load more
  if (scrollTop + clientHeight >= scrollHeight - 250) {
    loadNextBatch();
  }
}

// Fetch single Pokemon details and cache them
async function fetchPokemonDetails(id, name) {
  const cacheKey = id || name;
  if (state.pokemonDetailsCache[cacheKey]) {
    return state.pokemonDetailsCache[cacheKey];
  }
  
  try {
    const res = await fetch(`${API_BASE_URL}/pokemon/${cacheKey}`);
    const details = await res.json();
    
    // Cache it
    state.pokemonDetailsCache[details.id] = details;
    state.pokemonDetailsCache[details.name] = details;
    
    return details;
  } catch (error) {
    console.error(`Error fetching details for Pokemon ${cacheKey}:`, error);
    return null;
  }
}

// ==========================================================================
// CARD GENERATION
// ==========================================================================

function createPokemonCard(details) {
  const card = document.createElement('div');
  card.className = 'pokemon-card';
  
  const primaryType = details.types[0].type.name;
  const typeColorRGB = TYPE_COLORS[primaryType]?.rgb || '128, 128, 128';
  
  // Set custom CSS variables for color and glow on individual card
  card.style.setProperty('--card-type-color-rgb', typeColorRGB);
  
  // Format ID (e.g. #0001)
  const formattedId = '#' + String(details.id).padStart(4, '0');
  
  // Image (Official Artwork preferred, fallback to front_default)
  const imgUrl = details.sprites.other['official-artwork'].front_default || details.sprites.front_default;
  
  // HTML Structure
  card.innerHTML = `
    <span class="pokemon-id">${formattedId}</span>
    <div class="img-container">
      <img src="${imgUrl}" alt="${details.name}" loading="lazy">
    </div>
    <h3 class="pokemon-name">${details.name}</h3>
    <div class="card-types">
      ${details.types.map(t => `
        <span class="type-badge ${t.type.name}">
          ${TYPE_TRANSLATIONS[t.type.name] || t.type.name}
        </span>
      `).join('')}
    </div>
  `;
  
  // Click event opens the detail modal
  card.addEventListener('click', () => openModal(details));
  
  return card;
}

// ==========================================================================
// SEARCH, SORT & FILTER LOGIC
// ==========================================================================

async function handleSearch() {
  state.searchQuery = searchInput.value.trim().toLowerCase();
  
  if (state.searchQuery) {
    clearSearchBtn.classList.add('visible');
  } else {
    clearSearchBtn.classList.remove('visible');
  }
  
  await applyFilters();
}

async function handleTypeFilter(type) {
  state.activeType = type;
  await applyFilters();
}

function handleSort() {
  state.sortBy = sortSelect.value;
  applySort();
  resetGridAndReload();
}

function applySort() {
  if (state.sortBy === 'id-asc') {
    state.filteredList.sort((a, b) => a.id - b.id);
  } else if (state.sortBy === 'id-desc') {
    state.filteredList.sort((a, b) => b.id - a.id);
  } else if (state.sortBy === 'name-asc') {
    state.filteredList.sort((a, b) => a.name.localeCompare(b.name));
  } else if (state.sortBy === 'name-desc') {
    state.filteredList.sort((a, b) => b.name.localeCompare(a.name));
  }
}

// Core filtering system
async function applyFilters() {
  showLoader(true);
  let baseList = [];
  
  // 1. Filter by Type
  if (state.activeType === 'all') {
    baseList = [...state.allPokemon];
  } else {
    // Fetch and cache the list of Pokemon for the active type
    let typePokemon = state.typePokemonCache[state.activeType];
    
    if (!typePokemon) {
      try {
        const res = await fetch(`${API_BASE_URL}/type/${state.activeType}`);
        const data = await res.json();
        
        typePokemon = data.pokemon.map(p => {
          const parts = p.pokemon.url.split('/');
          const id = parseInt(parts[parts.length - 2], 10);
          return {
            name: p.pokemon.name,
            id: id,
            url: p.pokemon.url
          };
        });
        
        state.typePokemonCache[state.activeType] = typePokemon;
      } catch (error) {
        console.error(`Error loading type list for ${state.activeType}:`, error);
        baseList = [];
      }
    }
    
    baseList = [...(state.typePokemonCache[state.activeType] || [])];
  }
  
  // 2. Filter by Search Query (ID or Name)
  if (state.searchQuery) {
    baseList = baseList.filter(pokemon => {
      return (
        pokemon.name.includes(state.searchQuery) || 
        String(pokemon.id).includes(state.searchQuery)
      );
    });
  }
  
  state.filteredList = baseList;
  applySort();
  resetGridAndReload();
}

function resetGridAndReload() {
  pokemonGrid.innerHTML = '';
  state.loadedCount = 0;
  
  if (state.filteredList.length === 0) {
    noResultsElement.classList.remove('hidden');
    pokemonCountText.textContent = 'Ningún Pokémon coincide con los filtros.';
    showLoader(false);
  } else {
    noResultsElement.classList.add('hidden');
    loadNextBatch();
  }
}

function updateResultsSummary() {
  if (state.filteredList.length === 0) {
    pokemonCountText.textContent = 'Ningún Pokémon encontrado.';
  } else {
    pokemonCountText.textContent = `Mostrando ${state.loadedCount} de ${state.filteredList.length} Pokémon`;
  }
}

// Helper: Show/Hide loaders
function showLoader(show) {
  if (show) {
    loadingElement.classList.remove('hidden');
  } else {
    loadingElement.classList.add('hidden');
  }
}

// Helper: Debounce input
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// ==========================================================================
// MODAL - DETAILED VIEW LOGIC
// ==========================================================================

async function openModal(details) {
  // Set primary type theme
  const primaryType = details.types[0].type.name;
  const color = TYPE_COLORS[primaryType];
  
  // Apply colors to modal overlay CSS custom variables
  modalOverlay.style.setProperty('--modal-type-rgb', color.rgb);
  modalOverlay.style.setProperty('--modal-type-hex', color.hex);
  
  // Reset tabs
  document.querySelector('.tab-btn.active').classList.remove('active');
  document.querySelector('.tab-content.active').classList.remove('active');
  tabButtons[0].classList.add('active'); // 'Sobre Mí'
  tabContents[0].classList.add('active');
  
  // Fill basic details
  modalId.textContent = '#' + String(details.id).padStart(4, '0');
  modalName.textContent = details.name;
  
  // Large high-res image
  const imgUrl = details.sprites.other['official-artwork'].front_default || details.sprites.front_default;
  modalImg.src = imgUrl;
  modalImg.alt = details.name;
  
  // Render type badges
  modalTypes.innerHTML = details.types.map(t => `
    <span class="type-badge ${t.type.name}">
      ${TYPE_TRANSLATIONS[t.type.name] || t.type.name}
    </span>
  `).join('');
  
  // Clear variable elements during loading
  infoHeight.textContent = `${details.height / 10} m`;
  infoWeight.textContent = `${details.weight / 10} kg`;
  infoDescription.textContent = 'Cargando descripción...';
  infoExp.textContent = details.base_experience || '-';
  infoHappiness.textContent = '-';
  infoCaptureRate.textContent = '-';
  infoEggGroups.textContent = '-';
  
  // Set up cry sound
  if (details.cries && (details.cries.latest || details.cries.legacy)) {
    pokemonCry.src = details.cries.latest || details.cries.legacy;
    audioContainer.classList.remove('hidden');
  } else {
    audioContainer.classList.add('hidden');
    pokemonCry.src = '';
  }

  // Populate Stats tab
  renderStatsTab(details.stats);
  
  // Populate Abilities tab basics
  renderAbilitiesTab(details.abilities);

  // Trigger modal visibility animation
  modalOverlay.classList.add('open');
  document.body.style.overflow = 'hidden'; // Lock scrolling
  
  // Fetch asynchronous detailed species and ability descriptions
  loadAsyncModalDetails(details);
}

function closeModal() {
  modalOverlay.classList.remove('open');
  document.body.style.overflow = 'auto'; // Unlock scrolling
  pokemonCry.pause();
  pokemonCry.src = '';
}

// Generate stats display (with clean animation preparation)
function renderStatsTab(stats) {
  statsBarsContainer.innerHTML = '';
  let total = 0;
  
  stats.forEach(s => {
    const config = STATS_CONFIG[s.stat.name] || { name: s.stat.name, rgb: '156, 163, 175' };
    const maxVal = 255; // Max possible base stat roughly
    const percentage = Math.min((s.base_stat / maxVal) * 100, 100);
    total += s.base_stat;
    
    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `
      <span class="stat-name">${config.name}</span>
      <span class="stat-val">${s.base_stat}</span>
      <div class="stat-bar-track">
        <div class="stat-bar-fill" 
             style="--bar-color-rgb: ${config.rgb};" 
             data-width="${percentage}%">
        </div>
      </div>
    `;
    statsBarsContainer.appendChild(row);
  });
  
  statsTotalVal.textContent = total;
}

// Animate the progress bars when switching to the Stats tab
function animateStatBars() {
  const fills = statsBarsContainer.querySelectorAll('.stat-bar-fill');
  fills.forEach(fill => {
    fill.style.width = fill.getAttribute('data-width');
  });
}

// Render basic list of abilities
function renderAbilitiesTab(abilities) {
  abilitiesList.innerHTML = abilities.map(a => `
    <div class="ability-card" id="ability-${a.ability.name}">
      <div class="ability-header">
        <h4 class="ability-name">${a.ability.name.replace('-', ' ')}</h4>
        ${a.is_hidden ? '<span class="ability-badge">Oculta</span>' : ''}
      </div>
      <p class="ability-description" id="ability-desc-${a.ability.name}">Cargando descripción de habilidad...</p>
    </div>
  `).join('');
}

// Fetch secondary info: species flavor text, capture rates, egg groups and ability definitions
async function loadAsyncModalDetails(details) {
  // 1. Fetch Species info
  try {
    const speciesRes = await fetch(details.species.url);
    const speciesData = await speciesRes.json();
    
    // Find Spanish description
    const spanishDesc = speciesData.flavor_text_entries.find(entry => entry.language.name === 'es');
    const englishDesc = speciesData.flavor_text_entries.find(entry => entry.language.name === 'en');
    
    let descriptionText = 'No hay descripción disponible para esta especie.';
    if (spanishDesc) {
      descriptionText = spanishDesc.flavor_text.replace(/\f/g, ' ');
    } else if (englishDesc) {
      descriptionText = englishDesc.flavor_text.replace(/\f/g, ' ');
    }
    
    infoDescription.textContent = descriptionText;
    
    // Capture Rate, Happiness and Egg Groups
    infoHappiness.textContent = speciesData.base_happiness ?? '-';
    infoCaptureRate.textContent = speciesData.capture_rate ? `${Math.round((speciesData.capture_rate / 255) * 100)}% (${speciesData.capture_rate}/255)` : '-';
    
    // Egg Groups Spanish mapping
    const eggGroupsList = speciesData.egg_groups.map(eg => eg.name).join(', ');
    infoEggGroups.textContent = eggGroupsList || 'Desconocido';
  } catch (error) {
    console.error('Error fetching species details:', error);
    infoDescription.textContent = 'Error al cargar la descripción de la especie.';
  }
  
  // 2. Fetch Abilities details
  details.abilities.forEach(async (a) => {
    try {
      const abilityRes = await fetch(a.ability.url);
      const abilityData = await abilityRes.json();
      
      const spanishAbility = abilityData.flavor_text_entries.find(entry => entry.language.name === 'es');
      const englishAbility = abilityData.flavor_text_entries.find(entry => entry.language.name === 'en');
      
      const descEl = document.getElementById(`ability-desc-${a.ability.name}`);
      if (descEl) {
        descEl.textContent = spanishAbility ? spanishAbility.flavor_text : (englishAbility ? englishAbility.flavor_text : 'Sin descripción disponible.');
      }
    } catch (e) {
      console.error(`Error fetching ability description for ${a.ability.name}:`, e);
      const descEl = document.getElementById(`ability-desc-${a.ability.name}`);
      if (descEl) {
        descEl.textContent = 'Error al cargar la descripción de la habilidad.';
      }
    }
  });
}
