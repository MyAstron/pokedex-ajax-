# PokéDex Interactiva en React con AJAX (Gen 1-9)

Una aplicación web moderna, responsiva y de alto rendimiento que recrea una base de datos de Pokémon (PokéDex) completa. El proyecto está construido sobre **React (Vite)** y realiza todas sus consultas de datos del servidor a través de **AJAX nativo (`XMLHttpRequest`)** envuelto en Promesas de JavaScript.

---

## 🚀 Mejoras Significativas al migrar a React

La migración desde HTML/JS clásico a React proporciona beneficios de arquitectura y experiencia de usuario (UX):

1. **Estado Centralizado y Reactivo:** En lugar de sincronizar manualmente las variables y el DOM, React utiliza Hooks (`useState`, `useEffect`). Cualquier cambio en la consulta de búsqueda, el ordenamiento o el tipo de filtro recalculador refresca la interfaz automáticamente sin recargar la página.
2. **Sintaxis Declarativa (JSX):** Eliminamos la inyección directa y propensa a errores de HTML de forma textual (`innerHTML`). La estructura de los componentes se describe directamente en el código de JavaScript de manera limpia y mantenible.
3. **Caché en Memoria Eficiente:** Usando referencias de React (`useRef`), la aplicación almacena los detalles de cada Pokémon y tipo ya consultados. Esto previene peticiones duplicadas y reduce drásticamente el consumo de ancho de banda y la tasa de peticiones a la API.
4. **Virtualización del DOM:** React maneja un DOM Virtual (Virtual DOM). Al actualizar, añadir o reordenar tarjetas de Pokémon en la cuadrícula, React calcula el conjunto mínimo de cambios necesarios y actualiza solo las partes modificadas, asegurando una tasa constante de 60 FPS en las animaciones.

---

## 🔄 Comparativa de Código: Clásico vs. React + AJAX

### 1. Inyección en el DOM e Interfaz
* **Clásico (Manipulación manual):**
  Se requería crear nodos de elemento uno a uno, rellenar su estructura textual con variables interpoladas en strings y colgarlos en el contenedor principal usando operaciones pesadas del DOM:
  ```javascript
  const card = document.createElement('div');
  card.className = 'pokemon-card';
  card.innerHTML = `<h3 class="pokemon-name">${details.name}</h3>`;
  pokemonGrid.appendChild(card);
  ```
* **React + JSX (Renderizado declarativo):**
  El HTML se escribe de forma natural dentro del código JS. React se encarga de instanciar y sincronizar los nodos físicos del navegador iterando directamente sobre la lista de estado:
  ```jsx
  <div className="pokemon-grid">
    {loadedPokemon.map((details) => (
      <div key={details.id} className="pokemon-card">
        <h3 className="pokemon-name">{details.name}</h3>
      </div>
    ))}
  </div>
  ```

