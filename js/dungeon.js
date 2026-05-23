// ========================================
// DUNGEON SYSTEM — Procedural generation
// ========================================

class Room {
    constructor(x, y, width, height, type = 'combat') {
        this.gridX = x;
        this.gridY = y;
        this.width = width;
        this.height = height;
        this.type = type; // combat, treasure, boss, start, exit
        this.worldX = x * (width + 60);
        this.worldY = y * (height + 60);
        this.enemies = [];
        this.items = [];
        this.cleared = false;
        this.connections = []; // connected rooms
        this.discovered = false;
        this.doorways = []; // {dir: 'north'|'south'|'east'|'west', targetRoom: Room}
    }
}

class Dungeon {
    constructor(config) {
        this.name = config.name || 'DUNGEON';
        this.floor = config.floor || 1;
        this.difficulty = config.difficulty || 1;
        this.roomCount = config.rooms || 6;
        this.bossType = config.boss || 'giant_spider';
        this.enemyTypes = config.enemies || ['goblin'];
        this.rooms = [];
        this.currentRoom = null;
        this.currentRoomIndex = 0;
        this.roomWidth = 600;
        this.roomHeight = 450;
        this.cleared = false;

        this.generate();
    }

    generate() {
        this.rooms = [];
        
        // Generate rooms in a path-like layout
        const totalRooms = this.roomCount;
        
        for (let i = 0; i < totalRooms; i++) {
            let type = 'combat';
            if (i === 0) type = 'start';
            else if (i === totalRooms - 1) type = 'boss';
            else if (i === Math.floor(totalRooms / 2)) type = 'treasure';
            else if (Utils.chance(20)) type = 'treasure';

            const room = new Room(
                i % 3,
                Math.floor(i / 3),
                this.roomWidth,
                this.roomHeight,
                type
            );

            // Recalculate world positions to be sequential
            room.worldX = i * (this.roomWidth + 100);
            room.worldY = 0;

            this.rooms.push(room);
        }

        // Connect rooms
        for (let i = 0; i < this.rooms.length - 1; i++) {
            this.rooms[i].connections.push(this.rooms[i + 1]);
            this.rooms[i + 1].connections.push(this.rooms[i]);
            this.rooms[i].doorways.push({ dir: 'east', targetRoom: this.rooms[i + 1] });
            this.rooms[i + 1].doorways.push({ dir: 'west', targetRoom: this.rooms[i] });
        }

        // Populate rooms
        this.rooms.forEach(room => this.populateRoom(room));

        // Set start room
        this.currentRoom = this.rooms[0];
        this.currentRoom.discovered = true;
        this.currentRoom.cleared = true;

        // Position player
        Player.x = this.currentRoom.worldX + this.roomWidth / 2 - Player.w / 2;
        Player.y = this.currentRoom.worldY + this.roomHeight / 2 - Player.h / 2;

        // Position shadows near player
        Player.shadows.forEach(s => {
            s.x = Player.x + Utils.randomRange(-40, 40);
            s.y = Player.y + Utils.randomRange(-30, 30);
        });
    }

    populateRoom(room) {
        if (room.type === 'start') return;

        if (room.type === 'boss') {
            const boss = new Enemy(
                room.worldX + room.width / 2 - 30,
                room.worldY + room.height / 2 - 30,
                this.bossType
            );
            // Scale boss with difficulty
            boss.maxHp = Math.floor(boss.maxHp * (1 + this.difficulty * 0.2));
            boss.hp = boss.maxHp;
            boss.atk = Math.floor(boss.atk * (1 + this.difficulty * 0.15));
            room.enemies.push(boss);
            return;
        }

        if (room.type === 'treasure') {
            // Add 1-2 guards
            const guardCount = Utils.randomInt(1, 2);
            for (let i = 0; i < guardCount; i++) {
                const type = Utils.randomChoice(this.enemyTypes);
                const enemy = new Enemy(
                    room.worldX + Utils.randomRange(60, room.width - 80),
                    room.worldY + Utils.randomRange(60, room.height - 80),
                    type
                );
                room.enemies.push(enemy);
            }
            return;
        }

        // Combat room — multiple enemies
        const enemyCount = Utils.randomInt(2, 4 + this.difficulty);
        for (let i = 0; i < enemyCount; i++) {
            const type = Utils.randomChoice(this.enemyTypes);
            const enemy = new Enemy(
                room.worldX + Utils.randomRange(60, room.width - 80),
                room.worldY + Utils.randomRange(60, room.height - 80),
                type
            );
            // Scale with difficulty
            enemy.maxHp = Math.floor(enemy.maxHp * (1 + this.difficulty * 0.1));
            enemy.hp = enemy.maxHp;
            enemy.atk = Math.floor(enemy.atk * (1 + this.difficulty * 0.08));
            room.enemies.push(enemy);
        }
    }

