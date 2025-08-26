// --- CONFIGURAÇÃO E DEFINIÇÕES ---
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const apiKey = "";

const LEVELS = [
    { goalType: 'score', goalValue: 1000, itemSpeed: 1, bombChance: 0.15, packChance: 0.1 },
    { goalType: 'slice', goalValue: 50, itemSpeed: 1.1, bombChance: 0.2, packChance: 0.15 },
    { goalType: 'slice_pack', goalValue: 5, itemSpeed: 1.2, bombChance: 0.2, packChance: 0.25 },
    { goalType: 'score', goalValue: 5000, itemSpeed: 1.3, bombChance: 0.25, packChance: 0.2 },
    { goalType: 'slice', goalValue: 100, itemSpeed: 1.4, bombChance: 0.25, packChance: 0.25 },
    { goalType: 'boss', goalValue: 1, name: "Melancia Titânica 🍉" }
];

const MISSIONS = {
    slice_500_fruits: { title: "Corte 500 frutas", goal: 500, reward: { xp: 200, coins: 50 } },
    slice_20_packs: { title: "Corte 20 Potes de Frutas", goal: 20, reward: { xp: 150, coins: 100 } },
    reach_level_3: { title: "Alcançe o Nível 3", goal: 3, reward: { xp: 100, coins: 20 } },
};

const SHOP_ITEMS = {
    backgrounds: [
        { id: 'bg_default', name: 'Dojo Clássico', price: 0, style: '#4a3a3a' },
        { id: 'bg_zen', name: 'Jardim Zen', price: 500, style: '#d1e7dd' },
        { id: 'bg_night', name: 'Céu Noturno', price: 1000, style: '#2c3e50' },
    ]
};

let playerData, gameMode, currentLevelIndex, score, levelProgress, items, particles, slicePoints, isSlicing, isGameRunning, boss;
const gravity = 0.15;
const foods = ['🍎', '🍌', '🍉', '🍇', '🍓', '🥝', '🍍', '🍑', '🍕', '🍣', '🍩', '🌮'];
const bomb = '💣';
const fruitPack = '🏺';

// --- INICIALIZAÇÃO E DADOS ---
function init() {
    loadPlayerData();
    updateHomeScreen();
    setupEventListeners();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

function loadPlayerData() {
    const savedData = localStorage.getItem('fruitNinjaImperialData');
    if (savedData) {
        playerData = JSON.parse(savedData);
        if (!playerData.aiMissions) {
            playerData.aiMissions = [];
        }
    } else {
        playerData = {
            level: 1, xp: 0, coins: 0, dojoName: "Dojo do Vento Veloz",
            unlockedLevel: 1,
            ownedBackgrounds: ['bg_default'], equippedBackground: 'bg_default',
            missionProgress: { slice_500_fruits: 0, slice_20_packs: 0, reach_level_3: 1 },
            completedMissions: [], aiMissions: [],
        };
    }
}

function savePlayerData() { localStorage.setItem('fruitNinjaImperialData', JSON.stringify(playerData)); }

function addXp(amount) {
    const xpForNextLevel = 100 * playerData.level;
    playerData.xp += amount;
    if (playerData.xp >= xpForNextLevel) {
        playerData.level++;
        playerData.xp -= xpForNextLevel;
    }
    savePlayerData();
}

// --- GERENCIAMENTO DE TELAS E UI ---
function switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(screenId).classList.remove('hidden');
}

function updateHomeScreen() {
    document.getElementById('player-level').textContent = `Nível ${playerData.level}`;
    document.getElementById('player-coins').textContent = `🪙 ${playerData.coins}`;
    document.getElementById('dojo-name').textContent = playerData.dojoName;
    const xpForNextLevel = 100 * playerData.level;
    const xpPercentage = (playerData.xp / xpForNextLevel) * 100;
    document.getElementById('xp-bar').style.width = `${xpPercentage}%`;
}

