const POKEAPI_BASE_URL = "https://pokeapi.co/api/v2";
const MAX_GEN1_ID = 151;
const MOBILE_BREAKPOINT = "(max-width: 780px)";
const GEN1_TYPES = [
    "fire",
    "water",
    "grass",
    "electric",
    "normal",
    "psychic",
    "fighting",
    "poison",
    "ground",
    "flying",
    "bug",
    "rock",
    "ghost",
    "ice",
    "dragon",
    "fairy",
    "steel"
];

const form = document.getElementById("pokemon-form");
const typeButtonsContainer = document.getElementById("type-buttons");
const screenHeading = document.getElementById("screen-heading");
const pokemonListContainer = document.getElementById("pokemon-list");
const resultContainer = document.getElementById("pokemon-result");
const submitButton = form.querySelector('button[type="submit"]');
const randomButton = document.getElementById("random-btn");

const typePokemonCache = new Map();
const pokemonCache = new Map();
let activeType = GEN1_TYPES[0];
let latestTypeRequestId = 0;

/**
 * Fetches JSON from a PokeAPI endpoint and throws on non-2xx responses.
 */
async function fetchJson(url, errorLabel) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Could not load ${errorLabel} (HTTP ${response.status}).`);
    }
    return response.json();
}

/**
 * Fetches and caches raw Pokemon data from PokeAPI by name or numeric ID.
 */
async function fetchPokemon(identifier) {
    const key = String(identifier).toLowerCase();
    if (pokemonCache.has(key)) {
        return pokemonCache.get(key);
    }

    const data = await fetchJson(
        `${POKEAPI_BASE_URL}/pokemon/${encodeURIComponent(key)}`,
        `"${identifier}"`
    );
    pokemonCache.set(key, data);
    return data;
}

/**
 * Extracts the numeric Pokemon ID from a PokeAPI resource URL.
 */
function extractPokemonId(url) {
    const match = /\/pokemon\/(\d+)\/?$/.exec(url);
    return match ? Number(match[1]) : null;
}

/**
 * Fetches and caches Gen 1 (#1-#151) Pokemon entries for a given type.
 */
async function fetchGen1ByType(type) {
    if (typePokemonCache.has(type)) {
        return typePokemonCache.get(type);
    }

    const data = await fetchJson(
        `${POKEAPI_BASE_URL}/type/${encodeURIComponent(type)}`,
        `type "${type}"`
    );

    const list = data.pokemon
        .map((entry) => ({
            id: extractPokemonId(entry.pokemon.url),
            name: entry.pokemon.name
        }))
        .filter((entry) => entry.id !== null && entry.id >= 1 && entry.id <= MAX_GEN1_ID)
        .sort((a, b) => a.id - b.id);

    typePokemonCache.set(type, list);
    return list;
}

function getRandomGen1Id() {
    return Math.floor(Math.random() * MAX_GEN1_ID) + 1;
}

function getStat(stats, statName) {
    return stats.find((entry) => entry.stat.name === statName)?.base_stat ?? 0;
}

/**
 * Maps raw PokeAPI payload into the smaller view model needed by the card.
 */
function mapPokemonData(raw) {
    return {
        id: raw.id,
        name: raw.name,
        hp: getStat(raw.stats, "hp"),
        attack: getStat(raw.stats, "attack"),
        defense: getStat(raw.stats, "defense"),
        speed: getStat(raw.stats, "speed"),
        types: raw.types.map((entry) => entry.type.name),
        heightMeters: (raw.height / 10).toFixed(1),
        weightKg: (raw.weight / 10).toFixed(1),
        image:
            raw.sprites.other?.["official-artwork"]?.front_default ??
            raw.sprites.front_default ??
            ""
    };
}

function createElement(tag, className, textContent) {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (textContent !== undefined) {
        element.textContent = textContent;
    }
    return element;
}

function renderStatus(message, isError = false) {
    const status = createElement(
        "p",
        isError ? "status-message status-message--error" : "status-message",
        message
    );
    resultContainer.replaceChildren(status);
}

function renderListStatus(message, isError = false) {
    const status = createElement(
        "p",
        isError ? "screen-status screen-status--error" : "screen-status",
        message
    );
    pokemonListContainer.replaceChildren(status);
}

function renderTypeButtons() {
    const fragment = document.createDocumentFragment();

    for (const type of GEN1_TYPES) {
        const button = createElement(
            "button",
            `type-pill type-badge--${type}${type === activeType ? " is-active" : ""}`,
            type
        );
        button.type = "button";
        button.dataset.type = type;
        button.setAttribute("aria-pressed", String(type === activeType));
        fragment.append(button);
    }

    typeButtonsContainer.replaceChildren(fragment);
}

function renderPokemonList(type, list) {
    screenHeading.textContent = `2. ${type.toUpperCase()} (${list.length})`;

    if (list.length === 0) {
        renderListStatus("No Gen 1 Pokemon found for this type.");
        return;
    }

    const fragment = document.createDocumentFragment();

    list.forEach((entry, index) => {
        const option = createElement("label", "pokedex-entry");
        const input = createElement("input");
        input.type = "radio";
        input.name = "pokemon";
        input.value = entry.name;
        input.id = `pokemon-${entry.id}`;
        if (index === 0) {
            input.required = true;
            input.checked = true;
        }

        const number = createElement("span", "entry-id", `#${String(entry.id).padStart(3, "0")}`);
        const name = createElement("span", "entry-name", entry.name);
        option.append(input, number, name);
        fragment.append(option);
    });

    pokemonListContainer.replaceChildren(fragment);
}