    update(dt) {
        if (!this.currentRoom) return;

        // Update enemies in current room
        this.currentRoom.enemies.forEach(enemy => {
            enemy.update(dt, Player);
        });

        // Check if room is cleared
        if (!this.currentRoom.cleared) {
            const allDead = this.currentRoom.enemies.every(e => e.dead);
            if (allDead) {
                this.currentRoom.cleared = true;
                if (this.currentRoom.type === 'boss') {
                    // Boss room cleared
                } else {
                    GameUI.showNotification('ROOM CLEARED!');
                    AudioEngine.playSystemNotif();
                }
            }
        }

        // Check room transitions
        this.checkRoomTransitions();
    }

    checkRoomTransitions() {
        const room = this.currentRoom;
        if (!room || !room.cleared) return;

        const px = Player.x + Player.w / 2;
        const py = Player.y + Player.h / 2;

        room.doorways.forEach(door => {
            let transition = false;

            if (door.dir === 'east' && px > room.worldX + room.width + 20) {
                transition = true;
            }
            if (door.dir === 'west' && px < room.worldX - 20) {
                transition = true;
            }
            if (door.dir === 'south' && py > room.worldY + room.height + 20) {
                transition = true;
            }
            if (door.dir === 'north' && py < room.worldY - 20) {
                transition = true;
            }

            if (transition) {
                this.enterRoom(door.targetRoom, door.dir);
            }
        });
    }

    enterRoom(room, fromDir) {
        this.currentRoom = room;
        room.discovered = true;

        // Position player at entry point
        switch (fromDir) {
            case 'east':
                Player.x = room.worldX + 30;
                Player.y = room.worldY + room.height / 2;
                break;
            case 'west':
                Player.x = room.worldX + room.width - Player.w - 30;
                Player.y = room.worldY + room.height / 2;
                break;
            case 'south':
                Player.x = room.worldX + room.width / 2;
                Player.y = room.worldY + 30;
                break;
            case 'north':
                Player.x = room.worldX + room.width / 2;
                Player.y = room.worldY + room.height - Player.h - 30;
                break;
        }

        // Boss room entrance
        if (room.type === 'boss' && !room.cleared) {
            Game.showBossEntrance(room.enemies[0]);
        }

        // Update dungeon floor display
        const roomIndex = this.rooms.indexOf(room) + 1;
        GameUI.updateDungeonInfo(this.name, 'Room ' + roomIndex + '/' + this.rooms.length);
    }

    getEnemiesInRoom() {
        return this.currentRoom ? this.currentRoom.enemies : [];
    }

    draw(ctx, camera) {
        // Draw all discovered rooms
        this.rooms.forEach(room => {
            if (!room.discovered && room !== this.currentRoom) {
                // Draw dark unexplored
                const rx = room.worldX - camera.x;
                const ry = room.worldY - camera.y;
                if (rx > -room.width && rx < ctx.canvas.width + room.width &&
                    ry > -room.height && ry < ctx.canvas.height + room.height) {
                    // Skip — too far or not discovered
                }
                return;
            }
            this.drawRoom(ctx, camera, room);
        });

        // Draw connections between rooms
        this.rooms.forEach(room => {
            if (!room.discovered) return;
            room.doorways.forEach(door => {
                if (!door.targetRoom.discovered && !room.cleared) return;
                this.drawDoorway(ctx, camera, room, door);
            });
        });

        // Draw enemies
        if (this.currentRoom) {
            this.currentRoom.enemies.forEach(enemy => {
                enemy.draw(ctx, camera);
            });
        }
    }

    drawRoom(ctx, camera, room) {
        const rx = room.worldX - camera.x;
        const ry = room.worldY - camera.y;

        // Skip if off screen
        if (rx > ctx.canvas.width + 50 || rx + room.width < -50 ||
            ry > ctx.canvas.height + 50 || ry + room.height < -50) return;

        const isCurrentRoom = room === this.currentRoom;

        // Floor
        ctx.fillStyle = isCurrentRoom ? '#0a0a14' : '#060610';
        ctx.fillRect(rx, ry, room.width, room.height);

        // Floor pattern (tiles)
        ctx.strokeStyle = isCurrentRoom ? 'rgba(0, 212, 255, 0.03)' : 'rgba(0, 100, 150, 0.02)';
        ctx.lineWidth = 1;
        const tileSize = 40;
        for (let tx = 0; tx < room.width; tx += tileSize) {
            ctx.beginPath();
            ctx.moveTo(rx + tx, ry);
            ctx.lineTo(rx + tx, ry + room.height);
            ctx.stroke();
        }
        for (let ty = 0; ty < room.height; ty += tileSize) {
            ctx.beginPath();
            ctx.moveTo(rx, ry + ty);
            ctx.lineTo(rx + room.width, ry + ty);
            ctx.stroke();
        }

        // Walls
        ctx.strokeStyle = isCurrentRoom ? 'rgba(0, 212, 255, 0.2)' : 'rgba(0, 100, 150, 0.1)';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, room.width, room.height);