function updateMissionsModal() {
    const list = document.getElementById('missions-list');
    list.innerHTML = '';
    for (const id in MISSIONS) {
        renderMission(id, MISSIONS[id], playerData.missionProgress[id] || 0, list);
    }
    playerData.aiMissions.forEach(mission => {
        renderMission(mission.id, mission, mission.progress || 0, list);
    });
}

function renderMission(id, mission, progress, container) {
    const percentage = Math.min((progress / mission.goal) * 100, 100);
    const isCompleted = playerData.completedMissions.includes(id);

    const missionEl = document.createElement('div');
    missionEl.className = 'mission' + (isCompleted ? ' completed' : '');
    missionEl.innerHTML = `
        <div class="mission-title">${mission.title} (${progress}/${mission.goal})</div>
        <div class="mission-progress-bar-container">
            <div class="mission-progress-bar" style="width: ${percentage}%"></div>
        </div>
    `;
    container.appendChild(missionEl);
}

function renderLevelSelect() {
    const grid = document.getElementById('level-grid');
    grid.innerHTML = '';
    LEVELS.forEach((level, index) => {
        const isLocked = (index + 1) > playerData.unlockedLevel;
        const card = document.createElement('div');
        card.className = `level-card ${isLocked ? 'locked' : ''} ${level.goalType === 'boss' ? 'boss-level' : ''}`;
        card.innerHTML = `<div class="level-number">${level.goalType === 'boss' ? 'Chefe' : index + 1}</div><div class="level-goal-text">${level.name || `${level.goalType}: ${level.goalValue}`}</div>`;
        if (!isLocked) {
            card.onclick = () => startGame('level', index);
        }
        grid.appendChild(card);
    });
    const endlessCard = document.createElement('div');
    endlessCard.className = 'level-card';
    endlessCard.innerHTML = `<div class="level-number">♾️</div><div class="level-goal-text">Modo Infinito</div>`;
    endlessCard.onclick = () => startGame('endless');
    grid.appendChild(endlessCard);
}

function renderShop() {
    const grid = document.getElementById('shop-grid');
    grid.innerHTML = '';
    SHOP_ITEMS.backgrounds.forEach(item => {
        const isOwned = playerData.ownedBackgrounds.includes(item.id);
        const isEquipped = playerData.equippedBackground === item.id;
        const card = document.createElement('div');
        card.className = `shop-item ${isOwned ? 'owned' : ''} ${isEquipped ? 'equipped' : ''}`;
        card.innerHTML = `
            <div class="shop-item-preview" style="background: ${item.style}"></div>
            <div>${item.name}</div>
            <div class="shop-item-price">${isOwned ? 'Comprado' : `🪙 ${item.price}`}</div>
        `;
        card.onclick = () => handleShopInteraction(item);
        grid.appendChild(card);
    });
}

function handleShopInteraction(item) {
    const isOwned = playerData.ownedBackgrounds.includes(item.id);
    if (isOwned) {
        playerData.equippedBackground = item.id;
    } else {
        if (playerData.coins >= item.price) {
            playerData.coins -= item.price;
            playerData.ownedBackgrounds.push(item.id);
            playerData.equippedBackground = item.id;
            updateHomeScreen();
        } else {
            alert("Moedas insuficientes!");
        }
    }
    savePlayerData();
    renderShop();
}

// --- LÓGICA DO JOGO ---
function startGame(mode, levelIndex = 0) {
    gameMode = mode;
    currentLevelIndex = levelIndex;
    score = 0; levelProgress = 0; items = []; particles = []; slicePoints = []; boss = null;
    isSlicing = false; isGameRunning = true;

    document.getElementById('score').textContent = score;
    document.getElementById('boss-hp-bar-container').style.display = 'none';
    updateLevelGoalDisplay();
    switchScreen('game-screen');

    if (gameMode === 'level' && LEVELS[currentLevelIndex].goalType === 'boss') {
        setupBossBattle();
    } else {
        spawnInterval = setInterval(spawnItem, 800);
    }

    requestAnimationFrame(gameLoop);
}

