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
        const time = Date.now();

        // Floor base
        ctx.fillStyle = isCurrentRoom ? '#08080f' : '#050508';
        ctx.fillRect(rx, ry, room.width, room.height);

        // Isometric floor tiles with variation
        const tileSize = 40;
        for (let tx = 0; tx < room.width; tx += tileSize) {
            for (let ty = 0; ty < room.height; ty += tileSize) {
                const tileSeed = ((tx * 7 + ty * 13) % 100) / 100;
                const brightness = isCurrentRoom ? 8 + tileSeed * 6 : 4 + tileSeed * 3;
                ctx.fillStyle = `rgb(${brightness}, ${brightness}, ${brightness + 8})`;
                ctx.fillRect(rx + tx + 1, ry + ty + 1, tileSize - 2, tileSize - 2);

                // Random crack marks
                if (tileSeed > 0.8) {
                    ctx.strokeStyle = `rgba(0, 212, 255, ${0.03 + tileSeed * 0.02})`;
                    ctx.lineWidth = 0.5;
                    ctx.beginPath();
                    ctx.moveTo(rx + tx + 5, ry + ty + tileSize * 0.3);
                    ctx.lineTo(rx + tx + tileSize * 0.7, ry + ty + tileSize * 0.6);
                    ctx.stroke();
                }
            }
        }

        // Grid lines (subtle)
        ctx.strokeStyle = isCurrentRoom ? 'rgba(0, 212, 255, 0.025)' : 'rgba(0, 100, 150, 0.015)';
        ctx.lineWidth = 1;
        for (let tx = 0; tx <= room.width; tx += tileSize) {
            ctx.beginPath();
            ctx.moveTo(rx + tx, ry);
            ctx.lineTo(rx + tx, ry + room.height);
            ctx.stroke();
        }
        for (let ty = 0; ty <= room.height; ty += tileSize) {
            ctx.beginPath();
            ctx.moveTo(rx, ry + ty);
            ctx.lineTo(rx + room.width, ry + ty);
            ctx.stroke();
        }

        // Thick walls with depth
        const wallThick = 16;
        // Top wall
        ctx.fillStyle = '#0c0c18';
        ctx.fillRect(rx, ry, room.width, wallThick);
        ctx.fillStyle = '#101020';
        ctx.fillRect(rx, ry + wallThick, room.width, 4);
        // Bottom wall
        ctx.fillStyle = '#0c0c18';
        ctx.fillRect(rx, ry + room.height - wallThick/2, room.width, wallThick/2);
        // Left wall
        ctx.fillStyle = '#0c0c18';
        ctx.fillRect(rx, ry, wallThick, room.height);
        ctx.fillStyle = '#101020';
        ctx.fillRect(rx + wallThick, ry, 4, room.height);
        // Right wall
        ctx.fillStyle = '#0c0c18';
        ctx.fillRect(rx + room.width - wallThick, ry, wallThick, room.height);
        ctx.fillStyle = '#101020';
        ctx.fillRect(rx + room.width - wallThick - 4, ry, 4, room.height);

        // Wall border glow
        ctx.strokeStyle = isCurrentRoom ? 'rgba(0, 212, 255, 0.15)' : 'rgba(0, 100, 150, 0.08)';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, room.width, room.height);

        // Wall glow gradient (top)
        const wallGrad = ctx.createLinearGradient(rx, ry, rx, ry + 50);
        wallGrad.addColorStop(0, `rgba(0, 212, 255, ${isCurrentRoom ? 0.06 : 0.02})`);
        wallGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(rx, ry, room.width, 50);

        // Corner accents (glowing L-brackets)
        const cs = 20;
        ctx.strokeStyle = `rgba(0, 212, 255, ${0.12 + Math.sin(time / 2000) * 0.05})`;
        ctx.lineWidth = 2;
        [
            [rx + 4, ry + 4, rx + cs, ry + 4, rx + 4, ry + cs],
            [rx + room.width - 4, ry + 4, rx + room.width - cs, ry + 4, rx + room.width - 4, ry + cs],
            [rx + 4, ry + room.height - 4, rx + cs, ry + room.height - 4, rx + 4, ry + room.height - cs],
            [rx + room.width - 4, ry + room.height - 4, rx + room.width - cs, ry + room.height - 4, rx + room.width - 4, ry + room.height - cs]
        ].forEach(([x1, y1, x2, y2, x3, y3]) => {
            ctx.beginPath();
            ctx.moveTo(x2, y2);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x3, y3);
            ctx.stroke();
        });

        // Torches on walls (every 120px along top and bottom)
        if (isCurrentRoom) {
            for (let tx = 80; tx < room.width - 60; tx += 120) {
                this.drawTorch(ctx, rx + tx, ry + 8, time);
                this.drawTorch(ctx, rx + tx, ry + room.height - 18, time + tx * 50);
            }
        }

        // Room type indicators
        if (room.type === 'treasure' && !room.cleared) {
            const chestX = rx + room.width / 2 - 14;
            const chestY = ry + room.height / 2 - 12;
            // Glow ring
            ctx.save();
            ctx.globalAlpha = 0.15 + Math.sin(time / 400) * 0.1;
            const chestGlow = ctx.createRadialGradient(chestX + 14, chestY + 10, 5, chestX + 14, chestY + 10, 50);
            chestGlow.addColorStop(0, 'rgba(255, 215, 0, 0.5)');
            chestGlow.addColorStop(1, 'transparent');
            ctx.fillStyle = chestGlow;
            ctx.fillRect(chestX - 40, chestY - 40, 108, 100);
            ctx.restore();
            // Chest body
            ctx.fillStyle = '#6B4C12';
            ctx.fillRect(chestX, chestY, 28, 20);
            ctx.fillStyle = '#8B6914';
            ctx.fillRect(chestX + 1, chestY + 1, 26, 9);
            ctx.fillStyle = '#DAA520';
            ctx.fillRect(chestX + 2, chestY + 2, 24, 7);
            // Lock
            ctx.fillStyle = '#FFD700';
            ctx.shadowBlur = 12;
            ctx.shadowColor = '#FFD700';
            ctx.fillRect(chestX + 12, chestY + 6, 4, 9);
            ctx.shadowBlur = 0;
            // Metal bands
            ctx.fillStyle = '#555';
            ctx.fillRect(chestX, chestY + 10, 28, 2);
        }

        if (room.type === 'boss' && !room.cleared) {
            // Blood-red ominous glow
            ctx.save();
            ctx.globalAlpha = 0.08 + Math.sin(time / 500) * 0.04;
            const bossGlow = ctx.createRadialGradient(
                rx + room.width/2, ry + room.height/2, 30,
                rx + room.width/2, ry + room.height/2, 250
            );
            bossGlow.addColorStop(0, 'rgba(255, 0, 40, 0.4)');
            bossGlow.addColorStop(0.5, 'rgba(120, 0, 20, 0.15)');
            bossGlow.addColorStop(1, 'transparent');
            ctx.fillStyle = bossGlow;
            ctx.fillRect(rx, ry, room.width, room.height);
            ctx.restore();

            // Skull warning
            ctx.save();
            ctx.globalAlpha = 0.2 + Math.sin(time / 800) * 0.1;
            ctx.fillStyle = '#ff0030';
            ctx.font = '24px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('☠', rx + room.width/2, ry + 40);
            ctx.restore();
        }

        // Ambient particles
        if (isCurrentRoom) {
            ParticleSystem.ambient(room.worldX, room.worldY, room.width, room.height);
        }
    }

    drawTorch(ctx, x, y, timeSeed) {
        const t = Date.now() + timeSeed;
        const flicker = Math.sin(t / 100) * 0.3 + Math.sin(t / 67) * 0.2;

        // Torch bracket
        ctx.fillStyle = '#444';
        ctx.fillRect(x - 2, y, 4, 10);

        // Flame glow
        ctx.save();
        const glowR = 35 + flicker * 10;
        const glow = ctx.createRadialGradient(x, y, 2, x, y, glowR);
        glow.addColorStop(0, `rgba(255, 140, 0, ${0.15 + flicker * 0.05})`);
        glow.addColorStop(0.5, `rgba(255, 80, 0, ${0.06 + flicker * 0.02})`);
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.fillRect(x - glowR, y - glowR, glowR * 2, glowR * 2);
        ctx.restore();

        // Flame
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(x - 2, y - 5, 4, 5);
        ctx.fillStyle = '#ffaa00';
        ctx.fillRect(x - 1, y - 7 + flicker * 2, 2, 4);
        ctx.fillStyle = '#ffdd44';
        ctx.fillRect(x, y - 6 + flicker, 1, 2);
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
