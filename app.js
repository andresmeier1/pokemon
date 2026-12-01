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

const TYPE_ICON_PATHS = {
    fire: "M12 2c2 3.5 5.5 6 5.5 10.2A5.5 5.5 0 1 1 6.5 12.2C6.5 9.6 8 7.5 9.5 6c.2 1.8 1.1 2.8 2.2 3.2C11.2 6.8 11.6 4.4 12 2z",
    water: "M12 2.5C8.5 7.5 6 10.9 6 14a6 6 0 0 0 12 0c0-3.1-2.5-6.5-6-11.5z",
    grass: "M19 4C11 4 6 8.5 6 15.5c0 1.3.3 2.5.8 3.5 4.2-.8 8.2-3.5 10.6-7.6C18.6 9.3 19 6.8 19 4zM6 19l7-7",
    electric: "M13.5 2L5 13h6l-1.5 9L19 11h-6l.5-9z",
    psychic: "M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    fighting: "M7 11V7a2 2 0 0 1 4 0v2h2V6a2 2 0 0 1 4 0v5h1.5a1.5 1.5 0 0 1 1.5 1.5V15a6 6 0 0 1-6 6h-2a5 5 0 0 1-5-5v-5z",
    poison: "M12 3a6 6 0 0 0-4.2 10.3L9 15v3h6v-3l1.2-1.7A6 6 0 0 0 12 3zm-2 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm4 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2z",
    ground: "M3 18h18l-4-7-3.5 4L10 9 3 18z",
    flying: "M21 5c-4 1-7.5 3.5-9.5 7-2.2-.8-5-.5-7.5 1.2 2.4.7 4 2 5 3.8 2.8 0 5.6-1 8-3 2.2-1.9 3.6-5 4-9z",
    bug: "M12 6a4 4 0 0 1 4 4v5a4 4 0 0 1-8 0v-5a4 4 0 0 1 4-4zm-6 3l2 1m10-1l-2 1M5 14h3m8 0h3M6 19l2.5-1.5M18 19l-2.5-1.5",
    rock: "M6 19L3 12l5-7h8l5 7-3 7H6z",
    ghost: "M12 3a7 7 0 0 0-7 7v10l2.5-2 2.5 2 2-2 2 2 2.5-2 2.5 2V10a7 7 0 0 0-7-7zm-2.5 8a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm5 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4z",
    ice: "M12 2v20M4.9 6l14.2 12M19.1 6L4.9 18",
    dragon: "M12 2l3 5 5-2-2 5 4 4-6 1-1 6-3-4-3 4-1-6-6-1 4-4-2-5 5 2 3-5z",
    fairy: "M12 2l2.4 6.6L21 9l-5 4.3L17.6 20 12 16.3 6.4 20 8 13.3 3 9l6.6-.4L12 2z",
    steel: "M12 3l7 4v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V7l7-4z",
    normal: "M12 3l2.6 5.6 6.2.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.2-.8L12 3z"
};

function getStat(stats, statName) {
    return stats.find((entry) => entry.stat.name === statName)?.base_stat ?? 0;
}

function formatSlug(slug) {
    return slug.replace(/-/g, " ");
}

/**
 * Picks up to two signature level-up moves from the PokeAPI moves list.
 */
function extractSignatureMoves(moves = []) {
    const scored = moves
        .map((entry) => {
            const levelDetails = entry.version_group_details.filter(
                (detail) => detail.move_learn_method.name === "level-up"
            );
            const gen1Detail = levelDetails.find(
                (detail) => detail.version_group.name === "red-blue" || detail.version_group.name === "yellow"
            );
            const bestDetail = gen1Detail ?? levelDetails[0];
            return {
                name: formatSlug(entry.move.name),
                isLevelUp: Boolean(bestDetail),
                isGen1: Boolean(gen1Detail),
                level: bestDetail?.level_learned_at ?? 999
            };
        })
        .sort((a, b) => {
            if (a.isGen1 !== b.isGen1) return a.isGen1 ? -1 : 1;
            if (a.isLevelUp !== b.isLevelUp) return a.isLevelUp ? -1 : 1;
            return a.level - b.level;
        });

    return scored.slice(0, 2).map((entry) => entry.name);
}

/**
 * Maps raw PokeAPI payload into the smaller view model needed by the card.
 */
