export type ElementType =
  | 'ground'
  | 'grass'
  | 'platform'
  | 'spike'
  | 'lava'
  | 'spring'
  | 'coin'
  | 'checkpoint'
  | 'flag'
  | 'coinvault'
  | 'spawn'
  | 'pumpkin'
  | 'jackolantern'
  | 'ghostlantern'
  | 'cauldron'
  | 'cherryblossom'
  | 'bunny'
  | 'rainbowegg'
  | 'picnicbasket'
  | 'mapletree'
  | 'leafpile'
  | 'acorn'
  | 'scarecrow'
  | 'balloon'
  | 'bdaycake'
  | 'partystar'
  | 'giftbanner'
  | 'text'
  | 'arrow'
  | 'chaser'
  | 'hopper'
  | 'flyer'
  | 'turret'
  | 'spikeball'
  | 'shieldguard'
  | 'spider'
  | 'portal'
  | 'gravityflip'
  | 'movingplatform'
  | 'fallingplatform'
  | 'crumble'
  | 'tree'
  | 'pinetree'
  | 'bush'
  | 'flower'
  | 'rock'
  | 'lantern'
  | 'fence'
  | 'signpost'
  | 'ice'
  | 'key'
  | 'lockeddoor'
  | 'water'
  | 'bouncewall'
  | 'boostpad'
  | 'sawblade'
  | 'slime'
  | 'beatblock'
  | 'windfan'
  | 'bumperorb'
  | 'switchblock'
  | 'bridgeblock'
  | 'trigger'
  | 'spawner'
  | 'scaleblock'
  | 'invisibilitytoken'
  | 'boss'
  | 'chest'
  | 'starcoin'
  | 'fogzone'
  | 'crate'
  | 'gravitypipe'
  | 'trapdoor'
  | 'blackhole'
  | 'conveyor'
  | 'glassblock'
  | 'dashring'
  | 'laserbeam'
  | 'shieldorb'
  | 'cloudpad'
  | 'dragonegg'
  | 'metal'
  | 'brick'
  | 'wood'
  | 'stone'
  | 'girder'
  | 'scaffold'
  | 'pillar'
  | 'particleemitter'
  | 'door'
  | 'cubio_npc'
  | 'npc_car'
  | 'car_truck'
  | 'car_sportscar'
  | 'car_bus'
  | 'car_train'
  | 'car_train_track'
  | 'exp_giant_3x'
  | 'exp_enemy_morph'
  | 'exp_magnet'
  | 'exp_slowmo'
  | 'exp_phase'
  | 'exp_rainbow_bounce'
  | 'exp_surprise_box'
  | 'exp_turbo_ice'
  | 'exp_zero_g_zone'
  | 'pressureplate'
  | 'lever'
  | 'logictimer'
  | 'logicgate'
  | string;

export type TriggerEventType =
  | 'on_touch_trigger'
  | 'on_start'
  | 'on_touch_block'
  | 'on_near_trigger'
  | 'on_collect_all_coins'
  | 'on_jump';

export type TriggerShapeType = 'diamond' | 'bolt' | 'star' | 'triangle' | 'circle';

export type SpawnableEnemyType =
  | 'chaser'
  | 'hopper'
  | 'flyer'
  | 'turret'
  | 'spikeball'
  | 'shieldguard'
  | 'spider'
  | 'boss'
  | 'dragon';

export interface TriggerOutputAction {
  id: string;
  action: 'say' | 'spawn' | 'delete' | 'music';
  text?: string;
  spawnEnemyType?: SpawnableEnemyType;
  spawnCount?: number;
  targetElementId?: string;
  music?: MapMusicConfig;
}

export type KeyColor = 'gold' | 'red' | 'blue' | 'green' | 'purple' | 'treasure';

export type MapGameMode =
  | 'classic'
  | 'coin_hunt'
  | 'speed_trial'
  | 'hardcore'
  | 'low_gravity';

export type SpikeDirection = 'up' | 'down' | 'left' | 'right';

