// ========================================
// QUEST SYSTEM — Daily quests, story, etc.
// ========================================

const QuestSystem = {
    dailyQuests: [],
    dailyCompleted: false,
    dailyTimer: 0,

    initDaily() {
        this.dailyQuests = [
            {
                name: 'Eliminate 20 enemies',
                description: 'Kill 20 enemies',
                target: 20,
                current: 0,
                type: 'kill',
                completed: false,
                reward: { exp: 200, gold: 100 }
            },
            {
                name: 'Deal 1000 damage',
                description: 'Deal total 1000 damage',
                target: 1000,
                current: 0,
                type: 'damage',
                completed: false,
                reward: { exp: 150, gold: 50 }
            },
            {
                name: 'Clear 3 rooms',
                description: 'Clear 3 dungeon rooms',
                target: 3,
                current: 0,
                type: 'rooms',
                completed: false,
                reward: { exp: 300, gold: 150 }
            }
        ];
    },

    update(dt) {
        // Update quest progress
        this.dailyQuests.forEach(quest => {
            if (quest.completed) return;

            switch (quest.type) {
                case 'kill':
                    quest.current = Player.killCount;
                    break;
                case 'damage':
                    quest.current = Math.floor(Player.totalDamage);
                    break;
                case 'rooms':
                    quest.current = Player.dungeonsClear;
                    break;
            }

            if (quest.current >= quest.target && !quest.completed) {
                quest.completed = true;
                // Give rewards
                Player.gainExp(quest.reward.exp);
                Player.gold += quest.reward.gold;
                GameUI.showNotification(`QUEST COMPLETE: ${quest.name}`, 'quest');
                AudioEngine.playLevelUp();
            }
        });
    }
};