async function selectType(type) {
    activeType = type;
    renderTypeButtons();

    const requestId = ++latestTypeRequestId;
    screenHeading.textContent = `2. ${type.toUpperCase()}`;
    renderListStatus("Scanning Pokedex...");

    try {
        const list = await fetchGen1ByType(type);
        if (requestId !== latestTypeRequestId) {
            return;
        }
        renderPokemonList(type, list);
    } catch (error) {
        if (requestId !== latestTypeRequestId) {
            return;
        }
        renderListStatus(
            error instanceof Error ? error.message : "Failed to load type list.",
            true
        );
    }
}

function renderPokemonCard(pokemon) {
    const primaryType = pokemon.types[0] ?? "normal";
    const card = createElement("article", `pokemon-card pokemon-card--${primaryType}`);

    const header = createElement("header", "card-header");
    header.append(
        createElement("h2", "card-name", pokemon.name),
        createElement("span", "card-hp", `HP ${pokemon.hp}`)
    );

    const frame = createElement("div", "card-artwork-frame");
    if (pokemon.image) {
        const img = createElement("img", "card-artwork");
        img.src = pokemon.image;
        img.alt = `${pokemon.name} official artwork`;
        frame.append(img);
    }

    const paddedId = String(pokemon.id).padStart(3, "0");
    const meta = createElement(
        "p",
        "card-meta",
        `#${paddedId} • Height: ${pokemon.heightMeters} m • Weight: ${pokemon.weightKg} kg`
    );

    const typesList = createElement("div", "card-types");
    for (const type of pokemon.types) {
        typesList.append(createElement("span", `type-badge type-badge--${type}`, type));
    }

    const statsGrid = createElement("div", "card-stats");
    const displayedStats = [
        ["ATK", pokemon.attack],
        ["DEF", pokemon.defense],
        ["SPD", pokemon.speed]
    ];
    for (const [label, value] of displayedStats) {
        const statItem = createElement("div", "stat-item");
        statItem.append(
            createElement("span", "stat-label", label),
            createElement("span", "stat-value", String(value))
        );
        statsGrid.append(statItem);
    }

    card.append(header, frame, meta, typesList, statsGrid);
    resultContainer.replaceChildren(card);
}

function scrollToResultOnMobile() {
    if (!window.matchMedia(MOBILE_BREAKPOINT).matches) {
        return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
        resultContainer.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "end"
        });
    });
}

async function loadPokemon(identifier) {
    submitButton.disabled = true;
    randomButton.disabled = true;
    renderStatus("Loading Pokemon...");

    try {
        const raw = await fetchPokemon(identifier);
        const pokemon = mapPokemonData(raw);
        renderPokemonCard(pokemon);
        scrollToResultOnMobile();
    } catch (error) {
        renderStatus(error instanceof Error ? error.message : "Failed to fetch Pokemon.", true);
    } finally {
        submitButton.disabled = false;
        randomButton.disabled = false;
    }
}

typeButtonsContainer.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-type]");
    if (!button) {
        return;
    }
    const { type } = button.dataset;
    if (type && type !== activeType) {
        selectType(type);
    }
});

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const selected = new FormData(form).get("pokemon");
    if (typeof selected !== "string" || !selected) {
        renderStatus("Please select a Pokemon first.", true);
        return;
    }

    loadPokemon(selected);
});

randomButton.addEventListener("click", () => {
    loadPokemon(getRandomGen1Id());
});

selectType(activeType);