export interface LevelElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  spikeDir?: SpikeDirection;
  moving?: boolean;
  moveRange?: number;
  moveSpeed?: number;
  moveAxis?: 'horizontal' | 'vertical';
  fallDelayMs?: number;
  respawnDelayMs?: number;
  customImg?: string;
  customName?: string;
  behavior?: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  text?: string;
  color?: string;
  rotation?: number;
  fontSize?: number;
  chaseSpeed?: number;
  patrolRange?: number;
  detectionRange?: number;
  fireIntervalMs?: number;
  pluginId?: string;
  pluginItemId?: string;
  pluginBlocks?: PluginWordBlock[];
  pluginCode?: string;
  pluginUseCustomCode?: boolean;
  pluginBaseBehavior?: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  portalChannel?: 'A' | 'B' | 'C' | 'D';
  portalScopeId?: string;
  flipDirection?: 'toggle' | 'up' | 'down';
  keyColor?: KeyColor;
  boostDir?: 'left' | 'right';
  beatColor?: 'red' | 'blue' | 'green' | 'purple';
  windDir?: 'up' | 'down' | 'left' | 'right';
  windRange?: number;
  windStrength?: number;
  switchColor?: 'red' | 'blue' | 'green' | 'purple';
  bridgeDefaultOpen?: boolean;
  scaleMode?: 'grow' | 'shrink' | 'reset';
  invisDurationSec?: number;
  triggerShape?: TriggerShapeType;
  triggerEvent?: TriggerEventType;
  triggerTargetBlockId?: string;
  triggerOnce?: boolean;
  triggerOutputs?: TriggerOutputAction[];
  spawnEnemyType?: SpawnableEnemyType;
  spawnerMode?: 'forever' | 'max_duration';
  spawnerIntervalSec?: number;
  spawnerMaxCount?: number;
  spawnerDurationSec?: number;
  hasKey?: boolean;
  chestCoins?: number;
  bossHp?: number;
  bossVariant?: 'slime_king' | 'cave_golem' | 'circuit_tank' | 'nimbus_wraith' | 'cartridge_overlord';
  bossTitle?: string;
  starIndex?: number;
  fogIntensity?: number;
  fogLightRadius?: number;
  fogColor?: string;
  crateRespawn?: boolean;
  crateColor?: string;
  pipeEnemyLimit?: number;
  pipeCollapseMs?: number;
  trapDelayMs?: number;
  trapRecloseMs?: number;
  blackHoleRadius?: number;
  blackHoleStrength?: number;
  christmasVariant?: boolean;
  crumbleSkin?: 'classic' | 'brittle_ice';
  dragonHatchSec?: number;
  dragonBreath?: 'ice' | 'fire' | 'rock' | 'random';
  emitterKind?: 'sparks' | 'embers' | 'snow' | 'bubbles' | 'stars' | 'smoke' | 'confetti';
  emitterColor?: string;
  emitterDir?: 'up' | 'down' | 'left' | 'right' | 'burst';
  emitterRate?: number;
  emitterHiddenInPlay?: boolean;
  doorMode?: 'toggle' | 'warp';
  doorChannel?: 'A' | 'B' | 'C' | 'D';
  doorOpen?: boolean;
  doorColor?: string;
  npcName?: string;
  npcPrompt?: string;
  npcAutoMode?: boolean;
  npcVoiceEnabled?: boolean;
  npcColor?: string;
  npcHat?: string;
  vehicleSpeed?: number;
  vehicleDir?: 'left' | 'right';
  vehicleColor?: string;
  vehicleHazard?: boolean;
  trainIntervalMs?: number;
  trainCars?: number;
  morphEnemyType?: 'chaser' | 'hopper' | 'flyer';
  morphDurationSec?: number;
  powerupDurationSec?: number;
  // Logic Wiring & Puzzle Triggers
  wireTargetIds?: string[];
  wireColor?: 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';
  showWiresInPlay?: boolean;
  plateLatch?: boolean;
  leverDefaultOn?: boolean;
  timerMode?: 'pulse' | 'delay' | 'countdown';
  timerDurationSec?: number;
  gateOp?: 'AND' | 'OR' | 'NOT' | 'XOR';
  invertSignal?: boolean;
}

export type BuiltinThemeType =
  | 'Grassland'
  | 'Volcano'
  | 'Cyber'
  | 'Underground'
  | 'Halloween'
  | 'Christmas'
  | 'Thanksgiving'
  | 'Spring'
  | 'Fall'
  | 'Cubio'
  | 'Cosmic'
  | 'New World'
  | 'Paper'
  | 'Retro'
  | 'Moon Light Hills';

export type ThemeType = BuiltinThemeType | string;
export type DifficultyType = 'Easy' | 'Normal' | 'Hard' | 'Insane';