### 2. Boilerplate de Entrada
* **Clásico:** Requería que el archivo `index.html` definiera de forma rígida cada una de las secciones, contenedores de tarjetas, modales ocultos con sus respectivos inputs de formularios y divs de carga.
* **React:** El HTML principal ([index.html](file:///home/cris_sic/Desktop/pokedex/index.html)) es una plantilla mínima de 15 líneas que únicamente define el punto de anclaje (`#root`). Toda la estructura de navegación, filtros y modales es inyectada dinámicamente según el estado de la aplicación.

---

## 🛠️ Demostración del Uso Correcto de AJAX (`XMLHttpRequest`)

Para demostrar los fundamentos de la transferencia asíncrona de datos sin depender de APIs modernas como `fetch`, el proyecto implementa un adaptador de **AJAX nativo** con soporte para la sintaxis moderna `async/await`.

### Implementación del Adaptador AJAX
La función `ajaxGet` envuelve al objeto clásico `XMLHttpRequest` en una `Promise` para evitar bloqueos del hilo principal del navegador:

```javascript
const ajaxGet = (url) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true); // Tercer argumento 'true' habilita la asincronía
    
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText)); // Resuelve la data parseada a JSON
        } catch (e) {
          reject(new Error('Failed to parse JSON response'));
        }
      } else {
        reject(new Error(`HTTP error! Status: ${xhr.status}`));
      }
    };
    
    xhr.onerror = () => reject(new Error('Network connection error'));
    xhr.send(); // Dispara la solicitud HTTP asíncrona
  });
};
```

---

## 🧠 Funcionamiento Lógico y Algorítmico

El motor de la PokéDex se basa en un flujo algorítmico optimizado para mitigar el cuello de botella de la red:

```
[Inicio de App] ──> Petición AJAX (Index 1025 Pokémon) ──> Guarda lista ligera en Memoria
                                                                     │
  ┌──────────────────────────────────────────────────────────────────┘
  ▼
[Filtros / Búsqueda / Orden] ──> Aplica lógica local ──> Crea Lista Filtrada de IDs
                                                                     │
  ┌──────────────────────────────────────────────────────────────────┘
  ▼
[Carga de Tarjetas] ──> Divide lista (lotes de 24) ──> AJAX Concurrente (Promise.all) ──> Renderiza
                                                                     │
  ┌──────────────────────────────────────────────────────────────────┘
  ▼
[Scroll / Scroll Infinito] ──> Detecta proximidad al fondo ──> Carga siguiente lote de 24
```

### 1. Indexación Inicial en Memoria
Al arrancar la aplicación, se realiza una sola petición AJAX liviana al endpoint `/pokemon?limit=1025`. Esto descarga una lista de nombres e IDs de todos los Pokémon sin descargar imágenes ni estadísticas. Almacenar este índice permite que las búsquedas por teclado y los filtros de ordenamiento sean **instantáneos y locales**, eliminando la necesidad de consultar la API en cada pulsación de tecla.

### 2. Carga Concurrente por Lotes (Paginación Dinámica)
Descargar los detalles de miles de Pokémon a la vez congelaría el navegador. La aplicación implementa paginación:
* Se define un tamaño de lote (`batchSize = 24`).
* Cuando la aplicación necesita renderizar un segmento, realiza peticiones AJAX en paralelo solo para ese lote mediante `Promise.all`:
  ```javascript
  const detailsPromises = nextBatch.map(pokemon => ajaxGet(pokemon.url));
  const detailsList = await Promise.all(detailsPromises);
  ```
* Esto aprovecha la concurrencia HTTP del navegador, cargando las tarjetas en menos de medio segundo.

### 3. Algoritmo de Scroll Infinito
Para automatizar la carga de elementos a medida que el usuario navega, se añade un listener al scroll del navegador:
* Se comparan las métricas de altura del viewport:
  $$\text{Posición Scroll} + \text{Altura Pantalla} \ge \text{Altura Total del Documento} - 250\text{px}$$
* Si la condición se cumple y no hay ninguna petición en curso, se dispara la carga del siguiente lote de 24 Pokémon.

### 4. Filtros y Búsqueda Combinada
El sistema sincroniza la búsqueda de texto y filtros por tipo:
* Si el tipo es `'all'`, el origen es la lista indexada. Si es un tipo elemental (ej. `'fire'`), se consulta el endpoint de ese tipo en la API (`/type/fire`), se obtiene su lista de IDs y se establece como la lista de origen.
* Luego, se aplica el filtro por caracteres del buscador y se ordena (ID o alfabético).
* Finalmente, se limpia la pantalla y se inicia la carga del primer lote de 24 para esta nueva lista.

---

## 📡 Uso de la PokéAPI

La aplicación interactúa con los siguientes endpoints de [PokeAPI](https://pokeapi.co/):

1. **`GET /pokemon?limit=1025`**: Descarga la lista maestra indexada (Nombre, URL de detalle).
2. **`GET /pokemon/{id_o_nombre}`**: Devuelve la información física base (altura, peso, experiencia), tipos elementales, estadísticas base de batalla (PS, Ataque, Defensa, Velocidad), habilidades y el archivo de audio con su grito.
3. **`GET /type/{nombre_tipo}`**: Lista todos los Pokémon pertenecientes a un elemento (ej. agua, volador) para filtrado por tipos.
4. **`GET /pokemon-species/{id}`** *(Carga Diferida)*: Se consulta únicamente al abrir el modal de detalles de un Pokémon para extraer su texto descriptivo en español e información de crianza.
5. **`GET /ability/{url_habilidad}`** *(Carga Diferida)*: Se consulta asíncronamente al abrir la pestaña de habilidades en el modal de detalles para obtener la descripción exacta del efecto de la habilidad.

---

## 📦 Instalación y Ejecución Local

Para levantar el entorno de desarrollo y probar la aplicación en tu computadora:

1. **Instalar Dependencias:**
   Ingresa a la carpeta del proyecto y descarga los paquetes de React y Vite:
   ```bash
   cd /home/cris_sic/Desktop/pokedex
   npm install
   ```

2. **Iniciar Servidor de Desarrollo:**
   Arranca el compilador en tiempo real de Vite:
   ```bash
   npm run dev
   ```
   Abre tu navegador en la dirección indicada en la terminal (usualmente `http://localhost:5173/`).

3. **Construir para Producción:**
   Para compilar el proyecto a HTML/CSS/JS puros y optimizados:
   ```bash
   npm run build
   ```
   El resultado estará disponible en la carpeta `/dist`, listo para ser subido a GitHub Pages, Vercel o Netlify.