        // Wall glow (inner)
        const wallGrad = ctx.createLinearGradient(rx, ry, rx, ry + 30);
        wallGrad.addColorStop(0, 'rgba(0, 212, 255, 0.06)');
        wallGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(rx, ry, room.width, 30);

        // Wall decorations
        ctx.fillStyle = '#0e0e1a';
        ctx.fillRect(rx, ry, room.width, 18); // Top wall
        ctx.fillRect(rx, ry + room.height - 10, room.width, 10); // Bottom wall
        ctx.fillRect(rx, ry, 12, room.height); // Left wall
        ctx.fillRect(rx + room.width - 12, ry, 12, room.height); // Right wall

        // Corner accents
        const cornerSize = 15;
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.15)';
        ctx.lineWidth = 1;
        // Top-left
        ctx.beginPath();
        ctx.moveTo(rx + cornerSize, ry);
        ctx.lineTo(rx, ry);
        ctx.lineTo(rx, ry + cornerSize);
        ctx.stroke();
        // Top-right
        ctx.beginPath();
        ctx.moveTo(rx + room.width - cornerSize, ry);
        ctx.lineTo(rx + room.width, ry);
        ctx.lineTo(rx + room.width, ry + cornerSize);
        ctx.stroke();
        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(rx + cornerSize, ry + room.height);
        ctx.lineTo(rx, ry + room.height);
        ctx.lineTo(rx, ry + room.height - cornerSize);
        ctx.stroke();
        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(rx + room.width - cornerSize, ry + room.height);
        ctx.lineTo(rx + room.width, ry + room.height);
        ctx.lineTo(rx + room.width, ry + room.height - cornerSize);
        ctx.stroke();

        // Room type indicators
        if (room.type === 'treasure' && !room.cleared) {
            // Draw chest
            const chestX = rx + room.width / 2 - 12;
            const chestY = ry + room.height / 2 - 10;
            ctx.fillStyle = '#8B6914';
            ctx.fillRect(chestX, chestY, 24, 18);
            ctx.fillStyle = '#DAA520';
            ctx.fillRect(chestX + 2, chestY + 2, 20, 7);
            ctx.fillStyle = '#FFD700';
            ctx.fillRect(chestX + 10, chestY + 5, 4, 8);
            // Glow
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#FFD700';
            ctx.fillRect(chestX + 10, chestY + 5, 4, 8);
            ctx.shadowBlur = 0;
        }

        if (room.type === 'boss' && !room.cleared) {
            // Ominous glow
            ctx.save();
            ctx.globalAlpha = 0.1 + Math.sin(Date.now() / 500) * 0.05;
            const bossGlow = ctx.createRadialGradient(
                rx + room.width/2, ry + room.height/2, 20,
                rx + room.width/2, ry + room.height/2, 200
            );
            bossGlow.addColorStop(0, 'rgba(255, 0, 64, 0.3)');
            bossGlow.addColorStop(1, 'transparent');
            ctx.fillStyle = bossGlow;
            ctx.fillRect(rx, ry, room.width, room.height);
            ctx.restore();
        }

        // Ambient particles
        if (isCurrentRoom) {
            ParticleSystem.ambient(room.worldX, room.worldY, room.width, room.height);
        }
    }

    drawDoorway(ctx, camera, room, door) {
        const rx = room.worldX - camera.x;
        const ry = room.worldY - camera.y;
        const doorWidth = 40;
        const doorDepth = 100;

        ctx.fillStyle = room.cleared ? 'rgba(0, 212, 255, 0.08)' : 'rgba(80, 0, 0, 0.1)';
        ctx.strokeStyle = room.cleared ? 'rgba(0, 212, 255, 0.2)' : 'rgba(100, 0, 0, 0.2)';
        ctx.lineWidth = 1;

        switch (door.dir) {
            case 'east':
                ctx.fillRect(rx + room.width - 2, ry + room.height/2 - doorWidth/2, doorDepth + 14, doorWidth);
                ctx.strokeRect(rx + room.width - 2, ry + room.height/2 - doorWidth/2, doorDepth + 14, doorWidth);
                if (room.cleared) {
                    // Arrow indicator
                    ctx.fillStyle = 'rgba(0, 212, 255, 0.4)';
                    const arrowX = rx + room.width + 20;
                    const arrowY = ry + room.height/2;
                    ctx.beginPath();
                    ctx.moveTo(arrowX, arrowY - 8);
                    ctx.lineTo(arrowX + 12, arrowY);
                    ctx.lineTo(arrowX, arrowY + 8);
                    ctx.fill();
                }
                break;
            case 'west':
                ctx.fillRect(rx - doorDepth - 12, ry + room.height/2 - doorWidth/2, doorDepth + 14, doorWidth);
                ctx.strokeRect(rx - doorDepth - 12, ry + room.height/2 - doorWidth/2, doorDepth + 14, doorWidth);
                break;
        }
    }

    drawMinimap(ctx) {
        const scale = 12;
        const padding = 5;
        ctx.clearRect(0, 0, 180, 180);

        this.rooms.forEach((room, i) => {
            const mx = padding + i * (scale + 6);
            const my = 80;

            if (!room.discovered) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                ctx.fillRect(mx, my, scale, scale);
                return;
            }

            // Room color based on type
            if (room === this.currentRoom) {
                ctx.fillStyle = '#00d4ff';
            } else if (room.type === 'boss') {
                ctx.fillStyle = room.cleared ? '#444' : '#ff2d55';
            } else if (room.type === 'treasure') {
                ctx.fillStyle = room.cleared ? '#444' : '#ffd700';
            } else {
                ctx.fillStyle = room.cleared ? '#2a2a3a' : '#4a4a6a';
            }

            ctx.fillRect(mx, my, scale, scale);
            ctx.strokeStyle = 'rgba(0, 212, 255, 0.3)';
            ctx.strokeRect(mx, my, scale, scale);

            // Connection line
            if (i < this.rooms.length - 1 && room.discovered) {
                ctx.strokeStyle = 'rgba(0, 212, 255, 0.15)';
                ctx.beginPath();
                ctx.moveTo(mx + scale, my + scale/2);
                ctx.lineTo(mx + scale + 6, my + scale/2);
                ctx.stroke();
            }
        });

        // Player dot
        const currentIndex = this.rooms.indexOf(this.currentRoom);
        if (currentIndex >= 0) {
            const px = padding + currentIndex * (scale + 6) + scale/2;
            const py = 80 + scale/2;
            ctx.fillStyle = '#00ff88';
            ctx.shadowBlur = 5;
            ctx.shadowColor = '#00ff88';
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }

        // Dungeon name
        ctx.fillStyle = 'rgba(0, 212, 255, 0.5)';
        ctx.font = '8px Orbitron';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, 90, 20);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.font = '7px Orbitron';
        ctx.fillText('Room ' + (currentIndex + 1) + '/' + this.rooms.length, 90, 35);
    }
}