export interface CustomTheme {
  id: string;
  name: string;
  description?: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  cloudColor?: string;
  groundColor: string;
  grassTopColor: string;
  grassHighlight: string;
  platformColor: string;
  platformHighlight: string;
  accentColor: string;
  celestialType: 'sun' | 'moon' | 'ringed_planet' | 'star' | 'aurora' | 'none';
  celestialColor: string;
  silhouetteType: 'hills' | 'mountains' | 'spires' | 'city' | 'dunes' | 'none';
  silhouetteColor: string;
  particleType: 'snow' | 'embers' | 'stars' | 'spores' | 'rain' | 'leaves' | 'none';
  particleColor: string;
}

export interface ThemeZone {
  id: string;
  x: number;
  fadeWidth: number;
  theme: ThemeType;
  customTheme?: CustomTheme;
}

export interface RemixedFromInfo {
  id: string;
  title: string;
  authorName: string;
}

export interface MapCollaborator {
  id: string;
  name: string;
  avatar?: AvatarConfig;
}

export interface GameMap {
  id: string;
  title: string;
  description: string;
  authorName: string;
  authorId: string;
  collaborators?: MapCollaborator[];
  collaboratorIds?: string[];
  disableBottomDeathLine?: boolean;
  isSharedCollab?: boolean;
  linkEditEnabled?: boolean;
  elements: LevelElement[];
  music?: MapMusicConfig;
  verified: boolean;
  verifiedTimeMs?: number;
  worldRecordTimeMs?: number;
  worldRecordHolderId?: string;
  worldRecordHolderName?: string;
  worldRecordSetAt?: string;
  petWorldRecordTimeMs?: number;
  petWorldRecordHolderId?: string;
  petWorldRecordHolderName?: string;
  petWorldRecordPetsLabel?: string;
  petWorldRecordSetAt?: string;
  playCount: number;
  clearCount: number;
  likesCount: number;
  difficulty: DifficultyType;
  theme: ThemeType;
  gameMode?: MapGameMode;
  timeLimitSec?: number;
  customTheme?: CustomTheme;
  themeZones?: ThemeZone[];
  remixedFrom?: RemixedFromInfo;
  remixRootId?: string;
  createdAt: string;
  isAiGenerated?: boolean;
  aiPrompt?: string;
  isDailyLevel?: boolean;
  dailyDateKey?: string;
  dailyMechanic?: string;
  dailyTwist?: string;
  localOnly?: boolean;
  requiredExtensionIds?: string[];
}

export interface WorldRecordClaimResult {
  wonWorldRecord: boolean;
  isFirstRecord: boolean;
  newRecordTimeMs: number;
  previousRecordTimeMs?: number;
  previousHolderName?: string;
  holderId: string;
  holderName: string;
  isPetWorldRecord?: boolean;
  petNamesLabel?: string;
}

export interface WorldLevelEntry {
  id: string;
  mapId: string;
  title: string;
  theme: ThemeType;
  difficulty: DifficultyType;
  gameMode?: MapGameMode;
  verified: boolean;
  mapSnapshot?: GameMap;
}

export interface GameWorld {
  id: string;
  title: string;
  description: string;
  authorName: string;
  authorId: string;
  levels: WorldLevelEntry[];
  playCount: number;
  clearCount: number;
  likesCount: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
  localOnly?: boolean;
}

export type EyeStyle =
  | 'normal'
  | 'happy'
  | 'wink'
  | 'kawaii'
  | 'starry'
  | 'love'
  | 'cat'
  | 'surprised'
  | 'sleepy'
  | 'dizzy'
  | 'angry'
  | 'shades'
  | 'gamer'
  | 'cyclops'
  | 'monocle'
  | 'robot'
  | 'cyberlens'
  | 'hypno'
  | 'flameeyes'
  | 'iceeyes'
  | 'laser'
  | 'pixel'
  | 'galaxy'
  | 'goldeneyes'
  | 'mask'
  | 'sleepyblush'
  | 'emeraldgaze'
  | 'lightningeyes';