function gameLoop() {
    if (!isGameRunning) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();

    items.forEach((item, index) => {
        item.vy += gravity; item.x += item.vx; item.y += item.vy; item.rotation += item.rotationSpeed;
        if (item.y > canvas.height + 100) items.splice(index, 1);
        else drawItem(item);
    });

    particles.forEach((p, index) => {
        p.vy += gravity / 2; p.x += p.vx; p.y += p.vy; p.opacity -= 0.02;
        if (p.opacity <= 0) particles.splice(index, 1);
        else drawParticle(p);
    });

    if (boss) {
        drawItem(boss);
    }

    drawSliceTrail();
    requestAnimationFrame(gameLoop);
}

function endGame(success) {
    isGameRunning = false;
    clearInterval(spawnInterval);
    alert(success ? "Vitória!" : "Fim de Jogo!");
    if (success && gameMode === 'level') {
        addXp(50 * (currentLevelIndex + 1));
        playerData.coins += 25 * (currentLevelIndex + 1);
        if (currentLevelIndex + 2 > playerData.unlockedLevel && currentLevelIndex + 2 <= LEVELS.length) {
            playerData.unlockedLevel = currentLevelIndex + 2;
        }
    }
    savePlayerData();
    updateHomeScreen();
    switchScreen('home-screen');
}

function updateLevelGoalDisplay() {
    let text = '';
    if (gameMode === 'endless') {
        text = 'Modo Infinito';
    } else {
        const level = LEVELS[currentLevelIndex];
        const goalText = {
            score: `Meta: ${level.goalValue} pontos`,
            slice: `Frutas: ${levelProgress}/${level.goalValue}`,
            slice_pack: `Potes: ${levelProgress}/${level.goalValue}`,
            boss: 'Derrote o Chefe!'
        };
        text = goalText[level.goalType];
    }
    document.getElementById('level-goal').textContent = text;
}

// --- LÓGICA DE ITENS E CORTE ---
function spawnItem() {
    const level = gameMode === 'endless' ? { bombChance: 0.2, packChance: 0.1, itemSpeed: 1.2 } : LEVELS[currentLevelIndex];
    const rand = Math.random();
    let type, emoji;
    if (rand < level.bombChance) { type = 'bomb'; emoji = bomb; }
    else if (rand < level.bombChance + level.packChance) { type = 'pack'; emoji = fruitPack; }
    else { type = 'fruit'; emoji = foods[Math.floor(Math.random() * foods.length)]; }

    const margin = canvas.width * 0.15;
    const x = margin + Math.random() * (canvas.width - margin * 2);

    const centerForce = (canvas.width / 2 - x) * 0.05;
    const vx = (Math.random() - 0.5) * 4 + centerForce;
    const vy = -18 - Math.random() * 5 * level.itemSpeed;

    items.push({ x, y: canvas.height + 50, vx, vy, emoji, type, size: 60, rotation: 0, rotationSpeed: (Math.random() - 0.5) * 0.2, sliced: false });
}

function handleSlice(x, y) {
    if (!isSlicing) return;
    slicePoints.push({ x, y });
    if (slicePoints.length > 20) slicePoints.shift();

    items.forEach((item, index) => {
        if (item.sliced) return;
        const dist = Math.hypot(item.x - x, item.y - y);
        if (dist < item.size / 2) sliceItem(item, index);
    });

    if (boss) {
        const dist = Math.hypot(boss.x - x, boss.y - y);
        if (dist < boss.size / 2) {
            boss.hp -= 1;
            if (navigator.vibrate) navigator.vibrate(50);
            createSplash(boss.x, boss.y, '🍉');
            document.getElementById('boss-hp-bar').style.width = `${(boss.hp / boss.maxHp) * 100}%`;
            if (boss.hp <= 0) endGame(true);
        }
    }
}