function mapPokemonData(raw) {
    const primaryAbility = raw.abilities?.[0]?.ability?.name;
    return {
        id: raw.id,
        name: formatSlug(raw.name),
        hp: getStat(raw.stats, "hp"),
        attack: getStat(raw.stats, "attack"),
        defense: getStat(raw.stats, "defense"),
        speed: getStat(raw.stats, "speed"),
        types: raw.types.map((entry) => entry.type.name),
        ability: primaryAbility ? formatSlug(primaryAbility) : null,
        moves: extractSignatureMoves(raw.moves),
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

function renderPokemonList(list) {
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
    renderListStatus("Scanning Pokedex...");

    try {
        const list = await fetchGen1ByType(type);
        if (requestId !== latestTypeRequestId) {
            return;
        }
        renderPokemonList(list);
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

function createTypeOrb(type, size = "md") {
    const orb = createElement("span", `energy-orb energy-orb--${size} type-badge--${type}`);
    orb.title = type;
    orb.setAttribute("aria-hidden", "true");

    const svgNs = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "energy-orb-icon");

    const path = document.createElementNS(svgNs, "path");
    path.setAttribute("d", TYPE_ICON_PATHS[type] ?? TYPE_ICON_PATHS.normal);
    svg.append(path);
    orb.append(svg);
    return orb;
}

function renderPokemonCard(pokemon) {
    const primaryType = pokemon.types[0] ?? "normal";
    const secondaryType = pokemon.types[1] ?? primaryType;
    const card = createElement("article", `pokemon-card pokemon-card--${primaryType}`);

    const header = createElement("header", "card-header");
    const titleGroup = createElement("div", "card-title-group");
    titleGroup.append(
        createElement("span", "card-stage", "POKÉMON"),
        createElement("h2", "card-name", pokemon.name)
    );

    const hpGroup = createElement("div", "card-hp-group");
    const hpText = createElement("span", "card-hp");
    hpText.append(
        createElement("span", "card-hp-label", "HP"),
        createElement("span", "card-hp-value", String(pokemon.hp))
    );
    hpGroup.append(hpText, createTypeOrb(primaryType, "md"));
    header.append(titleGroup, hpGroup);

    const frame = createElement(
        "div",
        `card-artwork-frame card-artwork-frame--${primaryType}`
    );
    if (pokemon.image) {
        const img = createElement("img", "card-artwork");
        img.src = pokemon.image;
        img.alt = `${pokemon.name} official artwork`;
        frame.append(img);
    }

    const paddedId = String(pokemon.id).padStart(3, "0");
    const typeLabel = pokemon.types.map((t) => t.toUpperCase()).join(" / ");
    const meta = createElement(
        "p",
        "card-meta",
        `NO. ${paddedId}  ${typeLabel}  HT: ${pokemon.heightMeters}m  WT: ${pokemon.weightKg}kg`
    );

    const movesSection = createElement("div", "card-moves");
    if (pokemon.ability) {
        const abilityRow = createElement("div", "card-ability");
        abilityRow.append(
            createElement("span", "ability-pill", "ABILITY"),
            createElement("span", "ability-name", pokemon.ability)
        );
        movesSection.append(abilityRow);
    }

    pokemon.moves.forEach((moveName, index) => {
        const moveRow = createElement("div", "move-row");
        const energyCost = createElement("div", "move-energy");
        energyCost.append(createTypeOrb(index === 0 ? primaryType : secondaryType, "sm"));
        if (index === 1) {
            energyCost.append(createTypeOrb("normal", "sm"));
        }
        moveRow.append(energyCost, createElement("span", "move-name", moveName));
        movesSection.append(moveRow);
    });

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

    const footer = createElement("footer", "card-footer");
    footer.append(
        createElement("span", "card-set", "GEN 1 • KANTO"),
        createElement("span", "card-number", `${paddedId}/${MAX_GEN1_ID} ★`)
    );

    card.append(header, frame, meta, movesSection, statsGrid, footer);

    card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty("--holo-x", `${x.toFixed(1)}%`);
        card.style.setProperty("--holo-y", `${y.toFixed(1)}%`);
    });

    card.addEventListener("pointerleave", () => {
        card.style.removeProperty("--holo-x");
        card.style.removeProperty("--holo-y");
    });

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