export type HatStyle =
  | 'none'
  | 'crown'
  | 'cap'
  | 'tophat'
  | 'horns'
  | 'halo'
  | 'headphones'
  | 'ninja'
  | 'catears'
  | 'bunny'
  | 'wizard'
  | 'party'
  | 'viking'
  | 'astronaut'
  | 'sprout'
  | 'bow'
  | 'pumpkin'
  | 'bat'
  | 'ghost'
  | 'witch'
  | 'skull'
  | 'spider'
  | 'santa'
  | 'elf'
  | 'antlers'
  | 'earmuffs'
  | 'winterbeanie'
  | 'tophatsnowman'
  | 'turkeyhat'
  | 'pilgrimhat'
  | 'feathers'
  | 'acornhat'
  | 'frostcrown'
  | 'neonvisor'
  | 'pirate'
  | 'samurai'
  | 'diamondhelm'
  | 'obsidianhorn'
  | 'phoenixplume'
  | 'starlight'
  | 'holocap'
  | 'dragonhelm'
  | 'celestialcrown'
  | 'voidhood'
  | 'steampunk'
  | 'royalberet'
  | 'cyberhelm'
  | 'flowerwreath'
  | 'stormhelm'
  | 'chefhat'
  | 'jester'
  | 'angelwings'
  | 'cubiomas2026'
  | string;

export type TrailStyle =
  | 'none'
  | 'ghost'
  | 'sparkle'
  | 'rainbow'
  | 'fire'
  | 'confetti'
  | 'bubbles'
  | 'lightning'
  | 'hearts'
  | 'aurora'
  | 'stardust'
  | 'plasma'
  | 'emerald'
  | 'crimson'
  | 'cybergrid'
  | 'glacier'
  | 'cosmic'
  | 'solarflare'
  | 'voidmist'
  | 'petal'
  | 'prism'
  | 'toxic'
  | 'frostfire'
  | 'golden'
  | 'shadowstep'
  | string;

export interface AvatarConfig {
  name: string;
  color: string;
  eyeStyle: EyeStyle;
  hat: HatStyle;
  trail: TrailStyle;
  customHatImg?: string;
  customSkinImg?: string;
}

export type AppView =
  | 'title'
  | 'workshop'
  | 'survive'
  | 'editor'
  | 'play'
  | 'split-screen'
  | 'explore'
  | 'leaderboards'
  | 'cubio'
  | 'pets'
  | 'shacks'
  | 'addon'
  | 'addon-studio'
  | 'plugins'
  | 'plugin-studio'
  | 'world-editor'
  | 'world-play'
  | 'wifi-party'
  | 'sound-editor'
  | 'chat'
  | 'fetcher'
  | 'monitor'
  | 'mashups'
  | 'embed'
  | 'market'
  | 'cubiomas'
  | 'feedback'
  | 'forums'
  | 'servers'
  | 'retro'
  | 'zubio'
  | 'minigames'
  | 'achievements'
  | 'views'
  | 'extensions'
  | 'wiki'
  | 'clubs'
  | 'schedule'
  | 'ai'
  | 'ai-lab'
  | 'user-profile'
  | 'not-found';

export type LeaderboardCategory =
  | 'worldRecords'
  | 'petWorldRecords'
  | 'mapsMade'
  | 'worldsMade'
  | 'addonsMade'
  | 'mapsCleared'
  | 'totalLikes';

export interface LeaderboardEntry {
  playerId: string;
  name: string;
  avatar: AvatarConfig;
  worldRecordsCount: number;
  petWorldRecordsCount?: number;
  mapsMadeCount: number;
  worldsMadeCount: number;
  addonsMadeCount: number;
  pluginsMadeCount: number;
  mapsClearedCount: number;
  partyWinsCount: number;
  totalLikesCount: number;
  bestWorldRecordMs?: number;
  bestPetWorldRecordMs?: number;
  worldRecordMaps: { id: string; title: string; timeMs: number }[];
  petWorldRecordMaps?: { id: string; title: string; timeMs: number; petsLabel?: string }[];
}

export interface CustomAddonElement {
  id: string;
  name: string;
  desc?: string;
  imageDataUrl: string;
  behavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  defaultW: number;
  defaultH: number;
}

export interface CustomAddonHat {
  id: string;
  name: string;
  imageDataUrl: string;
}

export interface CustomAddonColor {
  id: string;
  name: string;
  hex: string;
}

export interface PublishedAddon {
  id: string;
  title: string;
  description: string;
  authorName: string;
  authorId: string;
  elements: CustomAddonElement[];
  hats: CustomAddonHat[];
  colors: CustomAddonColor[];
  themes?: CustomTheme[];
  installCount: number;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
  isAiGenerated?: boolean;
}

