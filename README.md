# CityCraft Puzzle - first playable (Godot 4.8)

## Run
Unzip, open Godot 4.8 > Import > project.godot, then press F5.
No Inspector setup or assets needed; UI and graphics are created in code.

## Structure
- scenes/main/main.tscn (Node, main.gd): switches screens via the `navigate` signal
- scenes/city/city_view.tscn (Node2D, city_view.gd): grid, placement, HUD
- scenes/puzzle/puzzle_game.tscn (Node2D, puzzle_game.gd): board, rules, results
- Autoload GameState (game_state.gd): currencies, rewards, save

## Test (expected result)
1. Press B, hover: green preview on free land, red off-grid or overlapping.
2. Click to place: 50 coins deducted.
3. Select it; M moves, R rotates.
4. P opens puzzles; solving one adds stars and coins (20 per new star).
5. Press C, select the building, U upgrades it: it grows taller.
6. Close and reopen: city and currencies are restored.

## Proposed rules (change if you disagree)
4-direction paths, no crossing, level 1 allows empty cells, levels 2-3 require a full board.
Stars: completion, full board, no redraws. No lives yet.

## Not built yet
Camera pan/zoom, demolish, production, land expansion, districts, story, audio, menu, pause/settings.
