import React, { useState, useEffect, useRef, useCallback } from 'react';

// ==========================================================================
// CONFIGURATION & CONSTANTS
// ==========================================================================
const API_BASE_URL = 'https://pokeapi.co/api/v2';
const POKEMON_LIMIT = 1025; // Generation 9 standard count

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

const STATS_CONFIG = {
  hp: { name: 'PS', rgb: '74, 222, 128' },
  attack: { name: 'Ataque', rgb: 'f87171' },
  defense: { name: 'Defensa', rgb: '60a5fa' },
  'special-attack': { name: 'At. Esp.', rgb: 'c084fc' },
  'special-defense': { name: 'Def. Esp.', rgb: 'fb7185' },
  speed: { name: 'Velocidad', rgb: 'fbbf24' }
};

// ==========================================================================
// AJAX UTILITY (XMLHttpRequest Wrapper)
// ==========================================================================
const ajaxGet = (url) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (e) {
          reject(new Error('Failed to parse JSON response'));
        }
      } else {
        reject(new Error(`HTTP error! Status: ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Network connection error'));
    xhr.send();
  });
};

function App() {
  // Master states
  const [allPokemon, setAllPokemon] = useState([]);
  const [filteredList, setFilteredList] = useState([]);
  const [loadedPokemon, setLoadedPokemon] = useState([]);
  const [loadedCount, setLoadedCount] = useState(0);
  
  // Controls & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState('all');
  const [sortBy, setSortBy] = useState('id-asc');
  
  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  
  // Modal states
  const [selectedPokemon, setSelectedPokemon] = useState(null);
  const [selectedSpecies, setSelectedSpecies] = useState(null);
  const [selectedAbilities, setSelectedAbilities] = useState({});
  const [modalLoading, setModalLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('about');
  
  // Refs for caches and locks
  const cache = useRef({});
  const typeCache = useRef({});
  const isLoadingDetails = useRef(false);
  const audioRef = useRef(null);

  // Initialize: load all Pokemon names/IDs index
  useEffect(() => {
    const loadMasterList = async () => {
      try {
        const data = await ajaxGet(`${API_BASE_URL}/pokemon?limit=${POKEMON_LIMIT}`);
        const parsed = data.results.map((item) => {
          const parts = item.url.split('/');
          const id = parseInt(parts[parts.length - 2], 10);
          return { name: item.name, id, url: item.url };
        });
        setAllPokemon(parsed);
        setFilteredList(parsed);
      } catch (err) {
        console.error('Error fetching Pokemon index:', err);
      } finally {
        setInitLoading(false);
      }
    };
    loadMasterList();
  }, []);

  // Filter & Sort logic
  useEffect(() => {
    if (allPokemon.length === 0) return;

    const filterAndSort = async () => {
      setIsLoading(true);
      let baseList = [];

      // 1. Filter by Type
      if (activeType === 'all') {
        baseList = [...allPokemon];
      } else {
        let typeList = typeCache.current[activeType];
        if (!typeList) {
          try {
            const data = await ajaxGet(`${API_BASE_URL}/type/${activeType}`);
            typeList = data.pokemon.map(p => {
              const parts = p.pokemon.url.split('/');
              const id = parseInt(parts[parts.length - 2], 10);
              return { name: p.pokemon.name, id, url: p.pokemon.url };
            });
            typeCache.current[activeType] = typeList;
          } catch (err) {
            console.error(`Error loading type ${activeType}:`, err);
            typeList = [];
          }
        }
        baseList = [...typeList];
      }

      // 2. Filter by search query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        baseList = baseList.filter(p => 
          p.name.includes(query) || String(p.id).includes(query)
        );
      }

      // 3. Sort
      if (sortBy === 'id-asc') {
        baseList.sort((a, b) => a.id - b.id);
      } else if (sortBy === 'id-desc') {
        baseList.sort((a, b) => b.id - a.id);
      } else if (sortBy === 'name-asc') {
        baseList.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sortBy === 'name-desc') {
        baseList.sort((a, b) => b.name.localeCompare(a.name));
      }

      setFilteredList(baseList);
      setLoadedPokemon([]);
      setLoadedCount(0);
    };

    filterAndSort();
  }, [searchQuery, activeType, sortBy, allPokemon]);

  // Load details batch by batch
  const loadNextBatch = useCallback(async () => {
    if (isLoadingDetails.current || filteredList.length === 0) return;
    if (loadedCount >= filteredList.length) return;

    isLoadingDetails.current = true;
    setIsLoading(true);

    const batchSize = 24;
    const nextBatch = filteredList.slice(loadedCount, loadedCount + batchSize);

    try {
      const detailsPromises = nextBatch.map(async (pokemon) => {
        if (cache.current[pokemon.id]) {
          return cache.current[pokemon.id];
        }
        try {
          const details = await ajaxGet(`${API_BASE_URL}/pokemon/${pokemon.id}`);
          cache.current[pokemon.id] = details;
          return details;
        } catch (err) {
          console.error(err);
          return null;
        }
      });

      const detailsList = await Promise.all(detailsPromises);
      const validDetails = detailsList.filter(Boolean);

      setLoadedPokemon(prev => [...prev, ...validDetails]);
      setLoadedCount(prev => prev + nextBatch.length);
    } catch (err) {
      console.error('Error loading next batch:', err);
    } finally {
      isLoadingDetails.current = false;
      setIsLoading(false);
    }
  }, [filteredList, loadedCount]);

  // Trigger initial batch load
  useEffect(() => {
    if (filteredList.length > 0 && loadedCount === 0) {
      loadNextBatch();
    }
  }, [filteredList, loadedCount, loadNextBatch]);

  // Infinite Scroll Event Listener
  useEffect(() => {
    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      if (scrollTop + clientHeight >= scrollHeight - 250) {
        loadNextBatch();
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [loadNextBatch]);

  // Handle open modal details (with extra AJAX fetches)
  const openModal = async (pokemon) => {
    setSelectedPokemon(pokemon);
    setActiveTab('about');
    setModalLoading(true);
    setSelectedSpecies(null);
    setSelectedAbilities({});

    try {
      // 1. Fetch Species info for descriptions
      const speciesData = await ajaxGet(pokemon.species.url);
      setSelectedSpecies(speciesData);

      // 2. Fetch Abilities info
      const abilitiesDesc = {};
      const abilityPromises = pokemon.abilities.map(async (a) => {
        try {
          const abilityData = await ajaxGet(a.ability.url);
          const spanishEntry = abilityData.flavor_text_entries.find(entry => entry.language.name === 'es');
          const englishEntry = abilityData.flavor_text_entries.find(entry => entry.language.name === 'en');
          abilitiesDesc[a.ability.name] = spanishEntry ? spanishEntry.flavor_text : (englishEntry ? englishEntry.flavor_text : 'Sin descripción disponible.');
        } catch (err) {
          console.error(err);
          abilitiesDesc[a.ability.name] = 'Error al cargar descripción.';
        }
      });
      await Promise.all(abilityPromises);
      setSelectedAbilities(abilitiesDesc);
    } catch (err) {
      console.error('Error loading modal async details:', err);
    } finally {
      setModalLoading(false);
    }
  };

  const closeModal = () => {
    setSelectedPokemon(null);
    setSelectedSpecies(null);
    setSelectedAbilities({});
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  const playCry = () => {
    if (audioRef.current) {
      audioRef.current.play().catch(e => console.log('Audio cry error:', e));
    }
  };

  // Compute description text in Spanish or fallback English
  const getDescription = () => {
    if (!selectedSpecies) return 'Cargando descripción...';
    const spanishDesc = selectedSpecies.flavor_text_entries.find(entry => entry.language.name === 'es');
    const englishDesc = selectedSpecies.flavor_text_entries.find(entry => entry.language.name === 'en');
    return spanishDesc 
      ? spanishDesc.flavor_text.replace(/\f/g, ' ') 
      : (englishDesc ? englishDesc.flavor_text.replace(/\f/g, ' ') : 'No hay descripción disponible.');
  };

  const getCaptureRate = () => {
    if (!selectedSpecies || !selectedSpecies.capture_rate) return '-';
    const percent = Math.round((selectedSpecies.capture_rate / 255) * 100);
    return `${percent}% (${selectedSpecies.capture_rate}/255)`;
  };

  const getEggGroups = () => {
    if (!selectedSpecies || !selectedSpecies.egg_groups) return '-';
    return selectedSpecies.egg_groups.map(eg => eg.name).join(', ') || 'Desconocido';
  };

  // Get total stats sum
  const getTotalStats = (stats) => {
    return stats.reduce((sum, s) => sum + s.base_stat, 0);
  };

  const primaryType = selectedPokemon ? selectedPokemon.types[0].type.name : null;
  const modalColor = primaryType ? TYPE_COLORS[primaryType] : null;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {/* Background Ambient Glows */}
      <div className="bg-glow bg-glow-1"></div>
      <div className="bg-glow bg-glow-2"></div>

      {/* Header */}
      <header>
        <div className="header-container">
          <div className="logo">
            <div className="pokeball-icon">
              <div className="pokeball-button"></div>
            </div>
            <h1>Poké<span>Dex</span></h1>
          </div>

          <div className="search-filters">
            <div className="search-box">
              <i className="fas fa-search search-icon"></i>
              <input 
                type="text" 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar Pokémon por nombre o ID..."
              />
              <button 
                onClick={() => setSearchQuery('')}
                className={`clear-btn ${searchQuery ? 'visible' : ''}`}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="sort-box">
              <i className="fas fa-sort-amount-down sort-icon"></i>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="id-asc">Nº Menor Primero</option>
                <option value="id-desc">Nº Mayor Primero</option>
                <option value="name-asc">Nombre (A - Z)</option>
                <option value="name-desc">Nombre (Z - A)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Type Filter Bar */}
        <div className="type-filters-container">
          <div className="type-filters">
            <button 
              className={`type-btn ${activeType === 'all' ? 'active' : ''}`} 
              onClick={() => setActiveType('all')}
            >
              Todos
            </button>
            {Object.keys(TYPE_COLORS).map(type => (
              <button 
                key={type}
                className={`type-btn ${activeType === type ? 'active' : ''}`} 
                data-type={type}
                onClick={() => setActiveType(type)}
              >
                {TYPE_TRANSLATIONS[type]}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <main>
        <div className="pokedex-stats-summary">
          <p>
            {initLoading 
              ? 'Iniciando PokéDex...' 
              : filteredList.length === 0 
                ? 'Ningún Pokémon coincide con los filtros.' 
                : `Mostrando ${loadedCount} de ${filteredList.length} Pokémon`}
          </p>
        </div>

        {/* Pokémon Grid */}
        <div className="pokemon-grid">
          {loadedPokemon.map((details) => {
            const cardPrimaryType = details.types[0].type.name;
            const rgb = TYPE_COLORS[cardPrimaryType]?.rgb || '128, 128, 128';
            const imgUrl = details.sprites.other['official-artwork'].front_default || details.sprites.front_default;
            return (
              <div 
                key={details.id} 
                className="pokemon-card"
                style={{ '--card-type-color-rgb': rgb }}
                onClick={() => openModal(details)}
              >
                <span className="pokemon-id">#{String(details.id).padStart(4, '0')}</span>
                <div className="img-container">
                  <img src={imgUrl} alt={details.name} loading="lazy" />
                </div>
                <h3 className="pokemon-name">{details.name}</h3>
                <div className="card-types">
                  {details.types.map(t => (
                    <span key={t.type.name} className={`type-badge ${t.type.name}`}>
                      {TYPE_TRANSLATIONS[t.type.name] || t.type.name}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Loading Spinner */}
        {(isLoading || initLoading) && (
          <div className="loading-container">
            <div className="loader">
              <div className="pokeball"></div>
            </div>
            <p>{initLoading ? 'Inicializando base de datos...' : 'Buscando en la hierba alta...'}</p>
          </div>
        )}

        {/* No Results View */}
        {!initLoading && filteredList.length === 0 && (
          <div className="no-results">
            <i className="fas fa-search-minus"></i>
            <h3>No se encontraron Pokémon</h3>
            <p>Intenta con otro nombre, número o cambia los filtros de tipo.</p>
          </div>
        )}
      </main>

      {/* Detailed Modal */}
      {selectedPokemon && (
        <div 
          className="modal-overlay open"
          style={{ 
            '--modal-type-rgb': modalColor?.rgb, 
            '--modal-type-hex': modalColor?.hex 
          }}
          onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <div className="modal-container">
            <button className="close-modal" onClick={closeModal}>
              <i className="fas fa-times"></i>
            </button>

            <div className="modal-content">
              {/* Modal Left: Visual Card */}
              <div className="modal-visual">
                <div className="modal-type-bg"></div>
                <span className="modal-id">#{String(selectedPokemon.id).padStart(4, '0')}</span>
                <div className="modal-img-container">
                  <img 
                    src={selectedPokemon.sprites.other['official-artwork'].front_default || selectedPokemon.sprites.front_default} 
                    alt={selectedPokemon.name} 
                    className="modal-pokemon-img"
                  />
                </div>
                <h2 className="modal-name">{selectedPokemon.name}</h2>
                <div className="modal-types">
                  {selectedPokemon.types.map(t => (
                    <span key={t.type.name} className={`type-badge ${t.type.name}`}>
                      {TYPE_TRANSLATIONS[t.type.name] || t.type.name}
                    </span>
                  ))}
                </div>

                {/* Audio Cry */}
                {selectedPokemon.cries && (selectedPokemon.cries.latest || selectedPokemon.cries.legacy) && (
                  <div className="modal-audio-container">
                    <button className="play-cry-btn" onClick={playCry}>
                      <i className="fas fa-volume-up"></i> Escuchar Grito
                    </button>
                    <audio 
                      ref={audioRef} 
                      src={selectedPokemon.cries.latest || selectedPokemon.cries.legacy}
                    />
                  </div>
                )}
              </div>

              {/* Modal Right: Detailed Info */}
              <div className="modal-details">
                {/* Navigation Tabs */}
                <nav className="modal-tabs">
                  <button 
                    className={`tab-btn ${activeTab === 'about' ? 'active' : ''}`}
                    onClick={() => setActiveTab('about')}
                  >
                    Sobre Mí
                  </button>
                  <button 
                    className={`tab-btn ${activeTab === 'stats' ? 'active' : ''}`}
                    onClick={() => setActiveTab('stats')}
                  >
                    Estadísticas
                  </button>
                  <button 
                    className={`tab-btn ${activeTab === 'abilities' ? 'active' : ''}`}
                    onClick={() => setActiveTab('abilities')}
                  >
                    Habilidades
                  </button>
                </nav>

                {/* Tab: About */}
                {activeTab === 'about' && (
                  <div className="tab-content active">
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="info-label"><i className="fas fa-ruler-vertical"></i> Altura</span>
                        <span className="info-value">{selectedPokemon.height / 10} m</span>
                      </div>
                      <div className="info-item">
                        <span className="info-label"><i className="fas fa-weight-hanging"></i> Peso</span>
                        <span className="info-value">{selectedPokemon.weight / 10} kg</span>
                      </div>
                    </div>

                    <div className="description-box">
                      <h3>Descripción Pokédex</h3>
                      <p>{modalLoading ? 'Cargando datos...' : getDescription()}</p>
                    </div>

                    <div className="training-box">
                      <h3>Detalles de Entrenamiento</h3>
                      <div className="training-grid">
                        <div className="training-item">
                          <span className="label">Experiencia Base:</span>
                          <span className="value">{selectedPokemon.base_experience || '-'}</span>
                        </div>
                        <div className="training-item">
                          <span className="label">Felicidad Base:</span>
                          <span className="value">{modalLoading ? '...' : (selectedSpecies?.base_happiness ?? '-')}</span>
                        </div>
                        <div className="training-item">
                          <span className="label">Ratio de Captura:</span>
                          <span className="value">{modalLoading ? '...' : getCaptureRate()}</span>
                        </div>
                        <div className="training-item">
                          <span className="label">Grupo Huevo:</span>
                          <span className="value">{modalLoading ? '...' : getEggGroups()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab: Stats */}
                {activeTab === 'stats' && (
                  <div className="tab-content active">
                    <div className="stats-container">
                      {selectedPokemon.stats.map(s => {
                        const config = STATS_CONFIG[s.stat.name] || { name: s.stat.name, rgb: '156, 163, 175' };
                        const maxVal = 255;
                        const percentage = Math.min((s.base_stat / maxVal) * 100, 100);
                        return (
                          <div key={s.stat.name} className="stat-row">
                            <span class="stat-name">{config.name}</span>
                            <span class="stat-val">{s.base_stat}</span>
                            <div className="stat-bar-track">
                              <div 
                                className="stat-bar-fill"
                                style={{ 
                                  '--bar-color-rgb': config.rgb,
                                  width: `${percentage}%` 
                                }}
                              ></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="stats-summary-box">
                      <div className="total-stats">
                        <span>Total de Stats:</span>
                        <strong>{getTotalStats(selectedPokemon.stats)}</strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab: Abilities */}
                {activeTab === 'abilities' && (
                  <div className="tab-content active">
                    <div className="abilities-list">
                      {selectedPokemon.abilities.map(a => (
                        <div key={a.ability.name} className="ability-card">
                          <div className="ability-header">
                            <h4 className="ability-name">{a.ability.name.replace('-', ' ')}</h4>
                            {a.is_hidden && <span className="ability-badge">Oculta</span>}
                          </div>
                          <p className="ability-description">
                            {modalLoading ? 'Cargando...' : (selectedAbilities[a.ability.name] || 'Cargando...')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer>
        <p>Creado con <i className="fas fa-heart"></i> y alimentado por <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">PokeAPI</a></p>
      </footer>
    </div>
  );
}

export default App;
