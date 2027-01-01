import React from 'react';
import { History, Check, Calendar } from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';

interface VersionLogModalProps {
  onClose: () => void;
}

export interface VersionEntry {
  version: string;
  date: string;
  title: string;
  current?: boolean;
  items: string[];
}

export const VERSION_HISTORY: VersionEntry[] = [
  {
    version: 'Version 8.2',
    date: 'January 1, 2027',
    title: 'Unified Frosted Glass Button Styling',
    current: true,
    items: [
      'Updated buttons across the app to match the translucent frosted glass look, crisp single borders, and orange light/dark styling of the home screen action buttons while preserving every button size',
      'Refreshed Achievements, Tutorial, Editor Guided Tour, Cubio Mini Games, Cubio Announcements, Explore Daily Map actions, Forums, Profile badges, and the Monitor Console tab with matching glass buttons and surfaces',
    ],
  },
  {
    version: 'Version 8.1',
    date: 'January 1, 2027',
    title: 'Linux Terminal Console & Live Stats Improvements',
    items: [
      'Added a downloadable Linux command-line console tool with live auto-refreshing server stats, collection breakdowns, and Daily Cloud Map AI status',
      'Added a terminal Announcement Studio for sending official Cubio Announcements directly to all players with optional map attachments',
      'Added support for managing accounts, maps, world records, warnings, feedback, and ownership transfers straight from the command line',
    ],
  },
  {
    version: 'Version 8.0',
    date: 'January 1, 2027',
    title: '40 Total Achievements & Official Cubio Announcements Broadcast',
    items: [
      'Added 20 new collectible SVG badges to Achievements (/achievements), bringing the total to 40 badges covering creators, map clears, world records, Cubio Soccer matches and scores, multiplayer parties, Coins, add-ons, and playing a Daily Cloud Map',
      'Added the pinned Cubio Announcements broadcast channel to Cubio Chat (/chat) and the Pause Menu chat panel so the official Cubio account can post one-way updates to every user',
      'Other players can read every Cubio announcement in real time with replies and reactions turned off, and announcements stay permanently visible instead of clearing at midnight',
    ],
  },
  {
    version: 'Version 7.9',
    date: 'January 1, 2027',
    title: 'Achievements System & Interactive Guided Editor Tour',
    items: [
      'Added the Achievements system (/achievements) with 20 SVG badges including First Map, World Record!, Soccer Legend (over 5,000 in Cubio Soccer), Played Mini Mashups!, Completed the Tutorial!, Got 100 Likes!, Played Cubiofest!, and more',
      'Added a full-screen blurred badge unlock celebration that automatically scans your stats and displays each newly earned badge for 3 seconds (click anywhere to advance)',
      'Achievement badges now appear right below player avatars on /user/<username> profile pages with a link to view all badges',
      'Upgraded the Tutorial with visual guides for controls, keyboard shortcuts, parental controls, creating maps, and Cubio Chat, plus a live interactive spotlight tour around the real Level Editor',
    ],
  },
  {
    version: 'Version 7.8',
    date: 'January 1, 2027',
    title: 'Daily Maps Tested by 20 Cubio.AI Bots',
    items: [
      'Every Daily Cloud Map is now automatically playtested by a swarm of 20 Cubio.AI bots running the real Cubio physics engine before publishing to verify beatability',
      'If a newly generated daily map cannot be beaten by any of the 20 Cubio.AI bots, the generator automatically retries with reachability feedback and verifies the best layout',
      'Added live Cubio.AI verification stats (beatable status, clear count out of 20, generation reached, and clear time) plus a Re-test (20 Cubios) button on the Daily Cloud Map card in Explore',
    ],
  },
  {
    version: 'Version 7.7',
    date: 'January 1, 2027',
    title: 'Global Soccer Leaderboard, Infinite Lives & Slower Jump',
    items: [
      'Added a live Firestore-backed Global Leaderboard to Cubio Mini Games (/minigames) displaying top Square Soccer Keeper scores, saves, streaks, and player avatars from around the world',
      'Enabled Infinite Lives so every Square Soccer Keeper match runs the full 2:00 timer while tracking both Saves and Goals',
      'Tuned goalie jump physics for a slower, floatier, easier-to-control leap that still reaches the full top crossbar',
    ],
  },
  {
    version: 'Version 7.6',
    date: 'January 1, 2027',
    title: 'Full-Goal Jump Height in Square Soccer Keeper',
    items: [
      'Boosted goalie jump height and tuned gravity in Square Soccer Keeper (/minigames) so you can cleanly jump all the way up to the crossbar and save high corner shots',
    ],
  },
  {
    version: 'Version 7.5',
    date: 'January 1, 2027',
    title: 'Clean Outline-Free Cubio Avatars in Mini Games',
    items: [
      'Removed the heavy black outline from the goalie and kicker Cubio avatars in Square Soccer Keeper (/minigames) and its hub preview so they match the clean Cubio style',
    ],
  },
  {
    version: 'Version 7.4',
    date: 'January 1, 2027',
    title: 'Front-View Square Soccer Keeper & 2-Minute Match Timer',
    items: [
      'Switched Square Soccer Keeper in Cubio Mini Games (/minigames) from a side view to a full front-facing goal view where random Cubios kick the square soccer ball straight toward you across the entire goal frame',
      'Added a live 2:00 match countdown timer next to the score with urgent red warning in the final 15 seconds and a Time\'s Up! summary when the clock hits 0:00',
      'Added depth scaling, curved shots, ground shadows, incoming target rings, and outward save rebounds across the full goal width',
    ],
  },
  {
    version: 'Version 7.3',
    date: 'January 1, 2027',
    title: 'Cubio Mini Games, Square Soccer Keeper & Multi-Addon Auto-Enable',
    items: [
      'Added Cubio Mini Games (/minigames) featuring the new Square Soccer Keeper arcade game with a crisp rounded-square soccer ball SVG icon',
      'Square Soccer Keeper runs on the Cubio avatar renderer with a 3-2-1-GO countdown, flat grass pitch and goal post, random Cubio kickers (including Batman) with kicking animations, W/Up/Space jump and A/D/Arrow movement, quality-based save scoring, streak bonuses, 3 lives, and locally saved best stats',
      'Replaced the Passport Home button and app grid tile with Cubio Mini Games and removed Passport from the app',
      'Fixed the multi-addon map bug where maps using multiple add-ons or theme zones asked to enable them without showing a working button — built-in Halloween, Christmas, and Thanksgiving add-ons now unlock and auto-enable automatically',
    ],
  },
  {
    version: 'Version 7.2',
    date: 'December 31, 2026',
    title: 'Fresh Android APK Build (v7.2.0) & Enemy Fixes',
    items: [
      'Compiled and published a fresh Android APK build (Cubio-debug.apk, v7.2.0, versionCode 72) in the Android section of Downloads (/download) and Cubio Wikipedia',
      'Fixed enemy collisions outside the AI Lab so Chasers, Shield Guards, Hoppers, Spikeballs, Bosses, and Dragon Eggs stand on one-way, moving, falling, scaffold, conveyor, and glass platforms without getting stuck on floor seams',
      'Fixed Ceiling Spider anchoring, one-way platform checks, latched velocity cleanup, and enemy-disguise immunity, plus slow-motion scaling and multiplayer/reset state cleanup across all enemies',
    ],
  },
  {
    version: 'Version 7.1',
    date: 'December 30, 2026',
    title: 'Cubio AI Lab, Full Engine AI Mechanics, AR Controls & Orange UI Theme',
    items: [
      'Added experimental Cubio AI Lab at /ai/lab (available in the app drawer; classic AI moved to /ai) running directly on the live Cubio engine with no normal player',
      'Added multi-agent training groups across 100 normal-block learning levels, prebuilt maps, and community maps, with device-saved progress that also feeds Cubio.ai map building',
      'Added the 3-panel AI Lab workspace featuring the live game viewport in the middle, real-time AI Thoughts along the bottom, a Shared by AI feed on the right, and 1v1 racing against your trained AI',
      'Upgraded AI Cubios to follow full game mechanics: bounce walls, ice, turbo ice, slime slowdowns, moving and attacking enemies, dropping and latching ceiling spiders (jump 5 times to escape), pass-through wood, portals without premature goal exits when a flag exists, dynamic scaling hitboxes, and disabled bottom death lines',
      'Added AI Cubio support for expansion blocks (3x Giant, Phase Ghost, Coin Magnet, Time Slowmo, Enemy Morph, Rainbow Bounce, Mystery Surprise Box, Turbo Slide, and Moon Bubble Zone)',
      'Fixed wired moving platforms so they stay inactive until their lever or pressure plate is activated, and taught AI Cubios to stand on and ride moving platforms, seek linked levers, pressure plates, and keys, and adapt exploration when stuck',
      'Updated AR hand-tracking controls so lowering your hand into a fist stops movement cleanly',
      'Updated Halloween and Christmas add-ons to remain installed as retired seasonal packs that can no longer be used, and updated Project Stitch to run the Cubio engine with Cubio characters',
      'Updated dark and black buttons across the app and Cubio AI Lab to warm orange to match the app background theme',
    ],
  },
  {
    version: 'Version 7.0',
    date: 'December 24, 2026',
    title: 'Moon Light Hills Developer Theme, Cubio Wikipedia, Physics Timing & Missing Features',
    items: [
      'Added Moon Light Hills as an exclusive Developer Theme for the devs of the game (Adrian_ and Cubio) featuring a continuous moving parallax starry sky, crescent moon, snow mountains, flower hills, wavy earth strata, riveted steel platforms, bold black outlines, and physics grass reacting to wind and footsteps',
      'Added two new enemies—Shield Guard (front shield blocks head-on hits; defeat from behind or with a crate) and Ceiling Spider (hides on the ceiling until you walk underneath, drops onto your head, and must be shaken off by spamming E 5 times in 2 seconds)—plus a new Mario-style Death Animation with spinning fall off the edge and closing black borders',
      'Added Cubio Wikipedia (/wiki & /wiki/<item>) with categorized sidebar navigation, visual item grid, live block, theme, egg, and World Record previews, automatic bright-orange cross-links, and downloadable release versions',
      'Added the official Cubio Trailer on the /trailer screen and inside Settings',
      'Overhauled the Underground theme with sparse random-colored glowing crystals in grass and dirt, crystal spike trees, and crumble tiles shattering into crystal shards on fall',
      'Fixed game speed scaling with normalized delta-time physics so movement and timer seconds stay fair across both fast and slow computers',
      'Added Account Deletion in Settings (renaming profiles to {Deleted Account} and clearing personal records, pets, coins, cosmetics, and Market listings while keeping published creations) plus chat rename notices',
      'Documented Cubio Beta (https://git123hub496.github.io/CubioBeta/) accurately as the archived original beta builds from when Cubio was first made—old code hosted on GitHub rather than a beta of the new game',
      'Recorded previously unlisted platform features including Cubiomas 2026 (/cubiomas), 12 Days of Cubiofest, Daily Maps & Daily Map History, Cubio Parental Service (PIN lock, daily limits, bedtime curfew, and kid-safe filters), Cubio Servers (/servers), Shacks (/shacks), Phone Remote Room Controller (/room/controller), Desktop Installers (/downloads for Windows, macOS, and Linux), Customizable Home Shortcuts, Cubio Search, Merge Accounts, Transfer Maps, Remix Trees, Controls Remapper, SVG Maker, Custom Theme Editor, Since You Were Gone update catalog, BT & Official badges, and Campaign Cutscenes',
    ],
  },
  {
    version: 'Version 6.0',
    date: 'December 16, 2026',
    title: 'Cubio AI v3, Expansion Pack, Train Tracks & Project Stitch Overhaul',
    items: [
      'Upgraded Cubio AI across level generation, NPC chat, and Project Stitch to cubio-v3',
      'Added the Cubio Expansion Pack (/extensions) featuring 3x Giant Elixir, Enemy Morph, Coin Magnet, Time Slowmo, Phase Ghost, Rainbow Bounce Block, Mystery Surprise Box, Turbo Slide Block, and Moon Bubble Zone',
      'Updated Extensions (/extensions) to work cleanly like Official Add-ons inside the app with instant Enable / Disable / Remove toggles and no computer file downloads',
      'Added Train Tracks to the Car Extension so builders can route trains along custom track paths and elevations',
      'Added realistic gravity, solid floor landing, and wall collision for Cubio NPCs',
      'Overhauled Project Stitch to merge courses directly flush without wood bridge blocks between parts and filter out disconnected or nonsensical vertical/underground maps',
      'Trained Cubio AI v3 layout synthesis on Cubio PaperWhite and Retro level grammar for varied multi-path courses and made NPCs answer questions directly without repeating user messages',
      'Added R keyboard shortcut to replay from the Victory screen and Esc to go back in menus and modals',
    ],
  },
  {
    version: 'Version 5.0',
    date: 'December 15, 2026',
    title: 'The Extensions, Vehicles, NPC AI & Motion 5.0 Update',
    items: [
      'Launched Official Extensions (/extensions) as in-app official add-on packs with map compatibility checks before playing',
      'Added the NPC Extension with Cubio NPC powered by cubio-v2 autonomous text chat and voice input/output via E',
      'Added the Car Extension powered by cubio-v2 with NPC Cars, Trucks, Sports Cars, Buses, and Train crossing obstacles',
      'Added interactive Doors directly into the base game with toggle open/close and paired warp modes',
      'Upgraded CubioAI across the entire app to model cubio-v2',
      'Added 15 Scratch-style motion code blocks to Plugins including move steps, turn clockwise/counter-clockwise, go to, glide, point in direction, point towards, X/Y position controls, edge bounce, and rotation styles',
    ],
  },
  {
    version: 'Version 4.0',
    date: 'December 15, 2026',
    title: 'The Cubio.AI Update',
    items: [
      'Upgraded Cubio.AI into a smart, in-house reasoning engine trained strictly on Maps, Users, and Storage with zero Gemini or external API keys required',
      'Added full instruction and negative-constraint adherence so Cubio.AI honors every requested mechanic, count, custom object, theme, plugin, and all-elements showcase',
      'Upgraded targeted existing-map editing to apply requested changes while preserving element IDs, custom sprites, and logic scripts',
      'Connected Cubio.AI as the Project Stitch backend for cohesive endless course sequencing and seam transitions',
      'Added seamless static-host and GitHub Pages support so Cubio.AI works natively on cubioplay.com and GitHub Pages alongside Express deployments',
    ],
  },
  {
    version: 'Version 3.6',
    date: 'December 14, 2026',
    title: 'Logic Plugins, Controller Keyboard, Name Sync & Navigation Updates',
    items: [
      'Added If / Then, If / Then / Else, and If Key Pressed conditional logic blocks to Plugins Studio and runtime execution',
      'Username changes now propagate across maps, world records, pet world records, collaborations, chat messages, rooms, forums, worlds, addons, plugins, and sound tracks',
      'Added Controller Mode on-screen keyboard navigable with D-Pad and A when focusing text inputs',
      'Added Adrian_ admin access to Monitor and added a 404 Page Not Found screen for unrecognized routes',
      'Added cubioplay.vercel.app and levelcraft.ai.studio to Other Links and minimized the Home Screen App Grid',
      'Added chronological Version History log and live outdated-version refresh prompt',
    ],
  },
  {
    version: 'Version 3.5',
    date: 'December 13, 2026',
    title: 'My Feed & Mobile Controls Update',
    items: [
      'Added My Feed personalized recommendations on Home, Explore, after completing maps, and K-skip learning (3 maps per section)',
      'Filtered already-played maps out of My Feed recommendations so new levels surface first',
      'Fixed local avatar icon persistence',
      'Added side-by-side mobile touch layout with virtual analog joystick, Jump button with audio, and mobile Play Random Map button',
    ],
  },
  {
    version: 'Version 3.4',
    date: 'December 12, 2026',
    title: 'Campaigns, Passport & Multiplayer Modes',
    items: [
      'Added My Cubio Passport progress and stats showcase',
      'Added Zubio World solo and twin co-op ordered campaign stages',
      'Added Cubio PaperWhite (100 levels), Cubio New World (50 levels), and Cubio Retro (25 levels)',
      'Added Project Stitch endless stitched courses, 2D Cloud Survival & Mods, Wi-Fi/Online Party Rooms, Split-Screen, Mashups, and CubioShare Wi-Fi drops',
    ],
  },
  {
    version: 'Version 3.3',
    date: 'December 10, 2026',
    title: 'Studio Suite, Social, Pets & Glass Interface',
    items: [
      'Added Plugins Hub & Visual Plugin Design Studio with block coding and JS preview',
      'Added Sound Editor custom tracks and SFX integration for maps',
      'Added Chat & Group Messenger, Forums, Feedback, Monitor, Page Views analytics, Data Fetcher, and /embed portal',
      'Added Pets, Hatchery Eggs, Pet Market, Leaderboards, and Real Liquid Glass / frosted glass appearance settings',
    ],
  },
  {
    version: 'Version 3.2',
    date: 'November 2026',
    title: 'Worlds, Cosmic & Interactive Mechanics',
    items: [
      'Added Cosmic theme, Black Holes, Dragon Eggs, Star Coins, Pushable Crates, Fog Zones, Gravity Pipes, and Trapdoors',
      'Added World Builder, World Play timelines, Map Collaboration, and AI-assisted Map, World, and Plugin creation',
    ],
  },
  {
    version: 'Version 3.0',
    date: 'November 2026',
    title: 'Addon Studio & Accounts',
    items: [
      'Added Add-on Studio for custom blocks and visual packs',
      'Added Password Security, NovaID authentication, and Public Profiles',
      'Added Christmas Add-on: hats, snowmen, presents, festive theme, and seasonal Home screen',
    ],
  },
  {
    version: 'Version 2.0',
    date: 'October 2026',
    title: 'Addons, Audio & Enemies',
    items: [
      'Added Add-ons support alongside Halloween and Thanksgiving packs',
      'Added built-in Music Tracks, Moving Platforms, Bosses, Portals, and Gravity Flips',
    ],
  },
  {
    version: 'Version 1.0',
    date: 'September 2026',
    title: 'Initial Release',
    items: [
      'Launched Cubio base platformer engine, Play Mode, Avatar Customizer, Map Editor, Explore Community Maps, and World Records',
    ],
  },
];

export const VersionLogModal: React.FC<VersionLogModalProps> = ({ onClose }) => {
  return (
    <FullScreenGlassShell
      title="Version History"
      subtitle="Chronological log of all additions and when they were released"
      icon={<History className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />}
      onBack={onClose}
      backLabel="Back to Home"
      maxWidthClass="max-w-3xl"
    >
      <div className="flex flex-col gap-4">
        {VERSION_HISTORY.map((entry) => (
          <div
            key={entry.version}
            className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-lg space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {entry.version}
                </span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {entry.title}
                </span>
                {entry.current && (
                  <span className="px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/45 text-[10px] font-black uppercase tracking-wider">
                    Current
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <Calendar className="w-3.5 h-3.5 opacity-75" />
                <span>{entry.date}</span>
              </span>
            </div>

            <ul className="text-sm text-slate-800 dark:text-slate-100 space-y-2 font-medium pl-1">
              {entry.items.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </FullScreenGlassShell>
  );
};
