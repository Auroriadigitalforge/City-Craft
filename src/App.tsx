import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TitleScreen } from './components/TitleScreen';
import { CityView } from './components/CityView';
import { PuzzleMap } from './components/PuzzleMap';
import { PuzzleBoard } from './components/PuzzleBoard';
import { RecoveryModal, SettingsModal, StoryBeatModal } from './components/Modals';
import { DailyRewardModal } from './components/DailyRewardModal';
import { TownProblemModal } from './components/TownProblemModal';
import {
  BUILDING_MAP,
  DAILY_REWARDS,
  DEMOLISH_REFUND_RATE,
  FESTIVAL_MAP,
  LAND_PARCELS,
  MISSIONS,
  STORY_BEATS,
  TOWN_PROBLEMS,
  TOWN_PROBLEM_COOLDOWN_MS,
  getActiveTownEvent,
  getNextUpgradeCost,
  getTotalInvestedCost,
} from './game/catalog';
import { PUZZLE_LEVELS } from './game/levels';
import { audio } from './game/audio';
import {
  checkDistrictUnlocks,
  clearGameSave,
  consumeOneLife,
  createNewGameState,
  getDailyRewardStatus,
  getMissionProgressValue,
  loadGameState,
  saveGameState,
  tickTimeSystems,
  validatePlacement,
} from './game/saveManager';
import type {
  FestivalId,
  GameSettings,
  GameState,
  Rotation,
  ScreenType,
  StoryBeat,
  ToastMessage,
  WeatherType,
} from './game/types';