// Dungeon configurations for each chapter
const DungeonConfigs = {
    chapter1: {
        name: 'INSTANCE DUNGEON',
        floor: 1,
        difficulty: 1,
        rooms: 5,
        boss: 'giant_spider',
        enemies: ['goblin', 'goblin', 'skeleton']
    },
    chapter2: {
        name: "YONG-HO'S LAIR",
        floor: 2,
        difficulty: 2,
        rooms: 6,
        boss: 'cerberus',
        enemies: ['shadow_wolf', 'goblin', 'skeleton']
    },
    chapter3: {
        name: 'DEMON CASTLE',
        floor: 3,
        difficulty: 3,
        rooms: 7,
        boss: 'igris',
        enemies: ['skeleton', 'demon', 'stone_golem']
    },
    chapter4: {
        name: 'RED GATE',
        floor: 4,
        difficulty: 4,
        rooms: 7,
        boss: 'igris',
        enemies: ['ice_elf', 'skeleton', 'stone_golem']
    },
    chapter5: {
        name: 'JEJU ISLAND',
        floor: 5,
        difficulty: 5,
        rooms: 8,
        boss: 'ant_king',
        enemies: ['ant_soldier', 'ant_soldier', 'demon']
    },
    random: {
        name: 'RANDOM DUNGEON',
        floor: 1,
        difficulty: 1,
        rooms: 6,
        boss: 'giant_spider',
        enemies: ['goblin', 'skeleton']
    }
};