function sliceItem(item, index) {
    item.sliced = true;
    items.splice(index, 1);
    if (navigator.vibrate) navigator.vibrate(50);

    if (item.type === 'fruit' || item.type === 'pack') {
        createSplash(item.x, item.y, item.emoji);
        score += item.type === 'fruit' ? 100 : 200;
        if (gameMode === 'level') {
            const level = LEVELS[currentLevelIndex];
            if (level.goalType === 'slice' && item.type === 'fruit') levelProgress++;
            if (level.goalType === 'slice_pack' && item.type === 'pack') levelProgress++;
        }
    } else if (item.type === 'bomb') {
        createExplosion(item.x, item.y);
        if (gameMode !== 'endless') {
            endGame(false);
        }
        return;
    }

    document.getElementById('score').textContent = score;
    if (gameMode === 'level') {
        updateLevelGoalDisplay();
        checkLevelGoal();
    }
}

function checkLevelGoal() {
    if (gameMode === 'endless') return;
    const level = LEVELS[currentLevelIndex];
    if (level.goalType === 'score' && score >= level.goalValue) endGame(true);
    else if (level.goalType === 'slice' && levelProgress >= level.goalValue) endGame(true);
    else if (level.goalType === 'slice_pack' && levelProgress >= level.goalValue) endGame(true);
    else if (level.goalType === 'boss' && (!boss || boss.hp <= 0)) endGame(true);
}

// --- LÓGICA DO CHEFE ---
function setupBossBattle() {
    document.getElementById('boss-hp-bar-container').style.display = 'block';
    document.getElementById('boss-hp-bar').style.width = '100%';
    boss = {
        x: canvas.width / 2, y: canvas.height / 2, vx: 0, vy: 0,
        emoji: '🍉', type: 'boss', size: 120, rotation: 0, rotationSpeed: 0,
        hp: 100, maxHp: 100
    };
    spawnInterval = setInterval(() => {
        const x = Math.random() * canvas.width;
        const vy = -10 - Math.random() * 5;
        items.push({ x, y: canvas.height + 50, vx: 0, vy, emoji: bomb, type: 'bomb', size: 50, rotation: 0, rotationSpeed: 0, sliced: false });
    }, 1500);
}

// --- EFEITOS VISUAIS E PARTÍCULAS ---
function createSplash(x, y, emoji) {
    for (let i = 0; i < 10; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8,
            emoji: '💧', size: 20, opacity: 1
        });
    }
}
function createExplosion(x, y) {
    for (let i = 0; i < 20; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 15,
            vy: (Math.random() - 0.5) * 15,
            emoji: '💥', size: 30 + Math.random() * 20, opacity: 1
        });
    }
}