export default function App() {
  const initialRef = useRef<ReturnType<typeof loadGameState> | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadGameState();
  }

  const [gameState, setGameState] = useState<GameState>(initialRef.current.state);
  const [hasExistingSave, setHasExistingSave] = useState(initialRef.current.hasExistingSave);
  const [showRecovery, setShowRecovery] = useState(initialRef.current.corrupted);
  const [screen, setScreen] = useState<ScreenType>('TITLE');
  const [activeLevelId, setActiveLevelId] = useState<number>(
    initialRef.current.state.lastPlayedLevel || 1
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [problemModalOpen, setProblemModalOpen] = useState(false);
  const autoShownDailyRef = useRef(false);
  const [activeStoryBeat, setActiveStoryBeat] = useState<StoryBeat | null>(null);
  const [storyCtaRoute, setStoryCtaRoute] = useState<ScreenType | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [weather, setWeather] = useState<WeatherType>('blossoms');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const stateRef = useRef<GameState>(gameState);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  const toast = useCallback((text: string, tone: 'info' | 'success' | 'warn' = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  // Notify if recovered from backup save
  useEffect(() => {
    if (initialRef.current?.recoveredFromBackup) {
      toast('Restored your town from backup save.', 'info');
    }
  }, [toast]);

  // Keep audio engine synced with settings & screen
  useEffect(() => {
    audio.updateSettings(gameState.settings);
  }, [gameState.settings]);

  useEffect(() => {
    if (screen === 'CITY') audio.setAmbientMode('city');
    else if (screen === 'PUZZLE' || screen === 'PUZZLE_MAP') audio.setAmbientMode('puzzle');
    else audio.setAmbientMode('none');
  }, [screen]);

  // Persist helper (saves after meaningful transactions, never every frame)
  const commitState = useCallback(
    (updater: (prev: GameState) => GameState) => {
      setGameState((prev) => {
        const nextRaw = updater(prev);
        if (nextRaw === prev) return prev;
        const stamped = { ...nextRaw, lastSavedAt: Date.now() };
        stateRef.current = stamped;
        saveGameState(stamped);
        return stamped;
      });
    },
    []
  );

  // Flush passive coin accrual & life regen timers cleanly when leaving/hiding tab
  useEffect(() => {
    const flush = () => {
      saveGameState(stateRef.current);
    };
    const onVisibility = () => {
      if (document.hidden) flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Periodic 1s tick for passive coin accrual & 15-minute lives regeneration
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setGameState((prev) => {
        const ticked = tickTimeSystems(prev, now);
        if (!ticked.changed) return prev;
        stateRef.current = ticked.state;
        return ticked.state;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Gentle weather rotation every 70 seconds
  useEffect(() => {
    const cycle: WeatherType[] = ['clear', 'blossoms', 'rain'];
    let idx = 1;
    const id = window.setInterval(() => {
      idx = (idx + 1) % cycle.length;
      setWeather(cycle[idx]);
    }, 70000);
    return () => window.clearInterval(id);
  }, []);

  // Global keyboard shortcuts (Enter/Space on Title, M mute)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (screen === 'TITLE' && (e.key === 'Enter' || e.key === ' ') && !settingsOpen) {
        e.preventDefault();
        handleStartCity();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const queueStoryBeat = useCallback(
    (beatId: string, ctaRoute?: ScreenType) => {
      const beat = STORY_BEATS[beatId];
      if (!beat) return;
      if (gameState.seenStoryBeats.includes(beatId)) return;
      setActiveStoryBeat(beat);
      setStoryCtaRoute(ctaRoute ?? null);
    },
    [gameState.seenStoryBeats]
  );

  const handleFinishStoryBeat = (useCta?: boolean) => {
    if (!activeStoryBeat) return;
    const id = activeStoryBeat.id;
    commitState((prev) => ({
      ...prev,
      seenStoryBeats: prev.seenStoryBeats.includes(id)
        ? prev.seenStoryBeats
        : [...prev.seenStoryBeats, id],
    }));
    const targetRoute = storyCtaRoute;
    setActiveStoryBeat(null);
    setStoryCtaRoute(null);
    if (useCta && targetRoute) {
      setScreen(targetRoute);
    }
  };

  const handleStartCity = () => {
    audio.click();
    commitState((prev) => ({
      ...prev,
      hasStarted: true,
      seenStoryBeats: prev.seenStoryBeats.includes('intro_welcome')
        ? prev.seenStoryBeats
        : [...prev.seenStoryBeats, 'intro_welcome'],
    }));
    setHasExistingSave(true);
    setScreen('CITY');
    if (!autoShownDailyRef.current) {
      const status = getDailyRewardStatus(stateRef.current.dailyRewards, Date.now());
      if (status.canClaim) {
        autoShownDailyRef.current = true;
        window.setTimeout(() => setDailyModalOpen(true), 240);
      }
    }
  };

  const handleOpenPuzzleMap = () => {
    audio.click();
    commitState((prev) => ({ ...prev, hasStarted: true }));
    setHasExistingSave(true);
    setScreen('PUZZLE_MAP');
  };

  const handleSelectLevel = (levelId: number) => {
    if (gameState.lives.current <= 0) {
      toast('Lives recharging! Relax in town until the next life arrives.', 'warn');
      audio.invalid();
      return;
    }
    audio.click();
    setActiveLevelId(levelId);
    commitState((prev) => ({
      ...prev,
      lastPlayedLevel: levelId,
      seenStoryBeats: prev.seenStoryBeats.includes('intro_puzzle')
        ? prev.seenStoryBeats
        : [...prev.seenStoryBeats, 'intro_puzzle'],
    }));
    setScreen('PUZZLE');
  };

  const handlePuzzleComplete = useCallback(
    (levelId: number, stars: number, moves: number, bonusCoins = 0) => {
      const level = PUZZLE_LEVELS.find((l) => l.id === levelId)!;
      const snapProg = stateRef.current.levelProgress[levelId];
      const isFirstTime = !snapProg?.firstClaimed;
      const prevBest = snapProg?.bestStars ?? 0;
      const gainedStars = Math.max(0, stars - prevBest);
      const earnedCoins = isFirstTime ? level.firstTimeCoins : level.replayBonusCoins;

      commitState((prev) => {
        const curProg = prev.levelProgress[levelId];
        const firstRun = !curProg?.firstClaimed;
        const coinsAward = firstRun ? level.firstTimeCoins : level.replayBonusCoins;
        const starGain = Math.max(0, stars - (curProg?.bestStars ?? 0));
        const nextBestStars = Math.max(curProg?.bestStars ?? 0, stars);
        const nextBestMoves =
          curProg?.bestMoves !== undefined ? Math.min(curProg.bestMoves, moves) : moves;
        return {
          ...prev,
          coins: prev.coins + coinsAward + Math.max(0, bonusCoins),
          stars: prev.stars + starGain,
          lastPlayedLevel: Math.min(PUZZLE_LEVELS.length, levelId + 1),
          levelProgress: {
            ...prev.levelProgress,
            [levelId]: {
              completed: true,
              bestStars: nextBestStars,
              firstClaimed: true,
              bestMoves: nextBestMoves,
            },
          },
        };
      });

      return { earnedCoins, gainedStars, isFirstTime };
    },
    [commitState]
  );

  const handleConsumeHint = useCallback(() => {
    if (stateRef.current.hints <= 0) return false;
    commitState((prev) => {
      if (prev.hints <= 0) return prev;
      return { ...prev, hints: prev.hints - 1 };
    });
    return true;
  }, [commitState]);

  const handleConsumeLife = useCallback(() => {
    if (stateRef.current.lives.current <= 0) return false;
    commitState((prev) => {
      if (prev.lives.current <= 0) return prev;
      return consumeOneLife(prev, Date.now());
    });
    return true;
  }, [commitState]);

  const handleClaimChapterBonus = (chapterId: number) => {
    if (stateRef.current.claimedChapterHints.includes(chapterId)) return;
    const chLevels = PUZZLE_LEVELS.filter((l) => l.chapter === chapterId);
    if (!chLevels.every((l) => stateRef.current.levelProgress[l.id]?.completed)) return;
    commitState((prev) => {
      if (prev.claimedChapterHints.includes(chapterId)) return prev;
      return {
        ...prev,
        hints: prev.hints + 2,
        claimedChapterHints: [...prev.claimedChapterHints, chapterId],
      };
    });
    audio.hint();
    toast(`Chapter ${chapterId} complete! Earned +2 Hints.`, 'success');
  };

  // City actions
  const applyDistrictCheck = useCallback(
    (nextState: GameState) => {
      const checked = checkDistrictUnlocks(nextState);
      if (checked.newlyUnlocked.length > 0) {
        audio.districtUnlock();
        toast(
          `Unlocked ${checked.newlyUnlocked.join(', ')}!`,
          'success'
        );
        if (checked.storyBeatId) {
          window.setTimeout(() => {
            setActiveStoryBeat(STORY_BEATS[checked.storyBeatId!]);
            setStoryCtaRoute(null);
          }, 300);
        }
      }
      return checked.state;
    },
    [toast]
  );

  const handlePlaceBuilding = useCallback(
    (defId: string, gx: number, gy: number, rotation: Rotation) => {
      const def = BUILDING_MAP[defId];
      if (!def || stateRef.current.coins < def.cost) return false;
      const check = validatePlacement(stateRef.current, defId, gx, gy, rotation);
      if (!check.valid) return false;
      const now = Date.now();
      commitState((prev) => {
        if (prev.coins < def.cost) return prev;
        if (!validatePlacement(prev, defId, gx, gy, rotation).valid) return prev;
        if (def.category === 'Roads') {
          const roadStyle =
            def.id === 'road_garden'
              ? 'garden'
              : def.id === 'road_bridge'
                ? 'bridge'
                : 'cobble';
          const updated: GameState = {
            ...prev,
            coins: prev.coins - def.cost,
            roads: [...prev.roads, { gx, gy, style: roadStyle }],
          };
          return applyDistrictCheck(updated);
        }
        const updated: GameState = {
          ...prev,
          coins: prev.coins - def.cost,
          buildings: [
            ...prev.buildings,
            {
              instanceId: `${defId}_${now}_${Math.floor(Math.random() * 999)}`,
              defId,
              gx,
              gy,
              rotation,
              level: 1,
              storedCoins: 0,
              lastUpdatedAt: now,
              placedAt: now,
            },
          ],
        };
        return applyDistrictCheck(updated);
      });
      return true;
    },
    [applyDistrictCheck, commitState]
  );

  const handleMoveBuilding = useCallback(
    (instanceId: string, gx: number, gy: number, rotation: Rotation) => {
      commitState((prev) => {
        const target = prev.buildings.find((b) => b.instanceId === instanceId);
        if (!target) return prev;
        if (!validatePlacement(prev, target.defId, gx, gy, rotation, instanceId).valid) {
          return prev;
        }
        return {
          ...prev,
          buildings: prev.buildings.map((b) =>
            b.instanceId === instanceId
              ? { ...b, gx, gy, rotation, placedAt: Date.now() }
              : b
          ),
        };
      });
      return true;
    },
    [commitState]
  );

  const handleRotateBuilding = useCallback(
    (instanceId: string) => {
      const snap = stateRef.current;
      const target = snap.buildings.find((b) => b.instanceId === instanceId);
      if (!target) return false;
      const def = BUILDING_MAP[target.defId];
      if (!def || !def.canRotate) return false;

      const nextRot = ((target.rotation + 90) % 360) as Rotation;
      const check = validatePlacement(
        snap,
        target.defId,
        target.gx,
        target.gy,
        nextRot,
        instanceId
      );
      if (!check.valid) {
        toast(`Cannot rotate: ${check.reason ?? 'blocked'}.`, 'warn');
        audio.invalid();
        return false;
      }

      commitState((prev) => {
        const cur = prev.buildings.find((b) => b.instanceId === instanceId);
        if (!cur) return prev;
        const r = ((cur.rotation + 90) % 360) as Rotation;
        if (!validatePlacement(prev, cur.defId, cur.gx, cur.gy, r, instanceId).valid) {
          return prev;
        }
        return {
          ...prev,
          buildings: prev.buildings.map((b) =>
            b.instanceId === instanceId
              ? { ...b, rotation: r, placedAt: Date.now() }
              : b
          ),
        };
      });
      return true;
    },
    [commitState, toast]
  );

  const handleUpgradeBuilding = useCallback(
    (instanceId: string) => {
      const snap = stateRef.current;
      const target = snap.buildings.find((b) => b.instanceId === instanceId);
      if (!target) return false;
      const def = BUILDING_MAP[target.defId];
      if (!def) return false;
      const cost = getNextUpgradeCost(def, target.level);
      if (cost === null || snap.coins < cost) return false;
      commitState((prev) => {
        const cur = prev.buildings.find((b) => b.instanceId === instanceId);
        if (!cur) return prev;
        const curDef = BUILDING_MAP[cur.defId];
        if (!curDef) return prev;
        const curCost = getNextUpgradeCost(curDef, cur.level);
        if (curCost === null || prev.coins < curCost) return prev;
        const updated: GameState = {
          ...prev,
          coins: prev.coins - curCost,
          buildings: prev.buildings.map((b) =>
            b.instanceId === instanceId
              ? { ...b, level: b.level + 1, placedAt: Date.now() }
              : b
          ),
        };
        return applyDistrictCheck(updated);
      });
      toast(`${def.name} upgraded to Tier ${target.level + 1}!`, 'success');
      return true;
    },
    [applyDistrictCheck, commitState, toast]
  );

  const handleCollectBuilding = useCallback(
    (instanceId: string) => {
      const target = stateRef.current.buildings.find((b) => b.instanceId === instanceId);
      if (!target || target.storedCoins <= 0) return 0;
      const amount = target.storedCoins;
      commitState((prev) => {
        const cur = prev.buildings.find((b) => b.instanceId === instanceId);
        if (!cur || cur.storedCoins <= 0) return prev;
        const actual = cur.storedCoins;
        return {
          ...prev,
          coins: prev.coins + actual,
          totalCoinsCollected: prev.totalCoinsCollected + actual,
          buildings: prev.buildings.map((b) =>
            b.instanceId === instanceId
              ? { ...b, storedCoins: 0, lastUpdatedAt: Date.now() }
              : b
          ),
        };
      });
      return amount;
    },
    [commitState]
  );

  const handleCollectAll = useCallback(() => {
    let total = 0;
    for (const b of stateRef.current.buildings) {
      if (b.storedCoins >= 5) total += b.storedCoins;
    }
    if (total <= 0) return 0;
    commitState((prev) => {
      let sum = 0;
      for (const b of prev.buildings) {
        if (b.storedCoins >= 5) sum += b.storedCoins;
      }
      if (sum <= 0) return prev;
      return {
        ...prev,
        coins: prev.coins + sum,
        totalCoinsCollected: prev.totalCoinsCollected + sum,
        buildings: prev.buildings.map((b) =>
          b.storedCoins >= 5 ? { ...b, storedCoins: 0, lastUpdatedAt: Date.now() } : b
        ),
      };
    });
    toast(`Collected ${total} coins from town!`, 'success');
    return total;
  }, [commitState, toast]);

  const handleDemolishBuilding = useCallback(
    (instanceId: string) => {
      const target = stateRef.current.buildings.find((b) => b.instanceId === instanceId);
      if (!target) return 0;
      const def = BUILDING_MAP[target.defId];
      const refund = def
        ? Math.round(getTotalInvestedCost(def, target.level) * DEMOLISH_REFUND_RATE)
        : 0;
      commitState((prev) => {
        const cur = prev.buildings.find((b) => b.instanceId === instanceId);
        if (!cur) return prev;
        const curDef = BUILDING_MAP[cur.defId];
        const curRefund = curDef
          ? Math.round(getTotalInvestedCost(curDef, cur.level) * DEMOLISH_REFUND_RATE)
          : 0;
        return {
          ...prev,
          coins: prev.coins + curRefund,
          buildings: prev.buildings.filter((b) => b.instanceId !== instanceId),
        };
      });
      toast(`Removed ${def?.name ?? 'building'} (+${refund}¢ refund).`, 'info');
      return refund;
    },
    [commitState, toast]
  );

  const handleDemolishRoad = useCallback(
    (gx: number, gy: number) => {
      const target = stateRef.current.roads.find((r) => r.gx === gx && r.gy === gy);
      if (!target) return 0;
      const defId =
        target.style === 'garden'
          ? 'road_garden'
          : target.style === 'bridge'
            ? 'road_bridge'
            : 'road_cobble';
      const def = BUILDING_MAP[defId];
      const refund = def ? Math.round(def.cost * DEMOLISH_REFUND_RATE) : 0;
      commitState((prev) => {
        if (!prev.roads.some((r) => r.gx === gx && r.gy === gy)) return prev;
        return {
          ...prev,
          coins: prev.coins + refund,
          roads: prev.roads.filter((r) => !(r.gx === gx && r.gy === gy)),
        };
      });
      toast(`Removed ${def?.name ?? 'road'} (+${refund}¢ refund).`, 'info');
      return refund;
    },
    [commitState, toast]
  );

  const handleUnlockParcel = useCallback(
    (parcelId: string) => {
      const parcel = LAND_PARCELS.find((p) => p.id === parcelId);
      if (!parcel) return false;
      const snap = stateRef.current;
      if (snap.unlockedParcels.includes(parcelId)) return false;
      if (snap.stars < parcel.starCost) {
        toast(`Need ${parcel.starCost} Stars to unlock ${parcel.name}.`, 'warn');
        return false;
      }
      commitState((prev) => {
        if (prev.unlockedParcels.includes(parcelId) || prev.stars < parcel.starCost) return prev;
        return {
          ...prev,
          stars: prev.stars - parcel.starCost,
          unlockedParcels: [...prev.unlockedParcels, parcelId],
        };
      });
      toast(`Expanded into ${parcel.name}!`, 'success');
      return true;
    },
    [commitState, toast]
  );

  const handleUpdateSettings = (next: Partial<GameSettings>) => {
    commitState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...next },
    }));
  };

  const handleToggleMute = () => {
    handleUpdateSettings({ muted: !gameState.settings.muted });
  };

  const handleCycleWeather = () => {
    const order: WeatherType[] = ['blossoms', 'clear', 'rain'];
    const labels: Record<WeatherType, string> = {
      blossoms: 'Floating Blossoms',
      clear: 'Glowing Sunbeams',
      rain: 'Gentle Rain',
    };
    const next = order[(order.indexOf(weather) + 1) % order.length];
    setWeather(next);
    if (!gameState.settings.weatherEnabled) {
      handleUpdateSettings({ weatherEnabled: true });
    }
    toast(`Atmosphere: ${labels[next]}`, 'info');
  };

  const handleClaimMission = useCallback(
    (missionId: string) => {
      const mission = MISSIONS.find((m) => m.id === missionId);
      if (!mission) return;
      const snap = stateRef.current;
      if (snap.claimedMissions.includes(missionId)) return;
      if (getMissionProgressValue(snap, missionId) < mission.target) return;
      commitState((prev) => {
        if (prev.claimedMissions.includes(missionId)) return prev;
        if (getMissionProgressValue(prev, missionId) < mission.target) return prev;
        return {
          ...prev,
          coins: prev.coins + mission.coinReward,
          stars: prev.stars + mission.starReward,
          hints: prev.hints + mission.hintReward,
          claimedMissions: [...prev.claimedMissions, missionId],
        };
      });
      audio.districtUnlock();
      toast(
        `Mission complete! +${mission.coinReward}¢${mission.starReward > 0 ? ` · +${mission.starReward}★` : ''}${mission.hintReward > 0 ? ` · +${mission.hintReward} Hint` : ''}`,
        'success'
      );
    },
    [commitState, toast]
  );

  const handleStartFestival = useCallback(
    (festivalId: FestivalId) => {
      const def = FESTIVAL_MAP[festivalId];
      if (!def) return;
      const now = Date.now();
      const snap = stateRef.current;
      if (snap.activeFestival && now < snap.activeFestival.endsAt) {
        toast('A festival is already lighting up Harborleaf!', 'info');
        return;
      }
      if (snap.coins < def.cost) {
        toast(`Need ${def.cost} coins to host ${def.name}.`, 'warn');
        audio.invalid();
        return;
      }
      commitState((prev) => {
        if (prev.activeFestival && now < prev.activeFestival.endsAt) return prev;
        if (prev.coins < def.cost) return prev;
        return {
          ...prev,
          coins: prev.coins - def.cost,
          festivalsHosted: prev.festivalsHosted + 1,
          activeFestival: {
            id: festivalId,
            startedAt: now,
            endsAt: now + def.durationMs,
          },
        };
      });
      if (festivalId === 'sakura_lantern') setWeather('blossoms');
      audio.districtUnlock();
      toast(`${def.name} started! Enjoy +${Math.round((def.coinMultiplier - 1) * 100)}% coin income.`, 'success');
    },
    [commitState, toast]
  );

  const handleClaimEventGift = useCallback(() => {
    const { event, windowKey } = getActiveTownEvent(Date.now());
    if (stateRef.current.claimedEventWindow === windowKey) return;
    commitState((prev) => {
      if (prev.claimedEventWindow === windowKey) return prev;
      return {
        ...prev,
        coins: prev.coins + event.coinGift,
        hints: prev.hints + event.hintGift,
        claimedEventWindow: windowKey,
      };
    });
    setWeather(event.weatherHint);
    audio.coinCollect();
    toast(`Event gift claimed: ${event.bonusLabel}!`, 'success');
  }, [commitState, toast]);

  const handleClaimDailyReward = useCallback(() => {
    const now = Date.now();
    const snapStatus = getDailyRewardStatus(stateRef.current.dailyRewards, now);
    if (!snapStatus.canClaim) return;
    const reward = DAILY_REWARDS[snapStatus.targetDay - 1] ?? DAILY_REWARDS[0];
    commitState((prev) => {
      const curStatus = getDailyRewardStatus(prev.dailyRewards, now);
      if (!curStatus.canClaim) return prev;
      const curReward = DAILY_REWARDS[curStatus.targetDay - 1] ?? DAILY_REWARDS[0];
      return {
        ...prev,
        coins: prev.coins + curReward.coins,
        stars: prev.stars + curReward.stars,
        hints: prev.hints + curReward.hints,
        dailyRewards: {
          lastClaimDay: curStatus.todayKey,
          streak: curStatus.targetDay,
          totalClaims: prev.dailyRewards.totalClaims + 1,
        },
      };
    });
    audio.districtUnlock();
    const parts = [`+${reward.coins}¢`];
    if (reward.stars > 0) parts.push(`+${reward.stars}★`);
    if (reward.hints > 0) parts.push(`+${reward.hints} Hint${reward.hints === 1 ? '' : 's'}`);
    toast(`Day ${reward.day} reward claimed: ${parts.join(' · ')}!`, 'success');
  }, [commitState, toast]);

  const handleSolveTownProblem = useCallback(
    (problemId: string, optionId: string): boolean => {
      const now = Date.now();
      const snap = stateRef.current.townProblems;
      if (now < snap.nextProblemAt) return false;
      const safeIdx =
        ((snap.currentIndex % TOWN_PROBLEMS.length) + TOWN_PROBLEMS.length) % TOWN_PROBLEMS.length;
      const problem = TOWN_PROBLEMS[safeIdx];
      if (!problem || problem.id !== problemId) return false;
      const option = problem.options.find((o) => o.id === optionId);
      if (!option || !option.isCorrect) return false;

      // Immediately advance ref to guard against rapid double-clicks before React flushes
      stateRef.current = {
        ...stateRef.current,
        townProblems: {
          currentIndex: (safeIdx + 1) % TOWN_PROBLEMS.length,
          solvedCount: snap.solvedCount + 1,
          nextProblemAt: now + TOWN_PROBLEM_COOLDOWN_MS,
        },
      };

      commitState((prev) => {
        const cur = prev.townProblems;
        if (now < cur.nextProblemAt) return prev;
        const curIdx =
          ((cur.currentIndex % TOWN_PROBLEMS.length) + TOWN_PROBLEMS.length) % TOWN_PROBLEMS.length;
        const curProblem = TOWN_PROBLEMS[curIdx];
        if (!curProblem || curProblem.id !== problemId) return prev;
        const curOpt = curProblem.options.find((o) => o.id === optionId);
        if (!curOpt || !curOpt.isCorrect) return prev;
        return {
          ...prev,
          coins: prev.coins + curProblem.coinReward,
          stars: prev.stars + curProblem.starReward,
          hints: prev.hints + curProblem.hintReward,
          townProblems: {
            currentIndex: (curIdx + 1) % TOWN_PROBLEMS.length,
            solvedCount: cur.solvedCount + 1,
            nextProblemAt: now + TOWN_PROBLEM_COOLDOWN_MS,
          },
        };
      });

      audio.districtUnlock();
      const parts = [`+${problem.coinReward}¢`];
      if (problem.starReward > 0) parts.push(`+${problem.starReward}★`);
      if (problem.hintReward > 0) {
        parts.push(`+${problem.hintReward} Hint${problem.hintReward === 1 ? '' : 's'}`);
      }
      toast(`Solved "${problem.title}"! ${parts.join(' · ')}`, 'success');
      return true;
    },
    [commitState, toast]
  );

  const handleAdvanceCityTutorial = useCallback(() => {
    commitState((prev) => {
      const nextStep = prev.tutorial.cityStep + 1;
      if (nextStep >= 4) {
        return {
          ...prev,
          tutorial: { ...prev.tutorial, cityStep: 3, cityDone: true },
        };
      }
      return {
        ...prev,
        tutorial: { ...prev.tutorial, cityStep: nextStep },
      };
    });
  }, [commitState]);

  const handleSkipCityTutorial = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      tutorial: { ...prev.tutorial, cityDone: true, skipped: true },
    }));
  }, [commitState]);

  const handleDismissPuzzleTutorial = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      tutorial: { ...prev.tutorial, puzzleDone: true },
    }));
  }, [commitState]);

  const handleReplayTutorial = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      tutorial: { cityStep: 0, cityDone: false, puzzleDone: false, skipped: false },
    }));
    setScreen('CITY');
    toast('Town & Puzzle Tour restarted!', 'info');
  }, [commitState, toast]);

  const handleResetSave = () => {
    clearGameSave();
    const fresh = createNewGameState();
    saveGameState(fresh);
    setGameState(fresh);
    setHasExistingSave(false);
    setActiveLevelId(1);
    setSettingsOpen(false);
    setDailyModalOpen(false);
    setProblemModalOpen(false);
    autoShownDailyRef.current = false;
    setScreen('TITLE');
    toast('Town progress reset.', 'info');
  };

  const enterCityFromPuzzle = () => {
    setScreen('CITY');
    if (
      Object.values(gameState.levelProgress).some((p) => p.completed) &&
      !gameState.seenStoryBeats.includes('intro_city')
    ) {
      queueStoryBeat('intro_city');
    }
  };

  const activeLevel =
    PUZZLE_LEVELS.find((l) => l.id === activeLevelId) ?? PUZZLE_LEVELS[0];
  const hasNextLevel = activeLevel.id < PUZZLE_LEVELS.length;

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${
        gameState.settings.reducedMotion ? 'reduced-motion' : ''
      }`}
    >
      <div key={screen} className="animate-screen-in h-full w-full">
        {screen === 'TITLE' && (
          <TitleScreen
            state={gameState}
            hasExistingSave={hasExistingSave}
            weather={weather}
            onStartCity={handleStartCity}
            onOpenPuzzleMap={handleOpenPuzzleMap}
            onOpenSettings={() => setSettingsOpen(true)}
            onToggleMute={handleToggleMute}
          />
        )}

        {screen === 'CITY' && (
          <CityView
            state={gameState}
            nowMs={nowMs}
            weather={weather}
            onPlaceBuilding={handlePlaceBuilding}
            onMoveBuilding={handleMoveBuilding}
            onRotateBuilding={handleRotateBuilding}
            onUpgradeBuilding={handleUpgradeBuilding}
            onCollectBuilding={handleCollectBuilding}
            onCollectAll={handleCollectAll}
            onDemolishBuilding={handleDemolishBuilding}
            onDemolishRoad={handleDemolishRoad}
            onUnlockParcel={handleUnlockParcel}
            onClaimMission={handleClaimMission}
            onStartFestival={handleStartFestival}
            onClaimEventGift={handleClaimEventGift}
            onAdvanceCityTutorial={handleAdvanceCityTutorial}
            onSkipCityTutorial={handleSkipCityTutorial}
            onReplayTutorial={handleReplayTutorial}
            onOpenPuzzleMap={handleOpenPuzzleMap}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenDailyRewards={() => setDailyModalOpen(true)}
            hasDailyReward={getDailyRewardStatus(gameState.dailyRewards, nowMs).canClaim}
            onOpenTownProblems={() => setProblemModalOpen(true)}
            hasTownProblem={nowMs >= gameState.townProblems.nextProblemAt}
            onToggleMute={handleToggleMute}
            onCycleWeather={handleCycleWeather}
            onReturnTitle={() => setScreen('TITLE')}
            onToast={toast}
          />
        )}

        {screen === 'PUZZLE_MAP' && (
          <PuzzleMap
            state={gameState}
            nowMs={nowMs}
            onSelectLevel={handleSelectLevel}
            onBackToCity={enterCityFromPuzzle}
            onClaimChapterBonus={handleClaimChapterBonus}
          />
        )}

        {screen === 'PUZZLE' && (
          <PuzzleBoard
            level={activeLevel}
            state={gameState}
            nowMs={nowMs}
            hasNextLevel={hasNextLevel}
            onComplete={handlePuzzleComplete}
            onConsumeHint={handleConsumeHint}
            onConsumeLife={handleConsumeLife}
            onDismissPuzzleTutorial={handleDismissPuzzleTutorial}
            onExitToMap={() => setScreen('PUZZLE_MAP')}
            onExitToCity={enterCityFromPuzzle}
            onNextLevel={() => {
              if (hasNextLevel) {
                setActiveLevelId(activeLevel.id + 1);
              }
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={toast}
          />
        )}
      </div>

      {/* Contextual Story Guide Overlay (Mayor Rowan, Pip, Mira) */}
      {activeStoryBeat && (
        <StoryBeatModal beat={activeStoryBeat} onFinish={handleFinishStoryBeat} />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={gameState.settings}
          lastSavedAt={gameState.lastSavedAt}
          onUpdate={handleUpdateSettings}
          onResetSave={handleResetSave}
          onReplayTutorial={handleReplayTutorial}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Daily Reward Calendar Modal */}
      {dailyModalOpen && (
        <DailyRewardModal
          dailyRewards={gameState.dailyRewards}
          nowMs={nowMs}
          onClaim={handleClaimDailyReward}
          onClose={() => setDailyModalOpen(false)}
        />
      )}

      {/* Everyday Town Problem Modal */}
      {problemModalOpen && (
        <TownProblemModal
          townProblems={gameState.townProblems}
          nowMs={nowMs}
          onSolve={handleSolveTownProblem}
          onClose={() => setProblemModalOpen(false)}
        />
      )}

      {/* Corrupted Save Recovery Prompt */}
      {showRecovery && <RecoveryModal onDismiss={() => setShowRecovery(false)} />}

      {/* Restrained Toast Stack */}
      <div className="pointer-events-none fixed left-1/2 top-16 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 px-4 sm:top-20">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-pop-in whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-bold shadow-lg sm:text-sm ${
              t.tone === 'success'
                ? 'border-[#10b981] bg-[#e9fbf3] text-[#0c5d42]'
                : t.tone === 'warn'
                  ? 'border-[#e85d4a] bg-[#fff2ef] text-[#9e3122]'
                  : 'border-[#d6cbb7] bg-[#fbf7ee] text-[#1f2a36]'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
