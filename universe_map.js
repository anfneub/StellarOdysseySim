class UniverseMap {
    static instance = null;
    static getInstance() {
        return UniverseMap.instance;
    }
    constructor(canvasId) {
        UniverseMap.instance = this;
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.systems = [];
        this.hoveredSystem = null;
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.isDragging = false;
        this.lastX = 0;
        this.lastY = 0;
        this.mapSize = 2000;
        this.gridStep = 250;
        this.zoomLevel = 1;
        this.zoomCenterX = 0;
        this.zoomCenterY = 0;
        this.playerPosition = null;
        this.voyagerPosition = null;
        this.journalData = null;
        this.hoveredJourneyPoint = null;
        this.hoveredSpaceStation = null; // Added for squadron space stations
        this.hoveredEnemyStation = null; // Added for enemy stations
        this.visible = this.getVisibleRange();

        this.dungeonIcon = new Image();
        this.dungeonIcon.src = 'icons/dungeon.png';
        this.dungeonIcon.onload = () => this.draw();

        this.runesIcon = new Image();
        this.runesIcon.src = 'icons/scroll.png';
        this.runesIcon.onload = () => this.draw();

        this.userIcon = new Image();
        this.userIcon.src = 'icons/user.png';
        this.userIcon.onload = () => this.draw();

        this.voyagerIcon = new Image();
        this.voyagerIcon.src = 'icons/satellite.png';
        this.voyagerIcon.onload = () => this.draw();

        // Touch support variables
        this.touchStartDistance = 0;
        this.touchStartZoomLevel = 1;
        this.touchStartOffsetX = 0;
        this.touchStartOffsetY = 0;
        this.touchStartCenterX = 0;
        this.touchStartCenterY = 0;
        this.isPinching = false;
        this.lastTouchTime = 0;
        this.touchStartX = 0;
        this.touchStartY = 0;

        // Load checkbox states from localStorage
        this.showPublicSystems = localStorage.getItem('showPublicSystems') === 'true';
        this.showCurrentPosition = localStorage.getItem('showCurrentPosition') === 'true';
        this.showPlayerJourney = localStorage.getItem('showPlayerJourney') === 'true';
        this.showSpaceStations = localStorage.getItem('showSpaceStations') === 'true';
        this.showEnemyStations = localStorage.getItem('showEnemyStations') === 'true';
        this.showEnemyStations = localStorage.getItem('showEnemyStations') === 'true';
        this.applySystemFilters = localStorage.getItem('applySystemFilters') === 'true';
        this.showDungeons = localStorage.getItem('showDungeons') === null ? true : localStorage.getItem('showDungeons') === 'true';
        this.showRunes = localStorage.getItem('showRunes') === null ? true : localStorage.getItem('showRunes') === 'true';
        this.squadronSpaceStations = [];
        this.enemyStations = [];
        this.dungeons = [];
        this.runes = [];

        // Test station: previews a station's range circle at the cursor
        this.testStationEnabled = false;
        this.testStationRange = 10;
        this.testStationMouse = null;    // Map coordinates under the cursor, null when off-canvas
        this.hoveredUnexplored = null;   // Hovered undiscovered grid point
        this.placedTestStations = [];    // Stations clicked onto the map: { x, y, radius }
        this.hoveredPlacedStation = null; // Placed station under the cursor, a click removes it
        this.clickStart = null;          // Where the mouse went down, null once it becomes a drag
        this.exploredKeys = new Set();   // Discovered system coordinates, see getCoordKey()
        this.testStationMaxRange = 100;  // Keeps countSystemsInRange cheap (it scans ~4*radius^2 points)
        this.minCoord = 1;               // Lowest grid coordinate, 0 if the loaded systems use it
        this.rangeCountCache = new Map(); // "x,y,radius" -> counts, cleared when systems change

        // Space station coordinates (hardcoded)
        // this.spaceStations = [];

        // Set initial checkbox states
        document.getElementById('show_public_systems').checked = this.showPublicSystems;
        document.getElementById('show_current_position').checked = this.showCurrentPosition;
        document.getElementById('show_player_journey').checked = this.showPlayerJourney;
        document.getElementById('show_space_stations').checked = this.showSpaceStations;
        document.getElementById('show_enemy_stations').checked = this.showEnemyStations;

        // Add checkbox event listeners
        document.getElementById('show_public_systems').addEventListener('change', (e) => {
            this.showPublicSystems = e.target.checked;
            localStorage.setItem('showPublicSystems', this.showPublicSystems);
            this.draw();
        });

        document.getElementById('show_current_position').addEventListener('change', (e) => {
            this.showCurrentPosition = e.target.checked;
            localStorage.setItem('showCurrentPosition', this.showCurrentPosition);
            this.draw(); // Just redraw, no pulse animation
        });

        document.getElementById('show_player_journey').addEventListener('change', (e) => {
            this.showPlayerJourney = e.target.checked;
            localStorage.setItem('showPlayerJourney', this.showPlayerJourney);
            this.draw();
        });

        document.getElementById('show_space_stations').addEventListener('change', (e) => {
            this.showSpaceStations = e.target.checked;
            localStorage.setItem('showSpaceStations', this.showSpaceStations);
            this.draw();
        });

        document.getElementById('show_enemy_stations').addEventListener('change', (e) => {
            this.showEnemyStations = e.target.checked;
            localStorage.setItem('showEnemyStations', this.showEnemyStations);
            this.draw();
        });

        const applyFiltersCheckbox = document.getElementById('apply_system_filters');
        if (applyFiltersCheckbox) {
            applyFiltersCheckbox.checked = this.applySystemFilters;
            applyFiltersCheckbox.addEventListener('change', (e) => {
                this.applySystemFilters = e.target.checked;
                localStorage.setItem('applySystemFilters', this.applySystemFilters);
                this.draw();
            });
        }

        const showDungeonsCheckbox = document.getElementById('show_dungeons');
        if (showDungeonsCheckbox) {
            showDungeonsCheckbox.checked = this.showDungeons;
            showDungeonsCheckbox.addEventListener('change', (e) => {
                this.showDungeons = e.target.checked;
                localStorage.setItem('showDungeons', this.showDungeons);
                this.draw();
            });
        }

        const showRunesCheckbox = document.getElementById('show_runes');
        if (showRunesCheckbox) {
            showRunesCheckbox.checked = this.showRunes;
            showRunesCheckbox.addEventListener('change', (e) => {
                this.showRunes = e.target.checked;
                localStorage.setItem('showRunes', this.showRunes);
                this.draw();
            });
        }

        // "Move to player/voyager" buttons next to "Show current position"
        this.moveToButtons = [
            ['move_to_player_btn', () => this.playerPosition],
            ['move_to_voyager_btn', () => this.voyagerPosition]
        ].map(([id, getPosition]) => {
            const button = document.getElementById(id);
            if (button) button.addEventListener('click', () => this.moveToPosition(getPosition()));
            return { button, getPosition };
        });
        this.updateMoveToButtons();

        const testStationToggle = document.getElementById('test_station_toggle');
        if (testStationToggle) {
            testStationToggle.addEventListener('click', () => {
                this.testStationEnabled = !this.testStationEnabled;
                testStationToggle.textContent = `Test station: ${this.testStationEnabled ? 'On' : 'Off'}`;
                testStationToggle.style.background = this.testStationEnabled ? '#ffd166' : '#36405a';
                testStationToggle.style.color = this.testStationEnabled ? '#073b4c' : '#e6eaf3';
                this.draw();
            });
        }

        this.clearTestStationsButton = document.getElementById('clear_test_stations_btn');
        if (this.clearTestStationsButton) {
            this.clearTestStationsButton.addEventListener('click', () => {
                this.placedTestStations = [];
                this.hoveredPlacedStation = null;
                this.updateClearTestStationsButton();
                this.draw();
            });
        }
        this.updateClearTestStationsButton();

        const testStationRangeInput = document.getElementById('test_station_range');
        if (testStationRangeInput) {
            const clampRange = (value) => Math.min(this.testStationMaxRange, Math.max(0, Number(value) || 0));
            const showRadius = () => {
                const radiusLabel = document.getElementById('test_station_radius');
                if (radiusLabel) radiusLabel.textContent = `radius ${this.getTestStationRadius()}`;
            };

            // Restore the range saved on a previous visit
            const savedRange = localStorage.getItem('testStationRange');
            if (savedRange !== null) {
                this.testStationRange = clampRange(savedRange);
                testStationRangeInput.value = this.testStationRange;
            }
            showRadius();

            testStationRangeInput.addEventListener('input', (e) => {
                this.testStationRange = clampRange(e.target.value);
                localStorage.setItem('testStationRange', this.testStationRange);
                showRadius();
                this.draw();
            });
        }

        // Set canvas size
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        // Add event listeners
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this.handleWheel(e));
        this.canvas.addEventListener('mouseleave', () => {
            this.testStationMouse = null;
            this.hoveredUnexplored = null;
            this.hoveredPlacedStation = null;
            this.draw();
        });

        // Add touch event listeners for mobile support
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: false });

        this.paused = false;
        this.colorCache = new Map(); // Cache for journey point colors
        this._lastDrawTime = 0;      // For throttling draw calls
        this._drawQueued = false;    // For throttling draw calls
    }

    setMapSize(size) {
        if (size === this.mapSize) return;
        this.mapSize = size;
        this.zoomLevel = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.draw();
    }

    getVisibleRange() {
        const padding = { left: 40, right: 140, top: 25, bottom: 25 };
        const graphWidth = this.canvas.width - padding.left - padding.right;
        const graphHeight = this.canvas.height - padding.top - padding.bottom;
        const visibleWidth = this.mapSize / this.zoomLevel;
        const visibleHeight = this.mapSize / this.zoomLevel;
        const left = this.offsetX;
        const top = this.offsetY;
        const right = left + visibleWidth;
        const bottom = top + visibleHeight;
        return { left, right, top, bottom };
    }

    resizeCanvas() {
        // Make canvas responsive while maintaining aspect ratio
        const container = this.canvas.parentElement;
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;

        // Check if we're on mobile (container width is the limiting factor)
        const isMobile = containerWidth < 768;

        if (isMobile) {
            // On mobile, use the smaller dimension to ensure square aspect ratio
            const size = Math.min(containerWidth, containerHeight, window.innerHeight * 0.7);
            this.canvas.width = size;
            this.canvas.height = size;

            // Set CSS to maintain square aspect ratio
            this.canvas.style.width = `${size}px`;
            this.canvas.style.height = `${size}px`;
        } else {
            // Desktop behavior - use the height as base and make width 15% larger (+5% more)
            const height = Math.min(containerWidth / 1.18, containerHeight) * 1.18;
            const width = height * 1.18;

            // Set width and height
            this.canvas.width = width;
            this.canvas.height = height;

            // Ensure the canvas maintains its shape
            this.canvas.style.width = `${width}px`;
            this.canvas.style.height = `${height}px`;
        }

        this.draw();
    }

    loadSystems(data) {
        this.beginSystemsLoad();
        this.appendSystems(data.systems || []);
        this.finishSystemsLoad();
    }

    // Streamed loading: beginSystemsLoad(), appendSystems(batch) as each batch arrives,
    // then finishSystemsLoad(). The map fills in while the download is still running.
    beginSystemsLoad() {
        this.systems = [];
        this.exploredKeys = new Set();
        this.minCoord = 1;
        this.rangeCountCache.clear();
        this.refreshSystemsView();
    }

    appendSystems(batch) {
        for (let k = 0; k < batch.length; k++) {
            const system = batch[k];
            this.systems.push(system);
            this.exploredKeys.add(this.getCoordKey(system.coordinate_x, system.coordinate_y));
            if (system.coordinate_x === 0 || system.coordinate_y === 0) this.minCoord = 0;
        }
        this.rangeCountCache.clear();

        // A full redraw walks every system loaded so far, so only paint the new batch on top.
        // Anything drawn over the systems (journey, stations, tooltips) may end up underneath
        // new squares until the next full redraw, which finishSystemsLoad() does.
        if (this.showPublicSystems && !this.paused && this.visible) {
            this.paintSystemPoints(this.applySystemFilters
                ? batch.filter((system) => this.systemPassesFilters(system))
                : batch);
        }
        this.updateSystemsCountText(true);
    }

    // Draws system squares onto the canvas as it is, using the current view (this.visible
    // is set by draw()). draw() uses it for all systems; loading uses it to paint only each
    // new batch instead of redrawing the whole map.
    paintSystemPoints(systems) {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const padding = this.getPadding();
        const graphWidth = width - padding.left - padding.right;
        const graphHeight = height - padding.top - padding.bottom;
        const visible = this.visible;
        const scaleX = graphWidth * this.zoomLevel / this.mapSize;
        const scaleY = graphHeight * this.zoomLevel / this.mapSize;

        for (let k = 0; k < systems.length; k++) {
            const system = systems[k];
            if (system.coordinate_x < visible.left ||
                system.coordinate_x > visible.right ||
                system.coordinate_y < visible.top ||
                system.coordinate_y > visible.bottom) {
                continue;
            }

            const x = padding.left + (system.coordinate_x - this.offsetX) * scaleX;
            const y = height - padding.bottom - (system.coordinate_y - this.offsetY) * scaleY;

            // Only draw systems that are within the graph boundaries
            if (x >= padding.left && x <= width - padding.right &&
                y >= padding.top && y <= height - padding.bottom) {

                // Set color based on whether it's a starter system
                ctx.fillStyle = system.starter ? '#4CAF50' : '#FF5252';

                const size = this.hoveredSystem === system ? 7 : 5;
                ctx.fillRect(x - size / 2, y - size / 2, size, size);
            }
        }
    }

    finishSystemsLoad() {
        this.refreshSystemsView();
    }

    refreshSystemsView() {
        this.updateSystemsCountText(false);
        // The filter count re-checks every system, so it is only updated here, not per batch
        if (window.systemFiltersUI) window.systemFiltersUI.refreshCount();
        this.draw();
    }

    updateSystemsCountText(loading) {
        const systemsCountElement = document.getElementById('systemsCount');
        if (systemsCountElement) {
            systemsCountElement.textContent = loading
                ? `Loading... ${this.systems.length} publicly discovered systems so far`
                : `There are currently ${this.systems.length} publicly discovered systems`;
        }
    }

    systemPassesFilters(system) {
        if (!window.systemFiltersUI) return true;
        return window.systemFiltersUI.matches(system);
    }

    getVisibleSystems() {
        if (!this.applySystemFilters) return this.systems;
        return this.systems.filter((system) => this.systemPassesFilters(system));
    }

    loadDungeons(data) {
        if (data.dungeons && Array.isArray(data.dungeons)) {
            // Flatten the structure for easier rendering
            this.dungeons = data.dungeons.map(d => ({
                ...d,
                x: d.system.coordinate_x,
                y: d.system.coordinate_y
            }));
            this.draw();
        }
    }

    loadRunes(data) {
        if (data.runeSystems && Array.isArray(data.runeSystems)) {
            this.runes = data.runeSystems.map(r => ({
                ...r,
                x: r.coordinate_x,
                y: r.coordinate_y
            }));
            const runesCountElement = document.getElementById('runesCount');
            if (runesCountElement) {
                runesCountElement.textContent = `There are currently ${this.runes.length} active runes`;
            }
            this.draw();
        }
    }

    setPlayerPosition(position) {
        this.playerPosition = position;
        this.updateMoveToButtons();
        this.draw();
    }

    setVoyagerPosition(position) {
        this.voyagerPosition = position;
        this.updateMoveToButtons();
        this.draw();
    }

    // The move buttons stay disabled until the position they jump to is known
    updateMoveToButtons() {
        for (const { button, getPosition } of this.moveToButtons || []) {
            if (!button) continue;
            const enabled = !!getPosition();
            button.disabled = !enabled;
            button.style.opacity = enabled ? '1' : '0.4';
            button.style.cursor = enabled ? 'pointer' : 'default';
        }
    }

    // Shows how many stations are placed; disabled while there are none to clear
    updateClearTestStationsButton() {
        const button = this.clearTestStationsButton;
        if (!button) return;
        const count = this.placedTestStations.length;
        button.textContent = count > 0 ? `Clear placed (${count})` : 'Clear placed';
        button.disabled = count === 0;
        button.style.opacity = count > 0 ? '1' : '0.4';
        button.style.cursor = count > 0 ? 'pointer' : 'default';
    }

    // Centers the map on a position, zooming in to a 500x500 area unless already closer.
    // Turns on "Show current position" so the pin being moved to is actually visible.
    moveToPosition(position) {
        if (!position) return;
        if (!this.showCurrentPosition) {
            this.showCurrentPosition = true;
            localStorage.setItem('showCurrentPosition', true);
            const checkbox = document.getElementById('show_current_position');
            if (checkbox) checkbox.checked = true;
        }
        this.zoomToArea(position.x, position.y, Math.min(500, this.mapSize / this.zoomLevel));
    }

    // Zoom to a square area of the map centered on a point. Near an edge the area
    // shifts inward so it stays on the map, keeping the point as close to center as possible.
    zoomToArea(centerX, centerY, size) {
        if (size >= this.mapSize) {
            this.zoomLevel = 1;
            this.offsetX = 0;
            this.offsetY = 0;
        } else {
            this.zoomLevel = this.mapSize / size;
            const maxOffset = this.mapSize - size;
            this.offsetX = Math.max(0, Math.min(maxOffset, centerX - size / 2));
            this.offsetY = Math.max(0, Math.min(maxOffset, centerY - size / 2));
        }
        this.draw();
    }

    setJournalData(journalData) {
        this.journalData = journalData;
        this.colorCache = new Map(); // Clear color cache when journal changes
        this.draw();
    }

    pause() {
        this.paused = true;
    }

    resume() {
        if (!this.paused) return;
        this.paused = false;
        this.draw();
    }

    // Helper function to get color based on date
    getColorFromDate(date) {
        if (!date) return '#FF5252';
        if (this.colorCache.has(date)) {
            return this.colorCache.get(date);
        }

        // Convert date string to timestamp
        const timestamp = new Date(date).getTime();

        // Get min and max timestamps from journal data
        const timestamps = this.journalData.fullJournal.map(entry => new Date(entry.date).getTime());
        const minTimestamp = Math.min(...timestamps);
        const maxTimestamp = Math.max(...timestamps);

        // Normalize timestamp to 0-1 range
        const normalized = (timestamp - minTimestamp) / (maxTimestamp - minTimestamp);

        // Use a color gradient from blue (old) to red (new)
        const hue = (1 - normalized) * 240; // 240 (blue) to 0 (red)
        const color = `hsl(${hue}, 100%, 50%)`;
        this.colorCache.set(date, color);
        return color;
    }

    drawPin(position, icon) {
        const toPixelX = (coordX) => this.getPadding().left + ((coordX - this.offsetX) / this.mapSize) * (this.canvas.width - this.getPadding().left - this.getPadding().right) * this.zoomLevel;
        const toPixelY = (coordY) => this.canvas.height - this.getPadding().bottom - ((coordY - this.offsetY) / this.mapSize) * (this.canvas.height - this.getPadding().top - this.getPadding().bottom) * this.zoomLevel;

        const x = toPixelX(position.coordinate_x || position.x);
        const y = toPixelY(position.coordinate_y || position.y);

        const padding = this.getPadding();
        const width = this.canvas.width;
        const height = this.canvas.height;
        const ctx = this.ctx;

        // Only draw if within visible area and graph boundaries
        if (x >= padding.left && x <= width - padding.right &&
            y >= padding.top && y <= height - padding.bottom) {

            // --- Pin Geometry ---
            const circleRadius = 14;
            const iconSize = 20;
            const triangleHeight = 15;
            const triangleWidth = 20;
            const circleCenterY = y - triangleHeight - circleRadius;

            ctx.save();
            ctx.fillStyle = 'lightblue';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
            ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 3;

            // --- Fill the shapes to create a solid object ---
            ctx.beginPath();
            // Triangle
            ctx.moveTo(x, y); // Tip
            ctx.lineTo(x - triangleWidth / 2, y - triangleHeight);
            ctx.lineTo(x + triangleWidth / 2, y - triangleHeight);
            ctx.closePath();
            // Circle
            ctx.moveTo(x + circleRadius, circleCenterY); // Prevents connector line
            ctx.arc(x, circleCenterY, circleRadius, 0, Math.PI * 2);
            ctx.fill();

            // --- Stroke the outside edge ---
            ctx.beginPath();
            ctx.moveTo(x - triangleWidth / 2, y - triangleHeight);
            ctx.lineTo(x, y);
            ctx.lineTo(x + triangleWidth / 2, y - triangleHeight);
            ctx.stroke(); // Strokes the two sides of the triangle

            ctx.beginPath();
            ctx.arc(x, circleCenterY, circleRadius, 0, Math.PI * 2);
            ctx.stroke(); // Strokes the circle

            ctx.restore();

            // Draw the icon inside the head
            if (icon.complete && icon.naturalHeight > 0) {
                ctx.drawImage(icon, x - iconSize / 2, circleCenterY - iconSize / 2, iconSize, iconSize);
            }
        }
    }

    draw() {
        // Colors for each SS (10 visually distinct, base RGB)
        const baseColors = [
            [79, 163, 255],    // blue
            [255, 82, 82],     // red
            [76, 175, 80],     // green
            [255, 193, 7],     // yellow
            [156, 39, 176],    // purple
            [255, 152, 0],     // orange
            [233, 30, 99],     // pink
            [0, 188, 212],     // cyan
            [121, 85, 72],     // brown
            [158, 158, 158]    // gray
        ];
        // Throttle draw calls to max 60fps
        const now = performance.now();
        if (now - this._lastDrawTime < 16) {
            if (!this._drawQueued) {
                this._drawQueued = true;
                setTimeout(() => {
                    this._drawQueued = false;
                    this.draw();
                }, 16 - (now - this._lastDrawTime));
            }
            return;
        }
        this._lastDrawTime = now;
        if (this.paused) return;
        this.visible = this.getVisibleRange();
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const padding = this.getPadding();
        const graphWidth = width - padding.left - padding.right;
        const graphHeight = height - padding.top - padding.bottom;

        // Clear canvas
        ctx.fillStyle = '#181c24';
        ctx.fillRect(0, 0, width, height);

        // Set text style for coordinates
        ctx.font = '12px Arial';
        ctx.fillStyle = '#e6eaf3';

        // Draw grid and coordinates
        ctx.strokeStyle = '#2c3242';
        ctx.lineWidth = 1;

        // Calculate visible range based on zoom and offset
        const visibleRange = this.mapSize / this.zoomLevel;
        // Wide grid spacing only while more than 2000 units are visible (zoomed out on the Steam map)
        this.gridStep = visibleRange <= 2000 ? 250 : 1000;
        const startX = Math.max(0, Math.floor(this.offsetX / this.gridStep) * this.gridStep);
        const endX = Math.min(this.mapSize, Math.ceil((this.offsetX + visibleRange) / this.gridStep) * this.gridStep);
        const startY = Math.max(0, Math.floor(this.offsetY / this.gridStep) * this.gridStep);
        const endY = Math.min(this.mapSize, Math.ceil((this.offsetY + visibleRange) / this.gridStep) * this.gridStep);

        // Function to convert coordinate to pixel position
        const toPixelX = (x) => padding.left + ((x - this.offsetX) / this.mapSize) * graphWidth * this.zoomLevel;
        const toPixelY = (y) => height - padding.bottom - ((y - this.offsetY) / this.mapSize) * graphHeight * this.zoomLevel;

        // Draw the four edges of the graph first
        ctx.beginPath();
        // Left edge
        ctx.moveTo(padding.left, padding.top);
        ctx.lineTo(padding.left, height - padding.bottom);
        // Bottom edge
        ctx.lineTo(width - padding.right, height - padding.bottom);
        // Right edge
        ctx.lineTo(width - padding.right, padding.top);
        // Top edge
        ctx.lineTo(padding.left, padding.top);
        ctx.stroke();

        // Draw vertical lines and x-coordinates
        for (let i = startX; i <= endX; i += this.gridStep) {
            const x = toPixelX(i);

            // Only draw grid lines within the graph boundaries
            if (x >= padding.left && x <= width - padding.right) {
                // Draw grid line
                ctx.beginPath();
                ctx.moveTo(x, padding.top);
                ctx.lineTo(x, height - padding.bottom);
                ctx.stroke();
            }

            // Draw bottom tick and label
            ctx.beginPath();
            ctx.moveTo(x, height - padding.bottom);
            ctx.lineTo(x, height - padding.bottom + 5);
            ctx.stroke();
            ctx.textAlign = 'center';
            ctx.fillText(i.toString(), x, height - padding.bottom + 20);

            // Draw top tick and label
            ctx.beginPath();
            ctx.moveTo(x, padding.top);
            ctx.lineTo(x, padding.top - 5);
            ctx.stroke();
            ctx.fillText(i.toString(), x, padding.top - 10);
        }

        // Draw horizontal lines and y-coordinates
        for (let i = startY; i <= endY; i += this.gridStep) {
            const y = toPixelY(i);

            // Only draw grid lines within the graph boundaries
            if (y >= padding.top && y <= height - padding.bottom) {
                // Draw grid line
                ctx.beginPath();
                ctx.moveTo(padding.left, y);
                ctx.lineTo(width - padding.right, y);
                ctx.stroke();
            }

            // Draw left tick and label
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(padding.left - 5, y);
            ctx.stroke();
            ctx.textAlign = 'right';
            ctx.fillText(i.toString(), padding.left - 10, y + 4);

            // Draw right tick and label
            ctx.beginPath();
            ctx.moveTo(width - padding.right, y);
            ctx.lineTo(width - padding.right + 5, y);
            ctx.stroke();
            ctx.textAlign = 'left';
            ctx.fillText(i.toString(), width - padding.right + 10, y + 4);
        }

        // Draw colorbar if showing journey
        if (this.showPlayerJourney && this.journalData && this.journalData.fullJournal.length > 0) {
            const colorbarWidth = 20;
            const colorbarHeight = graphHeight;
            const colorbarX = width - padding.right + 50;
            const colorbarY = padding.top;

            // Draw colorbar background
            ctx.fillStyle = '#23283a';
            ctx.fillRect(colorbarX - 5, colorbarY - 5, colorbarWidth + 10, colorbarHeight + 10);

            // Create gradient with multiple color stops: blue, cyan, green, yellow, red
            const gradient = ctx.createLinearGradient(0, colorbarY + colorbarHeight, 0, colorbarY);
            gradient.addColorStop(0.00, 'hsl(240, 100%, 50%)');   // Blue (oldest)
            gradient.addColorStop(0.25, 'hsl(180, 100%, 50%)');   // Cyan
            gradient.addColorStop(0.50, 'hsl(120, 100%, 50%)');   // Green
            gradient.addColorStop(0.75, 'hsl(60, 100%, 50%)');    // Yellow
            gradient.addColorStop(1.00, 'hsl(0, 100%, 50%)');     // Red (newest)
            ctx.fillStyle = gradient;
            ctx.fillRect(colorbarX, colorbarY, colorbarWidth, colorbarHeight);

            // Get min and max dates
            const dates = this.journalData.fullJournal.map(entry => new Date(entry.date));
            const minDate = new Date(Math.min(...dates));
            const maxDate = new Date(Math.max(...dates));

            // Format dates
            const formatDate = (date) => {
                return date.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                });
            };

            // Draw ticks and labels (oldest at bottom, newest at top)
            const numTicks = 5;
            ctx.fillStyle = '#e6eaf3';
            ctx.textAlign = 'left';
            ctx.font = '10px Arial';

            for (let i = 0; i <= numTicks; i++) {
                const y = colorbarY + (colorbarHeight * i / numTicks);
                const date = new Date(minDate.getTime() + (maxDate.getTime() - minDate.getTime()) * (1 - i / numTicks));

                // Draw tick line
                ctx.beginPath();
                ctx.moveTo(colorbarX + colorbarWidth + 2, y);
                ctx.lineTo(colorbarX + colorbarWidth + 5, y);
                ctx.strokeStyle = '#e6eaf3';
                ctx.stroke();

                // Draw date label
                ctx.fillText(formatDate(date), colorbarX + colorbarWidth + 8, y + 3);
            }
        }

        // Draw systems if showPublicSystems is true
        if (this.showPublicSystems) {
            this.paintSystemPoints(this.getVisibleSystems());
        }

        // Draw player journey if enabled (moved to the end to ensure it's drawn on top)
        if (this.showPlayerJourney && this.journalData && this.journalData.fullJournal.length > 0) {
            // Create a map to store the latest visit date for each system
            const systemVisits = new Map();
            this.journalData.fullJournal.forEach(entry => {
                systemVisits.set(entry.coordinate_x + ',' + entry.coordinate_y, entry.date);
            });

            // Draw journey points
            systemVisits.forEach((date, coords) => {
                const [x, y] = coords.split(',').map(Number);
                const pixelX = toPixelX(x);
                const pixelY = toPixelY(y);

                if (x < this.visible.left ||
                    x > this.visible.right ||
                    y < this.visible.top ||
                    y > this.visible.bottom) {
                    return; // This skips points that are NOT visible
                }

                // Only draw if within visible area and graph boundaries
                if (pixelX >= padding.left && pixelX <= width - padding.right &&
                    pixelY >= padding.top && pixelY <= height - padding.bottom) {

                    // Draw journey point
                    ctx.fillStyle = this.getColorFromDate(date);
                    const isHovered = this.hoveredJourneyPoint &&
                        this.hoveredJourneyPoint.x === x &&
                        this.hoveredJourneyPoint.y === y;
                    const size = isHovered ? 7 : 4;
                    ctx.beginPath();
                    ctx.arc(pixelX, pixelY, size, 0, Math.PI * 2);
                    ctx.fill();

                    // Draw tooltip for hovered point
                    if (isHovered) {
                        const visitDate = new Date(date);
                        const formattedDate = visitDate.toLocaleString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false
                        });

                        // Draw tooltip background
                        ctx.font = '12px Arial';
                        const textWidth = ctx.measureText(formattedDate).width;
                        const tooltipX = pixelX + 10;
                        const tooltipY = pixelY - 10;

                        ctx.fillStyle = 'rgba(35, 40, 58, 0.9)';
                        ctx.fillRect(tooltipX - 5, tooltipY - 20, textWidth + 10, 25);

                        // Draw tooltip text
                        ctx.fillStyle = '#e6eaf3';
                        ctx.textAlign = 'left';
                        ctx.fillText(formattedDate, tooltipX, tooltipY);
                    }
                }
            });
        }

        // Draw space station ellipses
        if (this.showSpaceStations) {
            this.ctx.save();
            this.ctx.beginPath();
            // Define a clipping region to the graph area
            this.ctx.rect(padding.left, padding.top, graphWidth, graphHeight);
            this.ctx.clip();

            // For each space station, draw its range circle and then its marker
            for (let idx = 0; idx < this.squadronSpaceStations.length; idx++) {
                const ss = this.squadronSpaceStations[idx];
                const rgb = baseColors[idx % baseColors.length];
                const px = toPixelX(ss.x);
                const py = toPixelY(ss.y);
                // --- Draw range circle ---
                const rangeLevel = ss.range ?? 0;
                const rangeLy = 10 + rangeLevel;
                // Convert range in light years to pixels on canvas (handle non-square aspect ratio)
                const radiusX = (rangeLy / this.mapSize) * graphWidth * this.zoomLevel;
                const radiusY = (rangeLy / this.mapSize) * graphHeight * this.zoomLevel;

                const circleColor = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.3)`; // 60% transparent

                this.ctx.beginPath();
                this.ctx.ellipse(px, py, radiusX, radiusY, 0, 0, Math.PI * 2);
                this.ctx.fillStyle = circleColor;
                this.ctx.fill();

                // --- Draw marker on top ---
                const markerColor = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1)`;
                this.ctx.save();
                this.ctx.beginPath();
                this.ctx.arc(px, py, 5, 0, Math.PI * 2);
                this.ctx.fillStyle = markerColor;
                this.ctx.shadowColor = '#000';
                this.ctx.shadowBlur = 8;
                this.ctx.fill();
                this.ctx.restore();

                // Draw marker border
                this.ctx.save();
                this.ctx.beginPath();
                this.ctx.arc(px, py, 5, 0, Math.PI * 2);
                this.ctx.lineWidth = 3;
                this.ctx.strokeStyle = '#fff';
                this.ctx.stroke();
                this.ctx.restore();
            }
            this.ctx.restore(); // remove clipping
        }

        // Draw enemy stations as blue circular markers
        if (this.showEnemyStations && this.enemyStations && this.enemyStations.length > 0) {
            this.ctx.save();
            this.ctx.beginPath();
            // Define a clipping region to the graph area
            this.ctx.rect(padding.left, padding.top, graphWidth, graphHeight);
            this.ctx.clip();

            // Draw each enemy station as a blue circle
            for (const station of this.enemyStations) {
                const px = toPixelX(station.x);
                const py = toPixelY(station.y);

                // Only draw if within visible area and graph boundaries
                if (px >= padding.left && px <= width - padding.right &&
                    py >= padding.top && py <= height - padding.bottom) {

                    // Draw dark blue circle for enemy station with white contour
                    this.ctx.beginPath();
                    this.ctx.arc(px, py, 3, 0, Math.PI * 2);
                    this.ctx.fillStyle = '#1e3a8a'; // Dark blue color
                    this.ctx.fill();

                    // Draw white contour
                    this.ctx.beginPath();
                    this.ctx.arc(px, py, 3, 0, Math.PI * 2);
                    this.ctx.strokeStyle = '#ffffff';
                    this.ctx.lineWidth = 1;
                    this.ctx.stroke();
                }
            }
            this.ctx.restore(); // remove clipping
            this.ctx.restore(); // remove clipping
        }

        // Draw dungeons if showDungeons is true
        if (this.showDungeons && this.dungeons.length > 0) {
            for (const dungeon of this.dungeons) {
                this.drawPin(dungeon, this.dungeonIcon);
            }
        }

        // Draw runes if showRunes is true
        if (this.showRunes && this.runes.length > 0) {
            for (const rune of this.runes) {
                this.drawPin(rune, this.runesIcon);
            }
        }

        // Draw player and voyager positions if available and showCurrentPosition is true
        if (this.showCurrentPosition) {
            if (this.playerPosition) {
                this.drawPin(this.playerPosition, this.userIcon);
            }
            if (this.voyagerPosition) {
                this.drawPin(this.voyagerPosition, this.voyagerIcon);
            }
        }

        // Draw placed test stations and the one following the cursor, under the tooltips
        if (this.placedTestStations.length > 0 || (this.testStationEnabled && this.testStationMouse)) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(padding.left, padding.top, graphWidth, graphHeight);
            ctx.clip();
            for (const station of this.placedTestStations) {
                this.drawTestStation(station, toPixelX, toPixelY, true);
            }
            // Labels go last so no circle covers them
            for (const station of this.placedTestStations) {
                this.drawTestStationLabel(station, toPixelX, toPixelY);
            }
            // Hidden over a placed station, where a click removes instead of placing
            if (this.testStationEnabled && this.testStationMouse && !this.hoveredPlacedStation) {
                this.drawTestStation(
                    { ...this.testStationMouse, radius: this.getTestStationRadius() },
                    toPixelX, toPixelY, false
                );
            }
            ctx.restore();
        }

        // Draw squadron space station tooltip if hovered
        if (this.showSpaceStations && this.hoveredSpaceStation) {
            const ss = this.hoveredSpaceStation;
            const px = toPixelX(ss.x);
            const py = toPixelY(ss.y);

            // Find the index of this space station to get its color
            const ssIndex = this.squadronSpaceStations.findIndex(station =>
                station.x === ss.x && station.y === ss.y && station.name === ss.name
            );

            // Get the color for this space station
            const rgb = baseColors[ssIndex % baseColors.length];
            const borderColor = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

            // Tooltip content
            const lines = [
                `${ss.name}`,
                `System: ${ss.system?.name || ''} (${ss.x}, ${ss.y})`,
                `Range level: ${ss.range ?? 0}`,
                `Exploring level: ${ss.exploring ?? 0}`,
                `Astronomiy level: ${ss.astronomy ?? 0}`,
                `Portal level: ${ss.portal ?? 0}`,
                `Space portal: ${ss.space_portal ? 'Yes' : 'No'}`
            ];
            this.ctx.font = '13px Arial';
            const textWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
            const tooltipX = px + 12;
            const tooltipY = py - 10;
            const tooltipHeight = lines.length * 18 + 10;
            // Draw background
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(35, 40, 58, 0.95)';
            this.ctx.strokeStyle = borderColor;
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.roundRect(tooltipX - 7, tooltipY - 22, textWidth + 18, tooltipHeight, 7);
            this.ctx.fill();
            this.ctx.stroke();
            // Draw text
            this.ctx.fillStyle = '#e6eaf3';
            for (let i = 0; i < lines.length; i++) {
                this.ctx.fillText(lines[i], tooltipX, tooltipY + i * 18);
            }
            this.ctx.restore();
        }

        // Draw enemy station tooltip if hovered
        if (this.showEnemyStations && this.hoveredEnemyStation) {
            const station = this.hoveredEnemyStation;
            const px = toPixelX(station.x);
            const py = toPixelY(station.y);

            // Tooltip content
            const lines = [
                `Enemy Station: ${station.name}`,
                `Squadron: ${station.squadron}`,
                `Coordinates: (${station.x}, ${station.y})`
            ];
            this.ctx.font = '13px Arial';
            const textWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
            const tooltipX = px + 12;
            const tooltipY = py - 10;
            const tooltipHeight = lines.length * 18 + 10;

            // Draw background
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(35, 40, 58, 0.95)';
            this.ctx.strokeStyle = '#1e3a8a'; // Blue border for enemy stations
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.roundRect(tooltipX - 7, tooltipY - 22, textWidth + 18, tooltipHeight, 7);
            this.ctx.fill();
            this.ctx.stroke();

            // Draw text
            this.ctx.fillStyle = '#e6eaf3';
            for (let i = 0; i < lines.length; i++) {
                this.ctx.fillText(lines[i], tooltipX, tooltipY + i * 18);
            }
            this.ctx.restore();
        }

        // Draw Dungeon tooltip
        if (this.hoveredDungeon) {
            const dungeon = this.hoveredDungeon;
            const px = toPixelX(dungeon.x);
            const py = toPixelY(dungeon.y);

            const lines = [
                `Dungeon: ${dungeon.name}`,
                `Type: ${dungeon.type}`,
                `System: ${dungeon.system.name} (${dungeon.x}, ${dungeon.y})`
            ];

            // Create date formatters
            const formatDate = (ts) => new Date(ts * 1000).toLocaleString();

            if (dungeon.createdAt) lines.push(`Created: ${formatDate(dungeon.createdAt)}`);
            if (dungeon.resetsAt) lines.push(`Resets: ${formatDate(dungeon.resetsAt)}`);

            if (this.squadronSpaceStations && this.squadronSpaceStations.length > 0) {
                let closestStation = null;
                let minDistance = Infinity;

                for (const station of this.squadronSpaceStations) {
                    const distance = Math.sqrt(Math.pow(10.0 * (dungeon.x - station.x), 2) + Math.pow(10.0 * (dungeon.y - station.y), 2));
                    if (distance < minDistance) {
                        minDistance = distance;
                        closestStation = station;
                    }
                }

                if (closestStation) {
                    lines.push(`Closest Station: ${closestStation.name} (${minDistance.toFixed(2)} ly)`);
                }
            }

            this.ctx.font = '13px Arial';
            const textWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
            const tooltipX = px + 12;
            const tooltipY = py - 10;
            const tooltipHeight = lines.length * 18 + 10;

            // Draw background
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(35, 40, 58, 0.95)';
            this.ctx.strokeStyle = '#a3367fff';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.roundRect(tooltipX - 7, tooltipY - 22, textWidth + 18, tooltipHeight, 7);
            this.ctx.fill();
            this.ctx.stroke();

            // Draw text
            this.ctx.fillStyle = '#e6eaf3';
            for (let i = 0; i < lines.length; i++) {
                this.ctx.fillText(lines[i], tooltipX, tooltipY + i * 18);
            }
            this.ctx.restore();
        }

        // Draw Rune tooltip
        if (this.hoveredRune) {
            const rune = this.hoveredRune;
            const px = toPixelX(rune.x);
            const py = toPixelY(rune.y);

            const lines = [
                `Rune: ${rune.rune_name}`,
                `System: ${rune.name} (${rune.x}, ${rune.y})`,
                `Star: ${rune.star}`,
            ];

            const formatDate = (ts) => new Date(ts * 1000).toLocaleString();
            if (rune.expires_at) lines.push(`Expires: ${formatDate(rune.expires_at)}`);

            this.ctx.font = '13px Arial';
            const textWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
            const tooltipX = px + 12;
            const tooltipY = py - 10;
            const tooltipHeight = lines.length * 18 + 10;

            // Draw background
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(35, 40, 58, 0.95)';
            this.ctx.strokeStyle = '#f39c12'; // Orange border
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.roundRect(tooltipX - 7, tooltipY - 22, textWidth + 18, tooltipHeight, 7);
            this.ctx.fill();
            this.ctx.stroke();

            // Draw text
            this.ctx.fillStyle = '#e6eaf3';
            for (let i = 0; i < lines.length; i++) {
                this.ctx.fillText(lines[i], tooltipX, tooltipY + i * 18);
            }
            this.ctx.restore();
        }

        // Draw system tooltip last so it sits above every other map element
        if (this.showPublicSystems && this.hoveredSystem) {
            this.drawSystemTooltip(this.hoveredSystem, toPixelX, toPixelY);
            if (this.testStationEnabled && !this.hoveredPlacedStation) {
                this.drawInfoBox(
                    this.getTestStationLines(this.hoveredSystem),
                    toPixelX(this.hoveredSystem.coordinate_x),
                    toPixelY(this.hoveredSystem.coordinate_y),
                    '#ffd166',
                    true
                );
            }
        }

        // Unexplored grid points never overlap a hovered system, so this also sits on top
        if (this.hoveredUnexplored) {
            this.drawUnexploredTooltip(this.hoveredUnexplored, toPixelX, toPixelY);
        }

        if (this.hoveredPlacedStation) {
            const { x, y, radius } = this.hoveredPlacedStation;
            const counts = this.countSystemsInRange(x, y, radius);
            this.drawInfoBox([
                { text: `Placed station (radius ${radius})`, color: '#ffd166', bold: true },
                { text: `Unexplored in range: ${counts.unexplored}`, color: '#ffd166' },
                { text: `Explored in range: ${counts.explored}`, color: '#9aa3b5' },
                { text: 'Click to remove' }
            ], toPixelX(x), toPixelY(y), '#ffd166', true);
        }
    }

    drawSystemTooltip(system, toPixelX, toPixelY) {
        const ctx = this.ctx;
        const px = toPixelX(system.coordinate_x);
        const py = toPixelY(system.coordinate_y);

        const lines = [
            { text: `${system.name} (${system.coordinate_x}, ${system.coordinate_y})`, bold: true }
        ];
        if (system.starter) lines.push({ text: 'Starter system', color: '#4CAF50' });

        // Best node quality per type, listed in a fixed order and skipping absent types
        const bestQuality = {};
        const bodies = Array.isArray(system.bodies) ? system.bodies : [];
        for (const body of bodies) {
            if (!body.hasNodes || !body.nodeType) continue;
            const quality = body.nodeQuality ?? 0;
            if (!(body.nodeType in bestQuality) || quality > bestQuality[body.nodeType]) {
                bestQuality[body.nodeType] = quality;
            }
        }
        const nodeTypeOrder = [['rocky', 'Rocky'], ['icy', 'Icy'], ['gas', 'Gas'], ['crystal', 'Crystal']];
        for (const [type, label] of nodeTypeOrder) {
            if (type in bestQuality) {
                lines.push({ text: `${label}: ${bestQuality[type]}%`, color: '#8fd3ff' });
            }
        }
        if (Object.keys(bestQuality).length === 0) {
            lines.push({ text: 'No gathering nodes', color: '#9aa3b5' });
        }

        const lineHeight = 18;
        const paddingX = 9;
        const paddingY = 8;

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const textWidth = Math.max(...lines.map(line => {
            ctx.font = line.bold ? 'bold 13px Arial' : '13px Arial';
            return ctx.measureText(line.text).width;
        }));
        const boxWidth = textWidth + paddingX * 2;
        const boxHeight = lines.length * lineHeight + paddingY * 2;

        // Place to the right of the system, flipping/clamping to stay inside the canvas
        let boxX = px + 12;
        let boxY = py - 12;
        if (boxX + boxWidth > this.canvas.width - 4) boxX = px - 12 - boxWidth;
        boxX = Math.max(4, boxX);
        if (boxY + boxHeight > this.canvas.height - 4) boxY = this.canvas.height - 4 - boxHeight;
        boxY = Math.max(4, boxY);

        ctx.fillStyle = 'rgba(35, 40, 58, 0.95)';
        ctx.strokeStyle = system.starter ? '#4CAF50' : '#FF5252';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 7);
        ctx.fill();
        ctx.stroke();

        lines.forEach((line, i) => {
            ctx.font = line.bold ? 'bold 13px Arial' : '13px Arial';
            ctx.fillStyle = line.color || '#e6eaf3';
            ctx.fillText(line.text, boxX + paddingX, boxY + paddingY + i * lineHeight);
        });
        ctx.restore();
    }

    getCoordKey(x, y) {
        return x * 100000 + y;
    }

    // Same rule as the squadron space station circles
    getTestStationRadius() {
        return 10 + this.testStationRange;
    }

    // Count discovered / undiscovered grid points within a radius of a point
    countSystemsInRange(centerX, centerY, radius) {
        const cacheKey = `${centerX},${centerY},${radius}`;
        const cached = this.rangeCountCache.get(cacheKey);
        if (cached) return cached;

        const radiusSquared = radius * radius;
        const minX = Math.max(this.minCoord, Math.ceil(centerX - radius));
        const maxX = Math.min(this.mapSize, Math.floor(centerX + radius));
        const minY = Math.max(this.minCoord, Math.ceil(centerY - radius));
        const maxY = Math.min(this.mapSize, Math.floor(centerY + radius));
        let explored = 0;
        let unexplored = 0;
        for (let x = minX; x <= maxX; x++) {
            for (let y = minY; y <= maxY; y++) {
                const dx = x - centerX;
                const dy = y - centerY;
                if (dx * dx + dy * dy > radiusSquared) continue;
                if (this.exploredKeys.has(this.getCoordKey(x, y))) explored++;
                else unexplored++;
            }
        }
        const counts = { explored, unexplored };
        if (this.rangeCountCache.size > 5000) this.rangeCountCache.clear();
        this.rangeCountCache.set(cacheKey, counts);
        return counts;
    }

    getTestStationLines(system) {
        const radius = this.getTestStationRadius();
        const counts = this.countSystemsInRange(system.coordinate_x, system.coordinate_y, radius);
        return [
            { text: `Test station here (radius ${radius})`, color: '#ffd166', bold: true },
            { text: `Unexplored in range: ${counts.unexplored}`, color: '#ffd166' },
            { text: `Explored in range: ${counts.explored}`, color: '#9aa3b5' }
        ];
    }

    // Range circle and center marker. Placed stations are solid, the cursor preview is dashed.
    drawTestStation(station, toPixelX, toPixelY, placed) {
        const ctx = this.ctx;
        const px = toPixelX(station.x);
        const py = toPixelY(station.y);

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(
            px, py,
            toPixelX(station.x + station.radius) - px,
            py - toPixelY(station.y + station.radius),
            0, 0, Math.PI * 2
        );
        ctx.fillStyle = 'rgba(255, 209, 102, 0.18)';
        ctx.fill();
        if (!placed) ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(px, py, !placed ? 3 : station === this.hoveredPlacedStation ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        if (placed) {
            ctx.strokeStyle = '#073b4c';
            ctx.stroke();
        }
        ctx.restore();
    }

    // Semi-transparent coordinates just below a placed station's center
    drawTestStationLabel(station, toPixelX, toPixelY) {
        const ctx = this.ctx;
        const text = `(${station.x}, ${station.y})`;
        const px = toPixelX(station.x);
        const top = toPixelY(station.y) + 10;

        ctx.save();
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const boxWidth = ctx.measureText(text).width + 10;
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#23283a';
        ctx.beginPath();
        ctx.roundRect(px - boxWidth / 2, top, boxWidth, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#e6eaf3';
        ctx.fillText(text, px, top + 3);
        ctx.restore();
    }

    isInsideGraph(px, py) {
        const padding = this.getPadding();
        return px >= padding.left && px <= this.canvas.width - padding.right &&
            py >= padding.top && py <= this.canvas.height - padding.bottom;
    }

    updateHoveredPlacedStation(mouseX, mouseY, toPixelX, toPixelY) {
        this.hoveredPlacedStation = null;
        if (this.isInsideGraph(mouseX, mouseY)) {
            let nearestDistance = 8;
            for (const station of this.placedTestStations) {
                const distance = Math.hypot(mouseX - toPixelX(station.x), mouseY - toPixelY(station.y));
                if (distance < nearestDistance) {
                    this.hoveredPlacedStation = station;
                    nearestDistance = distance;
                }
            }
        }
        this.canvas.style.cursor = this.hoveredPlacedStation ? 'pointer' : '';
    }

    // Place a station at the system named in the tooltip, or at the grid point under the cursor
    placeTestStation() {
        const hovered = (this.showPublicSystems && this.hoveredSystem) || this.hoveredUnexplored;
        const x = hovered ? hovered.coordinate_x : Math.round(this.testStationMouse.x);
        const y = hovered ? hovered.coordinate_y : Math.round(this.testStationMouse.y);
        if (x < this.minCoord || y < this.minCoord || x > this.mapSize || y > this.mapSize) return;

        // Snapping can land on a system that already has a station, so replace rather than stack
        this.placedTestStations = this.placedTestStations.filter(s => s.x !== x || s.y !== y);
        this.placedTestStations.push({ x, y, radius: this.getTestStationRadius() });
    }

    // Draws a tooltip-style box next to a point, or above it to clear a tooltip already there
    drawInfoBox(lines, px, py, borderColor, above = false) {
        const ctx = this.ctx;
        const lineHeight = 18;
        const paddingX = 9;
        const paddingY = 8;

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const textWidth = Math.max(...lines.map(line => {
            ctx.font = line.bold ? 'bold 13px Arial' : '13px Arial';
            return ctx.measureText(line.text).width;
        }));
        const boxWidth = textWidth + paddingX * 2;
        const boxHeight = lines.length * lineHeight + paddingY * 2;

        let boxX = px + 12;
        let boxY = above ? py - 18 - boxHeight : py - 12;
        if (boxX + boxWidth > this.canvas.width - 4) boxX = px - 12 - boxWidth;
        boxX = Math.max(4, boxX);
        if (boxY + boxHeight > this.canvas.height - 4) boxY = this.canvas.height - 4 - boxHeight;
        boxY = Math.max(4, boxY);

        ctx.fillStyle = 'rgba(35, 40, 58, 0.95)';
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 7);
        ctx.fill();
        ctx.stroke();

        lines.forEach((line, i) => {
            ctx.font = line.bold ? 'bold 13px Arial' : '13px Arial';
            ctx.fillStyle = line.color || '#e6eaf3';
            ctx.fillText(line.text, boxX + paddingX, boxY + paddingY + i * lineHeight);
        });
        ctx.restore();
    }

    drawUnexploredTooltip(point, toPixelX, toPixelY) {
        const px = toPixelX(point.coordinate_x);
        const py = toPixelY(point.coordinate_y);

        this.ctx.save();
        this.ctx.strokeStyle = '#e6eaf3';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(px - 3.5, py - 3.5, 7, 7);
        this.ctx.restore();

        this.drawInfoBox([
            { text: `Unexplored system (${point.coordinate_x}, ${point.coordinate_y})`, bold: true },
            { text: 'Name / resources unknown', color: '#9aa3b5' },
            ...(this.testStationEnabled && !this.hoveredPlacedStation ? this.getTestStationLines(point) : [])
        ], px, py, '#9aa3b5');
    }

    // Snap the cursor to the nearest grid point and treat it as hovered if it is undiscovered.
    // Runs after the other hover checks: stations keep priority, while systems and journey
    // points only win if closer, because the checks above accept anything within 10px,
    // which is often a neighbour once grid points are less than 10px apart.
    updateHoveredUnexplored(mouseX, mouseY, toPixelX, toPixelY, graphWidth, graphHeight) {
        const minPixelsPerUnit = 2; // Below this, grid points are too close to tell apart
        const hitRadius = 10;

        if (this.hoveredSpaceStation || this.hoveredEnemyStation) return;
        if (!this.showPublicSystems && !this.testStationEnabled) return;
        if (Math.min(graphWidth, graphHeight) * this.zoomLevel / this.mapSize < minPixelsPerUnit) return;

        const gridX = Math.round(this.testStationMouse.x);
        const gridY = Math.round(this.testStationMouse.y);
        if (gridX < this.minCoord || gridY < this.minCoord || gridX > this.mapSize || gridY > this.mapSize) return;
        if (this.exploredKeys.has(this.getCoordKey(gridX, gridY))) return;

        const distanceTo = (x, y) => Math.hypot(mouseX - toPixelX(x), mouseY - toPixelY(y));
        const distance = distanceTo(gridX, gridY);
        if (distance >= hitRadius) return;

        const system = this.hoveredSystem;
        const journeyPoint = this.hoveredJourneyPoint;
        if (system && distanceTo(system.coordinate_x, system.coordinate_y) <= distance) return;
        if (journeyPoint && distanceTo(journeyPoint.x, journeyPoint.y) <= distance) return;

        this.hoveredSystem = null;
        this.hoveredJourneyPoint = null;
        this.hoveredUnexplored = { coordinate_x: gridX, coordinate_y: gridY };
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const padding = this.getPadding();
        const graphWidth = this.canvas.width - padding.left - padding.right;
        const graphHeight = this.canvas.height - padding.top - padding.bottom;
        const toPixelX = (x) => padding.left + ((x - this.offsetX) / this.mapSize) * graphWidth * this.zoomLevel;
        const toPixelY = (y) => this.canvas.height - padding.bottom - ((y - this.offsetY) / this.mapSize) * graphHeight * this.zoomLevel;

        this.testStationMouse = {
            x: this.offsetX + ((x - padding.left) / (graphWidth * this.zoomLevel)) * this.mapSize,
            y: this.offsetY + ((this.canvas.height - y - padding.bottom) / (graphHeight * this.zoomLevel)) * this.mapSize
        };
        this.hoveredUnexplored = null;
        this.updateHoveredPlacedStation(x, y, toPixelX, toPixelY);

        if (this.isDragging) {
            // A few pixels of movement still count as a click
            if (this.clickStart && Math.hypot(x - this.clickStart.x, y - this.clickStart.y) > 4) {
                this.clickStart = null;
            }

            // Calculate the movement in coordinate space
            const dx = (x - this.lastX) / (graphWidth * this.zoomLevel) * this.mapSize;
            const dy = (y - this.lastY) / (graphHeight * this.zoomLevel) * this.mapSize;

            // Update offset (negative because we want to move the map in the opposite direction of the drag)
            this.offsetX -= dx;
            this.offsetY += dy; // Positive because y-axis is inverted

            // Ensure the offset stays within bounds
            const maxOffset = this.mapSize * (1 - 1 / this.zoomLevel);
            this.offsetX = Math.max(0, Math.min(maxOffset, this.offsetX));
            this.offsetY = Math.max(0, Math.min(maxOffset, this.offsetY));

            this.lastX = x;
            this.lastY = y;
            this.draw();
            return;
        }

        this.hoveredRune = null;
        if (this.showRunes && this.runes.length > 0) {
            for (const rune of this.runes) {
                const dx = toPixelX(rune.x);
                const dy = toPixelY(rune.y);
                const distanceTip = Math.sqrt(Math.pow(x - dx, 2) + Math.pow(y - dy, 2));
                const headY = dy - 29;
                const distanceHead = Math.sqrt(Math.pow(x - dx, 2) + Math.pow(y - headY, 2));

                if (distanceTip < 15 || distanceHead < 20) {
                    this.hoveredRune = rune;
                    this.hoveredDungeon = null;
                    this.hoveredSystem = null;
                    this.hoveredJourneyPoint = null;
                    this.hoveredSpaceStation = null;
                    this.hoveredEnemyStation = null;
                    this.draw();
                    return;
                }
            }
        }

        this.hoveredDungeon = null;
        if (this.showDungeons && this.dungeons.length > 0) {
            for (const dungeon of this.dungeons) {
                const dx = toPixelX(dungeon.x);
                const dy = toPixelY(dungeon.y);

                // Check distance to pin tip (original check)
                const distanceTip = Math.sqrt(Math.pow(x - dx, 2) + Math.pow(y - dy, 2));

                // Check distance to pin head (center of the circle/icon)
                // In drawPin: circleCenterY = y - triangleHeight (15) - circleRadius (14) = y - 29
                const headY = dy - 29;
                const distanceHead = Math.sqrt(Math.pow(x - dx, 2) + Math.pow(y - headY, 2));

                // Use slightly larger radius (20) for head to make hovering easier
                if (distanceTip < 15 || distanceHead < 20) {
                    this.hoveredDungeon = dungeon;
                    this.hoveredRune = null;
                    this.hoveredSystem = null;
                    this.hoveredJourneyPoint = null;
                    this.hoveredSpaceStation = null;
                    this.hoveredEnemyStation = null;
                    this.draw(); // Redraw to show tooltip
                    return;
                }
            }
        }

        // Check if mouse is over any journey point first
        if (this.showPlayerJourney && this.journalData && this.journalData.fullJournal.length > 0) {
            let foundJourneyPoint = false;
            const systemVisits = new Map();
            this.journalData.fullJournal.forEach(entry => {
                systemVisits.set(entry.coordinate_x + ',' + entry.coordinate_y, entry.date);
            });

            for (const [coords, date] of systemVisits) {
                const [coordX, coordY] = coords.split(',').map(Number);
                const pixelX = padding.left + ((coordX - this.offsetX) / this.mapSize) * graphWidth * this.zoomLevel;
                const pixelY = this.canvas.height - padding.bottom - ((coordY - this.offsetY) / this.mapSize) * graphHeight * this.zoomLevel;

                const distance = Math.sqrt(Math.pow(x - pixelX, 2) + Math.pow(y - pixelY, 2));

                if (distance < 10) {
                    this.hoveredJourneyPoint = { x: coordX, y: coordY, date: date };
                    this.hoveredSystem = null;
                    foundJourneyPoint = true;
                    break;
                }
            }

            if (!foundJourneyPoint) {
                this.hoveredJourneyPoint = null;
            }
        }

        // If not hovering over a journey point, check for systems
        if (!this.hoveredJourneyPoint) {
            // Nearest rather than first match, so a test station lands on the system pointed at
            let nearestDistance = 10;
            this.hoveredSystem = null;
            for (const system of this.getVisibleSystems()) {
                const systemX = padding.left + ((system.coordinate_x - this.offsetX) / this.mapSize) * graphWidth * this.zoomLevel;
                const systemY = this.canvas.height - padding.bottom - ((system.coordinate_y - this.offsetY) / this.mapSize) * graphHeight * this.zoomLevel;
                const distance = Math.sqrt(Math.pow(x - systemX, 2) + Math.pow(y - systemY, 2));

                if (distance < nearestDistance) {
                    this.hoveredSystem = system;
                    nearestDistance = distance;
                }
            }
        }

        // Check if mouse is over any squadron space station
        if (this.showSpaceStations && this.squadronSpaceStations && this.squadronSpaceStations.length > 0) {
            let foundSS = false;
            for (const ss of this.squadronSpaceStations) {
                const ssX = padding.left + ((ss.x - this.offsetX) / this.mapSize) * graphWidth * this.zoomLevel;
                const ssY = this.canvas.height - padding.bottom - ((ss.y - this.offsetY) / this.mapSize) * graphHeight * this.zoomLevel;
                const distance = Math.sqrt(Math.pow(x - ssX, 2) + Math.pow(y - ssY, 2));
                if (distance < 10) {
                    this.hoveredSpaceStation = ss;
                    this.hoveredJourneyPoint = null;
                    this.hoveredSystem = null;
                    foundSS = true;
                    break;
                }
            }
            if (!foundSS) {
                this.hoveredSpaceStation = null;
            }
        } else {
            this.hoveredSpaceStation = null;
        }

        // Check if mouse is over any enemy station
        if (this.showEnemyStations && this.enemyStations && this.enemyStations.length > 0) {
            let foundEnemyStation = false;
            for (const station of this.enemyStations) {
                const stationX = padding.left + ((station.x - this.offsetX) / this.mapSize) * graphWidth * this.zoomLevel;
                const stationY = this.canvas.height - padding.bottom - ((station.y - this.offsetY) / this.mapSize) * graphHeight * this.zoomLevel;
                const distance = Math.sqrt(Math.pow(x - stationX, 2) + Math.pow(y - stationY, 2));
                if (distance < 10) {
                    this.hoveredEnemyStation = station;
                    this.hoveredJourneyPoint = null;
                    this.hoveredSystem = null;
                    this.hoveredSpaceStation = null;
                    foundEnemyStation = true;
                    break;
                }
            }
            if (!foundEnemyStation) {
                this.hoveredEnemyStation = null;
            }
        } else {
            this.hoveredEnemyStation = null;
        }

        this.updateHoveredUnexplored(x, y, toPixelX, toPixelY, graphWidth, graphHeight);

        this.draw();
    }

    handleMouseDown(e) {
        this.isDragging = true;
        const rect = this.canvas.getBoundingClientRect();
        this.lastX = e.clientX - rect.left;
        this.lastY = e.clientY - rect.top;
        this.clickStart = e.button === 0 ? { x: this.lastX, y: this.lastY } : null;
    }

    handleMouseUp(e) {
        this.isDragging = false;
        if (!this.clickStart) return;
        const { x, y } = this.clickStart;
        this.clickStart = null;
        if (!this.isInsideGraph(x, y)) return;

        // Hover state can be stale after a zoom, so refresh it before acting on it
        this.handleMouseMove(e);
        if (this.hoveredPlacedStation) {
            this.placedTestStations = this.placedTestStations.filter(s => s !== this.hoveredPlacedStation);
        } else if (this.testStationEnabled) {
            this.placeTestStation();
        } else {
            return;
        }
        this.updateClearTestStationsButton();
        this.handleMouseMove(e);
    }

    handleWheel(e) {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Calculate the coordinate under the mouse before zoom
        const padding = this.getPadding();
        const graphWidth = this.canvas.width - padding.left - padding.right;
        const graphHeight = this.canvas.height - padding.top - padding.bottom;

        const coordX = this.offsetX + ((mouseX - padding.left) / (graphWidth * this.zoomLevel)) * this.mapSize;
        const coordY = this.offsetY + ((this.canvas.height - mouseY - padding.bottom) / (graphHeight * this.zoomLevel)) * this.mapSize;

        // Update zoom level
        const delta = e.deltaY;
        const zoomFactor = delta > 0 ? 0.9 : 1.1;
        const newZoomLevel = this.zoomLevel * zoomFactor;

        // Prevent zooming out beyond initial view
        if (newZoomLevel < 1) {
            this.zoomLevel = 1;
            this.offsetX = 0;
            this.offsetY = 0;
            this.draw();
            return;
        }

        // Limit maximum zoom (increased by 100%)
        this.zoomLevel = Math.min(100, newZoomLevel);

        // Calculate new offset to keep the point under the mouse in the same position
        const newCoordX = this.offsetX + ((mouseX - padding.left) / (graphWidth * this.zoomLevel)) * this.mapSize;
        const newCoordY = this.offsetY + ((this.canvas.height - mouseY - padding.bottom) / (graphHeight * this.zoomLevel)) * this.mapSize;

        this.offsetX += (coordX - newCoordX);
        this.offsetY += (coordY - newCoordY);

        // Ensure the offset stays within bounds
        const maxOffset = this.mapSize * (1 - 1 / this.zoomLevel);
        this.offsetX = Math.max(0, Math.min(maxOffset, this.offsetX));
        this.offsetY = Math.max(0, Math.min(maxOffset, this.offsetY));

        this.draw();
    }

    handleTouchStart(e) {
        if (e.touches.length === 2) {
            this.isPinching = true;
            this.touchStartDistance = this.getDistance(e.touches[0], e.touches[1]);
            this.touchStartZoomLevel = this.zoomLevel;
            this.touchStartOffsetX = this.offsetX;
            this.touchStartOffsetY = this.offsetY;
            this.touchStartCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            this.touchStartCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        } else if (e.touches.length === 1) {
            const currentTime = Date.now();
            const timeDiff = currentTime - this.lastTouchTime;

            // Check for double tap (within 300ms)
            if (timeDiff < 300 && timeDiff > 0) {
                // Double tap detected - zoom in/out
                const rect = this.canvas.getBoundingClientRect();
                const x = e.touches[0].clientX - rect.left;
                const y = e.touches[0].clientY - rect.top;

                if (this.zoomLevel > 1) {
                    // Zoom out to fit all
                    this.zoomLevel = 1;
                    this.offsetX = 0;
                    this.offsetY = 0;
                } else {
                    // Zoom in to 2x
                    this.zoomLevel = 2;

                    // Calculate the coordinate under the tap point
                    const padding = this.getPadding();
                    const graphWidth = this.canvas.width - padding.left - padding.right;
                    const graphHeight = this.canvas.height - padding.top - padding.bottom;

                    const coordX = this.offsetX + ((x - padding.left) / (graphWidth * 1)) * this.mapSize;
                    const coordY = this.offsetY + ((this.canvas.height - y - padding.bottom) / (graphHeight * 1)) * this.mapSize;

                    // Center the view on the tapped point
                    this.offsetX = coordX - (graphWidth * this.zoomLevel / 2 / graphWidth) * this.mapSize;
                    this.offsetY = coordY - (graphHeight * this.zoomLevel / 2 / graphHeight) * this.mapSize;

                    // Ensure the offset stays within bounds
                    const maxOffset = this.mapSize * (1 - 1 / this.zoomLevel);
                    this.offsetX = Math.max(0, Math.min(maxOffset, this.offsetX));
                    this.offsetY = Math.max(0, Math.min(maxOffset, this.offsetY));
                }

                this.draw();
                this.lastTouchTime = 0; // Reset to prevent triple tap
                return;
            }

            this.lastTouchTime = currentTime;
            this.isDragging = true;
            this.lastX = e.touches[0].clientX - this.canvas.getBoundingClientRect().left;
            this.lastY = e.touches[0].clientY - this.canvas.getBoundingClientRect().top;
        }
    }

    handleTouchMove(e) {
        e.preventDefault(); // Prevent default touch behavior

        if (this.isPinching && e.touches.length === 2) {
            const currentDistance = this.getDistance(e.touches[0], e.touches[1]);
            const zoomFactor = currentDistance / this.touchStartDistance;
            const newZoomLevel = this.touchStartZoomLevel * zoomFactor;

            // Limit zoom levels
            if (newZoomLevel < 1) {
                this.zoomLevel = 1;
                this.offsetX = 0;
                this.offsetY = 0;
            } else {
                this.zoomLevel = Math.min(100, newZoomLevel);

                // Calculate the center point between the two touches
                const currentCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                const currentCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;

                // Calculate the coordinate under the center point before zoom
                const rect = this.canvas.getBoundingClientRect();
                const padding = this.getPadding();
                const graphWidth = this.canvas.width - padding.left - padding.right;
                const graphHeight = this.canvas.height - padding.top - padding.bottom;

                const coordX = this.touchStartOffsetX + ((currentCenterX - rect.left - padding.left) / (graphWidth * this.touchStartZoomLevel)) * this.mapSize;
                const coordY = this.touchStartOffsetY + ((this.canvas.height - (currentCenterY - rect.top) - padding.bottom) / (graphHeight * this.touchStartZoomLevel)) * this.mapSize;

                // Calculate new offset to keep the point under the center in the same position
                const newCoordX = this.offsetX + ((currentCenterX - rect.left - padding.left) / (graphWidth * this.zoomLevel)) * this.mapSize;
                const newCoordY = this.offsetY + ((this.canvas.height - (currentCenterY - rect.top) - padding.bottom) / (graphHeight * this.zoomLevel)) * this.mapSize;

                this.offsetX += (coordX - newCoordX);
                this.offsetY += (coordY - newCoordY);

                // Ensure the offset stays within bounds
                const maxOffset = this.mapSize * (1 - 1 / this.zoomLevel);
                this.offsetX = Math.max(0, Math.min(maxOffset, this.offsetX));
                this.offsetY = Math.max(0, Math.min(maxOffset, this.offsetY));
            }

            this.draw();
        } else if (this.isDragging && e.touches.length === 1) {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.touches[0].clientX - rect.left;
            const y = e.touches[0].clientY - rect.top;

            // Calculate the movement in coordinate space
            const padding = this.getPadding();
            const graphWidth = this.canvas.width - padding.left - padding.right;
            const graphHeight = this.canvas.height - padding.top - padding.bottom;

            const dx = (x - this.lastX) / (graphWidth * this.zoomLevel) * this.mapSize;
            const dy = (y - this.lastY) / (graphHeight * this.zoomLevel) * this.mapSize;

            // Update offset (negative because we want to move the map in the opposite direction of the drag)
            this.offsetX -= dx;
            this.offsetY += dy; // Positive because y-axis is inverted

            // Ensure the offset stays within bounds
            const maxOffset = this.mapSize * (1 - 1 / this.zoomLevel);
            this.offsetX = Math.max(0, Math.min(maxOffset, this.offsetX));
            this.offsetY = Math.max(0, Math.min(maxOffset, this.offsetY));

            this.lastX = x;
            this.lastY = y;
            this.draw();
        }
    }

    handleTouchEnd(e) {
        this.isPinching = false;
        this.isDragging = false;
    }

    getDistance(touch1, touch2) {
        const dx = touch1.clientX - touch2.clientX;
        const dy = touch1.clientY - touch2.clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    getPadding() {
        // Adjust padding based on screen size for better mobile experience
        const isMobile = this.canvas.width < 768;
        if (isMobile) {
            return {
                left: 35,
                right: 80,
                top: 30,
                bottom: 30
            };
        } else {
            return {
                left: 60,
                right: 160,
                top: 40,
                bottom: 40
            };
        }
    }
}

// Initialize the map when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    let universeMap = null;

    // Function to initialize the map
    function initializeMap() {
        if (!universeMap) {
            universeMap = new UniverseMap('universeMap');
        }
        universeMap.draw();
    }

    // Add button to load systems
    const loadButton = document.getElementById('loadSystemsBtn');
    const apiKeyInput = document.getElementById('systems_api_key');

    // Load saved API key from localStorage
    if (apiKeyInput) {
        const savedApiKey = localStorage.getItem('systems_api_key');
        if (savedApiKey) {
            apiKeyInput.value = savedApiKey;
        }
    }

    if (loadButton && apiKeyInput) {
        loadButton.addEventListener('click', async () => {
            const apiKey = apiKeyInput.value.trim();
            if (!apiKey) {
                alert('Please enter your API key');
                return;
            }

            // Save API key to localStorage
            localStorage.setItem('systems_api_key', apiKey);

            try {
                loadButton.disabled = true;
                loadButton.textContent = 'Loading...';

                // Initialize global cache if it doesn't already exist
                window.runesDataCache = window.runesDataCache || { systems: null, journal: null, user: null, apiServer: null };

                // Load systems. This button is an explicit (re)load action, so it
                // always fetches fresh data with the current API key rather than
                // reusing a cached response from a previous, possibly different,
                // server/key (the cache had otherwise made a second load with a
                // different key silently keep showing the first server's data).
                // Streamed: systems are parsed, drawn and stored batch by batch while
                // the (very large) response is still downloading
                const { response: systemsResponse, data: systemsData } = await fetchGameApiStreamed('/api/public/systems', {
                    headers: {
                        'Accept': 'application/json',
                        'sodyssey-api-key': apiKey
                    }
                }, {
                    arrayKey: 'systems',
                    onResponse: (response) => {
                        // The Steam server hosts a bigger 7000x7000 universe; resize the map accordingly
                        universeMap.setMapSize(response.apiServer === 'steam' ? 7000 : 2000);
                        universeMap.beginSystemsLoad();
                    },
                    onItems: (systems) => universeMap.appendSystems(systems),
                    onProgress: (bytes) => {
                        loadButton.textContent = `Loading systems... ${(bytes / 1048576).toFixed(0)} MB`;
                    }
                });

                if (!systemsResponse.ok) {
                    throw new Error(`Server responded with status ${systemsResponse.status}`);
                }

                universeMap.finishSystemsLoad();
                loadButton.textContent = 'Loading...';
                window.runesDataCache.systems = systemsData;
                window.runesDataCache.apiServer = systemsResponse.apiServer;
                // Stored only after the download so it doesn't compete with it (runs in the background)
                if (window.NodesDB) NodesDB.saveSystems(systemsData.systems);

                // Add a 1 second delay between requests
                await new Promise(resolve => setTimeout(resolve, 1000));

                // Load journal
                const journalResponse = await fetchGameApi('/api/public/journal', {
                    headers: {
                        'Accept': 'application/json',
                        'sodyssey-api-key': apiKey
                    }
                });

                if (!journalResponse.ok) {
                    throw new Error(`Server responded with status ${journalResponse.status}`);
                }

                const journalData = await journalResponse.json();
                if (journalData.fullJournal && journalData.fullJournal.length > 0) {
                    // universeMap.setPlayerPosition(journalData.fullJournal[0]);
                    universeMap.setJournalData(journalData);
                }

                // Fetch user API for squadronSpaceStations
                const userResponse = await fetchGameApi('/api/public/user', {
                    headers: {
                        'Accept': 'application/json',
                        'sodyssey-api-key': apiKey
                    }
                });
                if (userResponse.ok) {
                    const userData = await userResponse.json();
                    if (userData.data && userData.data.squadronSpaceStations && Array.isArray(userData.data.squadronSpaceStations)) {
                        universeMap.squadronSpaceStations = userData.data.squadronSpaceStations.map(ss => ({
                            ...ss,
                            x: ss.system.coordinate_x,
                            y: ss.system.coordinate_y
                        }));
                    }

                    // Player position
                    if (userData.data && userData.data.currentSystem) {
                        coord_x = userData.data.currentSystem.coordinate_x;
                        coord_y = userData.data.currentSystem.coordinate_y;
                        universeMap.setPlayerPosition({ x: coord_x, y: coord_y });
                        // Start zoomed in on the player rather than the whole universe
                        universeMap.zoomToArea(coord_x, coord_y, 500);
                    }

                    // Handle voyager data
                    if (userData.data && userData.data.voyager &&
                        typeof userData.data.voyager.current_x === 'number' &&
                        typeof userData.data.voyager.current_y === 'number') {
                        universeMap.setVoyagerPosition({
                            x: userData.data.voyager.current_x,
                            y: userData.data.voyager.current_y
                        });
                    } else {
                        universeMap.setVoyagerPosition(null);
                    }

                    // Load stations data and filter enemy stations
                    const stationsResponse = await fetchGameApi('/api/public/stations', {
                        headers: {
                            'Accept': 'application/json',
                            'sodyssey-api-key': apiKey
                        }
                    });

                    if (stationsResponse.ok) {
                        const stationsData = await stationsResponse.json();
                        const userSquadron = userData.data.squadron?.name;

                        // Filter out user's own squadron stations, keep only enemy stations
                        if (stationsData.stations && userSquadron) {
                            universeMap.enemyStations = stationsData.stations.filter(station =>
                                station.squadron !== userSquadron
                            );
                        } else {
                            universeMap.enemyStations = [];
                        }
                    }

                    // Fetch dungeons
                    try {
                        const dungeonsResponse = await fetchGameApi('/api/public/dungeons', {
                            headers: {
                                'Accept': 'application/json',
                                'sodyssey-api-key': apiKey
                            }
                        });

                        if (dungeonsResponse.ok) {
                            const dungeonsData = await dungeonsResponse.json();
                            universeMap.loadDungeons(dungeonsData);
                        } else {
                            console.warn(`Failed to load dungeons: ${dungeonsResponse.status}`);
                        }
                    } catch (error) {
                        console.warn("Error loading dungeons:", error);
                    }

                    // Fetch runes
                    try {
                        const runesResponse = await fetchGameApi('/api/public/activerunes', {
                            headers: {
                                'Accept': 'application/json',
                                'sodyssey-api-key': apiKey
                            }
                        });

                        if (runesResponse.ok) {
                            const runesData = await runesResponse.json();
                            universeMap.loadRunes(runesData);
                        } else {
                            console.warn(`Failed to load runes: ${runesResponse.status}`);
                        }
                    } catch (error) {
                        console.warn("Error loading runes:", error);
                    }

                    universeMap.draw();
                }

                loadButton.disabled = false;
                loadButton.textContent = 'Load Systems';
            } catch (error) {
                alert('Failed to load data: ' + error.message);
                loadButton.disabled = false;
                loadButton.textContent = 'Load Systems';
            }
        });
    }

    // Add event listener for tab switching
    const universeMapTab = document.querySelector('.tab[data-tab="universe-map-tab"]');
    if (universeMapTab) {
        universeMapTab.addEventListener('click', () => {
            // Initialize and draw the map when switching to the universe map tab
            initializeMap();
        });
    }

    // Initialize the map immediately if we're on the universe map tab
    if (document.getElementById('universe-map-tab').classList.contains('active')) {
        initializeMap();
    }
});