// --- FUNÇÕES DE DESENHO NO CANVAS ---
function drawBackground() {
    const bg = SHOP_ITEMS.backgrounds.find(b => b.id === playerData.equippedBackground);
    ctx.fillStyle = bg ? bg.style : '#4a3a3a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}
function drawItem(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rotation);
    ctx.font = `${item.size}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.emoji, 0, 0);
    ctx.restore();
}
function drawParticle(p) {
    ctx.save();
    ctx.globalAlpha = p.opacity;
    ctx.font = `${p.size}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.emoji, p.x, p.y);
    ctx.restore();
}
function drawSliceTrail() {
    if (slicePoints.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(slicePoints[0].x, slicePoints[0].y);
    slicePoints.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
}

// --- FUNÇÕES DA API GEMINI ---
async function callGemini(prompt, jsonSchema = null) {
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
    };
    if (jsonSchema) {
        payload.generationConfig = {
            responseMimeType: "application/json",
            responseSchema: jsonSchema
        };
    }
    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const result = await response.json();
        return result.candidates[0].content.parts[0].text;
    } catch (error) {
        console.error("Erro na chamada da API Gemini:", error);
        return null;
    }
}
async function getSenseiTip() {
    const button = document.getElementById('sensei-tip-button');
    button.disabled = true;
    button.innerHTML = `Pensando...`;
    const prompt = "Você é um mestre de dojo sábio e antigo. Dê uma dica curta, filosófica ou engraçada sobre cortar frutas, foco ou a vida de um ninja. Seja criativo.";
    const tip = await callGemini(prompt);
    if (tip) {
        document.getElementById('sensei-tip-text').textContent = tip;
        switchScreen('sensei-tip-modal');
    } else {
        alert("O sensei está meditando. Tente novamente mais tarde.");
    }
    button.disabled = false;
    button.innerHTML = `<span class="btn-icon">✨</span>Dica do Sensei`;
}
async function generateAiMission() {
    const button = document.getElementById('ai-mission-button');
    button.disabled = true;
    button.textContent = "Criando...";

    const targetFruit = foods[Math.floor(Math.random() * foods.length)];
    const prompt = `Crie uma missão para um jogo estilo Fruit Ninja. O objetivo é cortar ${targetFruit}. A recompensa deve ser 75 XP e 30 moedas. Retorne um JSON.`;
    const schema = {
        type: "OBJECT",
        properties: {
            id: { type: "STRING" },
            title: { type: "STRING" },
            goal: { type: "NUMBER" },
            goalType: { type: "STRING" },
            targetFruit: { type: "STRING" },
            reward: {
                type: "OBJECT",
                properties: { xp: { type: "NUMBER" }, coins: { type: "NUMBER" } }
            }
        }
    };

    const resultJson = await callGemini(prompt, schema);
    if (resultJson) {
        const newMission = JSON.parse(resultJson);
        newMission.progress = 0;
        playerData.aiMissions.push(newMission);
        savePlayerData();
        updateMissionsModal();
    } else {
        alert("Não foi possível criar uma nova missão. Tente novamente.");
    }
    
    button.disabled = false;
    button.textContent = "✨ Gerar Missão IA";
}
async function generateDojoName() {
    const nameEl = document.getElementById('dojo-name');
    const originalName = nameEl.textContent;
    nameEl.textContent = "Gerando...";
    const prompt = "Gere um nome de dojo com tema oriental de 2 ou 3 palavras. Ex: 'Dojo da Garça Silenciosa', 'Templo da Lâmina Oculta'.";
    const newName = await callGemini(prompt);
    if (newName) {
        playerData.dojoName = newName.replace(/"/g, '');
        nameEl.textContent = playerData.dojoName;
        savePlayerData();
    } else {
        alert("Não foi possível gerar um novo nome.");
        nameEl.textContent = originalName;
    }
}

// --- EVENT LISTENERS ---
function setupEventListeners() {
    document.getElementById('play-button').onclick = () => { renderLevelSelect(); switchScreen('level-select-screen'); };
    document.getElementById('shop-button').onclick = () => { renderShop(); switchScreen('shop-screen'); };
    document.getElementById('missions-button').onclick = () => { updateMissionsModal(); switchScreen('missions-modal'); };
    document.getElementById('level-select-back-button').onclick = () => switchScreen('home-screen');
    document.getElementById('shop-back-button').onclick = () => switchScreen('home-screen');
    document.getElementById('dojo-name').onclick = generateDojoName;
    document.getElementById('close-missions-button').addEventListener('click', () => switchScreen('home-screen'));
    document.getElementById('sensei-tip-button').addEventListener('click', getSenseiTip);
    document.getElementById('close-sensei-tip-button').addEventListener('click', () => switchScreen('home-screen'));
    document.getElementById('ai-mission-button').addEventListener('click', generateAiMission);

    const getCoords = e => {
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX || e.touches[0].clientX) - rect.left;
        const y = (e.clientY || e.touches[0].clientY) - rect.top;
        return { x, y };
    };
    canvas.addEventListener('mousedown', e => { isSlicing = true; slicePoints = [getCoords(e)]; });
    canvas.addEventListener('touchstart', e => { e.preventDefault(); isSlicing = true; slicePoints = [getCoords(e)]; }, { passive: false });
    canvas.addEventListener('mousemove', e => { if (isSlicing) { const {x, y} = getCoords(e); handleSlice(x, y); } });
    canvas.addEventListener('touchmove', e => { e.preventDefault(); if (isSlicing) { const {x, y} = getCoords(e); handleSlice(x, y); } }, { passive: false });
    window.addEventListener('mouseup', () => { isSlicing = false; slicePoints = []; });
    window.addEventListener('touchend', () => { isSlicing = false; slicePoints = []; });
}

function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
}

window.onload = init;