export type PluginShapeKind = 'circle' | 'ring' | 'rect' | 'triangle' | 'star' | 'image';

export interface PluginCanvasShape {
  id: string;
  kind: PluginShapeKind;
  x: number;
  y: number;
  radius: number;
  width: number;
  height: number;
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  opacity?: number;
  rotation?: number;
  imageDataUrl?: string;
  label?: string;
}

export type PluginConditionType =
  | 'touching_player'
  | 'not_touching_player'
  | 'player_falling'
  | 'player_grounded'
  | 'player_near'
  | 'key_pressed'
  | 'coins_at_least'
  | 'timer_greater_than'
  | 'counter_equals'
  | 'counter_greater_than'
  | 'item_visible'
  | 'random_chance'
  | 'always';

export type PluginWordBlockType =
  | 'on_start'
  | 'on_tick'
  | 'on_touch'
  | 'on_jump'
  | 'on_near'
  | 'if_then'
  | 'if_then_else'
  | 'if_key_pressed'
  | 'repeat_times'
  | 'repeat_until'
  | 'forever'
  | 'wait_sec'
  | 'move_item'
  | 'oscillate_item'
  | 'chase_player'
  | 'launch_player'
  | 'give_coin'
  | 'hurt_player'
  | 'win_level'
  | 'set_gravity'
  | 'set_speed'
  | 'grant_shield'
  | 'spawn_particles'
  | 'play_sound'
  | 'show_message'
  | 'hide_item'
  | 'show_item'
  | 'set_var'
  | 'change_var'
  | 'reset_position'
  | 'move_steps'
  | 'turn_cw'
  | 'turn_ccw'
  | 'go_to_target'
  | 'go_to_xy'
  | 'glide_to_target'
  | 'glide_to_xy'
  | 'point_in_direction'
  | 'point_towards'
  | 'change_x'
  | 'set_x'
  | 'change_y'
  | 'set_y'
  | 'if_on_edge_bounce'
  | 'set_rotation_style';

export interface PluginWordBlock {
  id: string;
  type: PluginWordBlockType;
  condition?: PluginConditionType;
  conditionValue?: number;
  keyCode?: string;
  count?: number;
  seconds?: number;
  dx?: number;
  dy?: number;
  axis?: 'horizontal' | 'vertical';
  range?: number;
  speed?: number;
  vx?: number;
  vy?: number;
  amount?: number;
  scale?: number;
  color?: string;
  soundName?: 'jump' | 'coin' | 'spring' | 'checkpoint' | 'victory';
  text?: string;
  steps?: number;
  degrees?: number;
  target?: 'mouse-pointer' | 'random position' | 'player';
  targetX?: number;
  targetY?: number;
  directionDeg?: number;
  rotationStyle?: 'all around' | 'left-right' | "don't rotate";
  children?: PluginWordBlock[];
  elseChildren?: PluginWordBlock[];
}

export interface PluginItemDefinition {
  id: string;
  name: string;
  description: string;
  defaultW: number;
  defaultH: number;
  baseBehavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  shapes: PluginCanvasShape[];
  imageDataUrl: string;
  blocks: PluginWordBlock[];
  code: string;
  useCustomCode: boolean;
}

export interface PublishedPlugin {
  id: string;
  title: string;
  description: string;
  authorName: string;
  authorId: string;
  items: PluginItemDefinition[];
  installCount: number;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
  isAiGenerated?: boolean;
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatar: AvatarConfig;
  isPublic: boolean;
  mapsCleared: number;
  mapsCreated: number;
  partiesPlayed: number;
  partiesWon: number;
  addonsCreated: number;
  cubiomas2026Completed?: boolean;
  cubiofestClaimedDays?: number[];
  cubiofestClaimedYear?: number;
  isLocalAccount?: boolean;
  avatarUpdatedAt?: string;
  updatedAt: string;
}

export type PetEggId =
  | 'grasslands'
  | 'ocean'
  | 'jungle'
  | 'volcano'
  | 'thanksgiving'
  | 'holiday'
  | 'shack'
  | 'house_pets'
  | 'savanna'
  | 'woodland'
  | 'arctic'
  | 'cosmic';

export type PetMovementStyle = 'ground' | 'hopper' | 'flying' | 'swimming' | 'rolling';

export type PetAttackStyle = 'bite' | 'claw' | 'dash' | 'peck' | 'firebolt' | 'roll_slam' | 'splash';

