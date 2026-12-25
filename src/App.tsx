import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TitleScreen } from './components/TitleScreen';
import { CityView } from './components/CityView';
import { PuzzleMap } from './components/PuzzleMap';
import { PuzzleBoard } from './components/PuzzleBoard';
import { RecoveryModal, SettingsModal, StoryBeatModal } from './components/Modals';
import {
  BUILDING_MAP,
  DEMOLISH_REFUND_RATE,
  FESTIVAL_MAP,
  LAND_PARCELS,
  MISSIONS,
  STORY_BEATS,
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
  const [activeStoryBeat, setActiveStoryBeat] = useState<StoryBeat | null>(null);
  const [storyCtaRoute, setStoryCtaRoute] = useState<ScreenType | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [weather, setWeather] = useState<WeatherType>('blossoms');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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
        const stamped = { ...nextRaw, lastSavedAt: Date.now() };
        saveGameState(stamped);
        return stamped;
      });
    },
    []
  );

  // Periodic 1s tick for passive coin accrual & 15-minute lives regeneration
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setGameState((prev) => {
        const ticked = tickTimeSystems(prev, now);
        return ticked.changed ? ticked.state : prev;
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
      const prevProg = gameState.levelProgress[levelId];
      const isFirstTime = !prevProg?.firstClaimed;
      const prevBest = prevProg?.bestStars ?? 0;
      const gainedStars = Math.max(0, stars - prevBest);
      const earnedCoins = isFirstTime ? level.firstTimeCoins : level.replayBonusCoins;

      commitState((prev) => {
        const curProg = prev.levelProgress[levelId];
        const nextBestStars = Math.max(curProg?.bestStars ?? 0, stars);
        const nextBestMoves =
          curProg?.bestMoves !== undefined ? Math.min(curProg.bestMoves, moves) : moves;
        return {
          ...prev,
          coins: prev.coins + earnedCoins + bonusCoins,
          stars: prev.stars + gainedStars,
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
    [commitState, gameState.levelProgress]
  );

  const handleConsumeHint = useCallback(() => {
    if (gameState.hints <= 0) return false;
    commitState((prev) => ({ ...prev, hints: Math.max(0, prev.hints - 1) }));
    return true;
  }, [commitState, gameState.hints]);

  const handleConsumeLife = useCallback(() => {
    if (gameState.lives.current <= 0) return false;
    commitState((prev) => consumeOneLife(prev, Date.now()));
    return true;
  }, [commitState, gameState.lives.current]);

  const handleClaimChapterBonus = (chapterId: number) => {
    if (gameState.claimedChapterHints.includes(chapterId)) return;
    commitState((prev) => ({
      ...prev,
      hints: prev.hints + 2,
      claimedChapterHints: [...prev.claimedChapterHints, chapterId],
    }));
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
      if (!def || gameState.coins < def.cost) return false;
      const now = Date.now();
      commitState((prev) => {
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
    [applyDistrictCheck, commitState, gameState.coins]
  );

  const handleMoveBuilding = useCallback(
    (instanceId: string, gx: number, gy: number, rotation: Rotation) => {
      commitState((prev) => ({
        ...prev,
        buildings: prev.buildings.map((b) =>
          b.instanceId === instanceId
            ? { ...b, gx, gy, rotation, placedAt: Date.now() }
            : b
        ),
      }));
      return true;
    },
    [commitState]
  );

  const handleRotateBuilding = useCallback(
    (instanceId: string) => {
      const target = gameState.buildings.find((b) => b.instanceId === instanceId);
      if (!target) return false;
      const def = BUILDING_MAP[target.defId];
      if (!def || !def.canRotate) return false;

      const nextRot = ((target.rotation + 90) % 360) as Rotation;
      const check = validatePlacement(
        gameState,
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

      commitState((prev) => ({
        ...prev,
        buildings: prev.buildings.map((b) =>
          b.instanceId === instanceId
            ? { ...b, rotation: nextRot, placedAt: Date.now() }
            : b
        ),
      }));
      return true;
    },
    [commitState, gameState, toast]
  );

  const handleUpgradeBuilding = useCallback(
    (instanceId: string) => {
      const target = gameState.buildings.find((b) => b.instanceId === instanceId);
      if (!target) return false;
      const def = BUILDING_MAP[target.defId];
      if (!def) return false;
      const cost = getNextUpgradeCost(def, target.level);
      if (cost === null || gameState.coins < cost) return false;
      commitState((prev) => {
        const updated: GameState = {
          ...prev,
          coins: prev.coins - cost,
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
    [applyDistrictCheck, commitState, gameState.buildings, gameState.coins, toast]
  );

  const handleCollectBuilding = useCallback(
    (instanceId: string) => {
      const target = gameState.buildings.find((b) => b.instanceId === instanceId);
      if (!target || target.storedCoins <= 0) return 0;
      const amount = target.storedCoins;
      commitState((prev) => ({
        ...prev,
        coins: prev.coins + amount,
        totalCoinsCollected: prev.totalCoinsCollected + amount,
        buildings: prev.buildings.map((b) =>
          b.instanceId === instanceId
            ? { ...b, storedCoins: 0, lastUpdatedAt: Date.now() }
            : b
        ),
      }));
      return amount;
    },
    [commitState, gameState.buildings]
  );

  const handleCollectAll = useCallback(() => {
    let total = 0;
    for (const b of gameState.buildings) {
      if (b.storedCoins >= 5) total += b.storedCoins;
    }
    if (total <= 0) return 0;
    commitState((prev) => ({
      ...prev,
      coins: prev.coins + total,
      totalCoinsCollected: prev.totalCoinsCollected + total,
      buildings: prev.buildings.map((b) =>
        b.storedCoins >= 5 ? { ...b, storedCoins: 0, lastUpdatedAt: Date.now() } : b
      ),
    }));
    toast(`Collected ${total} coins from town!`, 'success');
    return total;
  }, [commitState, gameState.buildings, toast]);

  const handleDemolishBuilding = useCallback(
    (instanceId: string) => {
      const target = gameState.buildings.find((b) => b.instanceId === instanceId);
      if (!target) return 0;
      const def = BUILDING_MAP[target.defId];
      const refund = def
        ? Math.round(getTotalInvestedCost(def, target.level) * DEMOLISH_REFUND_RATE)
        : 0;
      commitState((prev) => ({
        ...prev,
        coins: prev.coins + refund,
        buildings: prev.buildings.filter((b) => b.instanceId !== instanceId),
      }));
      toast(`Removed ${def?.name ?? 'building'} (+${refund}¢ refund).`, 'info');
      return refund;
    },
    [commitState, gameState.buildings, toast]
  );

  const handleUnlockParcel = useCallback(
    (parcelId: string) => {
      const parcel = LAND_PARCELS.find((p) => p.id === parcelId);
      if (!parcel) return false;
      if (gameState.unlockedParcels.includes(parcelId)) return false;
      if (gameState.stars < parcel.starCost) {
        toast(`Need ${parcel.starCost} Stars to unlock ${parcel.name}.`, 'warn');
        return false;
      }
      commitState((prev) => ({
        ...prev,
        stars: prev.stars - parcel.starCost,
        unlockedParcels: [...prev.unlockedParcels, parcelId],
      }));
      toast(`Expanded into ${parcel.name}!`, 'success');
      return true;
    },
    [commitState, gameState.stars, gameState.unlockedParcels, toast]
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
      if (gameState.claimedMissions.includes(missionId)) return;
      if (getMissionProgressValue(gameState, missionId) < mission.target) return;
      commitState((prev) => ({
        ...prev,
        coins: prev.coins + mission.coinReward,
        stars: prev.stars + mission.starReward,
        hints: prev.hints + mission.hintReward,
        claimedMissions: [...prev.claimedMissions, missionId],
      }));
      audio.districtUnlock();
      toast(
        `Mission complete! +${mission.coinReward}¢${mission.starReward > 0 ? ` · +${mission.starReward}★` : ''}${mission.hintReward > 0 ? ` · +${mission.hintReward} Hint` : ''}`,
        'success'
      );
    },
    [commitState, gameState, toast]
  );

  const handleStartFestival = useCallback(
    (festivalId: FestivalId) => {
      const def = FESTIVAL_MAP[festivalId];
      if (!def) return;
      const now = Date.now();
      if (gameState.activeFestival && now < gameState.activeFestival.endsAt) {
        toast('A festival is already lighting up Harborleaf!', 'info');
        return;
      }
      if (gameState.coins < def.cost) {
        toast(`Need ${def.cost} coins to host ${def.name}.`, 'warn');
        audio.invalid();
        return;
      }
      commitState((prev) => ({
        ...prev,
        coins: prev.coins - def.cost,
        festivalsHosted: prev.festivalsHosted + 1,
        activeFestival: {
          id: festivalId,
          startedAt: now,
          endsAt: now + def.durationMs,
        },
      }));
      if (festivalId === 'sakura_lantern') setWeather('blossoms');
      audio.districtUnlock();
      toast(`${def.name} started! Enjoy +${Math.round((def.coinMultiplier - 1) * 100)}% coin income.`, 'success');
    },
    [commitState, gameState.activeFestival, gameState.coins, toast]
  );

  const handleClaimEventGift = useCallback(() => {
    const { event, windowKey } = getActiveTownEvent(Date.now());
    if (gameState.claimedEventWindow === windowKey) return;
    commitState((prev) => ({
      ...prev,
      coins: prev.coins + event.coinGift,
      hints: prev.hints + event.hintGift,
      claimedEventWindow: windowKey,
    }));
    setWeather(event.weatherHint);
    audio.coinCollect();
    toast(`Event gift claimed: ${event.bonusLabel}!`, 'success');
  }, [commitState, gameState.claimedEventWindow, toast]);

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
          onUnlockParcel={handleUnlockParcel}
          onClaimMission={handleClaimMission}
          onStartFestival={handleStartFestival}
          onClaimEventGift={handleClaimEventGift}
          onAdvanceCityTutorial={handleAdvanceCityTutorial}
          onSkipCityTutorial={handleSkipCityTutorial}
          onReplayTutorial={handleReplayTutorial}
          onOpenPuzzleMap={handleOpenPuzzleMap}
          onOpenSettings={() => setSettingsOpen(true)}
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
