# Skybound handoff

Work in /workspace/Skybound-local/draft. Mirror the project to /workspace/parkour. The single-file game is dist/index.html copied to /workspace/Skybound.html. Latest source archive is /workspace/Skybound-Rewards-source.zip.

This update adds the collectible counter rewards dialog (rewards.js and rewards.css), hidden wardrobe silhouettes, cleaner power picker, solid coloured citrus wedges and matching slice.svg HUD art. Open world storage is cumulative. The first and third completed puzzles each grant one slot in any order. The second grants its power only. Solara’s 450 slices independently add one. The saved slice count and puzzle bits drive the total. Levels retain separate limits.

Passed discovery.mjs, progression.mjs, supers.mjs, mobile-hud.mjs, milestones-test.mjs, first-run-bundle.mjs and refinements.mjs. Latest follow-up adds an exact mint count pointer on the filled reward line, with positioning tests in milestones-test.mjs. Build passed. Check /workspace/scratch/track-marker.log for that final rerun and inspect /tmp/milestone-portal1200.jpg, /tmp/milestone-slot390.jpg and /tmp/milestone-last568.jpg. If needed run SHOTS=1 node milestones-test.mjs against Vite on localhost port 3000. Check pointer alignment at the start, between rewards and at the end in both orientations.

Build with npm run build. Keep the latest HTML and source ZIP in sync after edits. Older downloads are archived in /workspace.