export interface PetDefinition {
  id: string;
  name: string;
  eggId: PetEggId;
  chancePct: number;
  rarityLabel: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
  strength: number;
  maxHp: number;
  movementStyle: PetMovementStyle;
  attackStyle: PetAttackStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  description: string;
}

export interface EggDefinition {
  id: PetEggId;
  name: string;
  tier: number;
  cost: number;
  themeName: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  petIds: string[];
  isSecret?: boolean;
}

export interface OwnedPetInstance {
  instanceId: string;
  petId: string;
  acquiredAt: string;
  source: 'egg' | 'starter' | 'gift' | 'cubio_grant' | 'shacks' | 'market';
  giftedBy?: string;
}

export interface PlayerPetWallet {
  coins: number;
  ownedPets: OwnedPetInstance[];
  equippedPetIds: string[];
  lastDailyRewardDay: string;
  lastDailyRewardAt: string;
  dailyStreak: number;
  starterClaimedIds: string[];
  starterChoiceCompleted: boolean;
  unlockedCosmetics?: string[];
  walletUpdatedAt?: string;
  updatedAt: string;
}

export interface PetGiftRecord {
  id: string;
  toUserId: string;
  toUsername: string;
  toUsernameLower: string;
  fromUserId: string;
  fromUsername: string;
  isCubioGrant: boolean;
  coins: number;
  petIds: string[];
  message: string;
  claimed: boolean;
  createdAt: string;
  claimedAt?: string;
}

export type SynthWaveType = 'square' | 'triangle' | 'sine' | 'sawtooth';

export type SynthTonePreset = 'synth' | 'natural' | 'water' | 'space' | 'chimes' | 'retro';

export type DrumInstrument = 'kick' | 'snare' | 'hihat' | 'clap';

export interface SoundEditorTrack {
  id: string;
  title: string;
  authorName: string;
  authorId: string;
  bpm: number;
  stepsCount: 16 | 32;
  leadWave: SynthWaveType;
  bassWave: SynthWaveType;
  leadTone?: SynthTonePreset;
  bassTone?: SynthTonePreset;
  leadNotes: (string | null)[];
  bassNotes: (string | null)[];
  arpNotes?: (string | null)[];
  drums: Record<DrumInstrument, boolean[]>;
  voiceClipDataUrl?: string;
  voiceClipName?: string;
  voiceVolume?: number;
  voiceSteps?: boolean[];
  volume?: number;
  createdAt: string;
  updatedAt: string;
}

export type MapMusicSource = 'none' | 'builtin' | 'sound_editor' | 'upload';

export interface MapMusicConfig {
  source: MapMusicSource;
  builtinId?: string;
  soundTrackId?: string;
  soundTrackTitle?: string;
  soundTrack?: SoundEditorTrack;
  uploadedFileName?: string;
  uploadedAudioDataUrl?: string;
  volume?: number;
  loop?: boolean;
}

export interface ChatRoom {
  id: string;
  name: string;
  isGroup: boolean;
  isBroadcast?: boolean;
  memberIds: string[];
  memberNames: string[];
  acceptedMemberIds?: string[];
  acceptedMemberNames?: string[];
  deniedMemberIds?: string[];
  deniedMemberNames?: string[];
  blockedByIds?: string[];
  blockedByNames?: string[];
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  lastMessageText?: string;
  lastMessageAt?: string;
  lastMessageSenderId?: string;
  lastMessageSenderName?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderAvatarJson?: string;
  text: string;
  type: 'text' | 'party_invite' | 'map_share' | 'system';
  partyCode?: string;
  partyScope?: 'wifi' | 'online';
  partyMapTitle?: string;
  partyMode?: 'coop' | 'race';
  /** map_share: the shared map (preview is fetched from this id) */
  mapId?: string;
  mapTitle?: string;
  mapAuthor?: string;
  /** emoji -> usernames who reacted */
  reactions?: Record<string, string[]>;
  createdAt: string;
}

export interface MarketPetListing {
  listingId: string;
  instanceId: string;
  petId: string;
  price: number;
  listedAt: string;
  acquiredAt: string;
  source: OwnedPetInstance['source'];
  giftedBy?: string;
}

export interface MarketStand {
  ownerId: string;
  ownerName: string;
  ownerAvatar: AvatarConfig;
  standIndex: number;
  listings: MarketPetListing[];
  updatedAt: string;
}
