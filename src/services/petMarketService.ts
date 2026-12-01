import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarConfig,
  MarketPetListing,
  MarketStand,
  OwnedPetInstance,
} from '../types';
import { getPetById } from './petCatalog';
import {
  applyEscrowListingRemovalLocally,
  applyEscrowUnlistRestoreLocally,
  applyIncomingSaleCoinsLocally,
  applyMarketPurchaseLocally,
  getPetWallet,
  persistWalletToCloud,
} from './petService';
import { getMyProfile } from './profileService';
import { stripLocalSkinFromAvatar } from './avatarStyle';

export const MARKET_STANDS_PER_ROW = 4;
export const MARKET_STAND_W = 240;
export const MARKET_STAND_H = 196;
export const MARKET_STAND_GAP_X = 96;
export const MARKET_STAND_GAP_Y = 128;
export const MARKET_PLAZA_PADDING_X = 120;
export const MARKET_PLAZA_TOP_Y = 230;

export const BUYBACK_BOOTH_RECT = {
  x: 520,
  y: 52,
  w: 360,
  h: 112,
};

export interface MarketStandBounds {
  standIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  behindRect: { x: number; y: number; w: number; h: number };
  counterRect: { x: number; y: number; w: number; h: number };
  frontRect: { x: number; y: number; w: number; h: number };
}

export function getMarketStandBounds(standIndex: number): MarketStandBounds {
  const safeIdx = Math.max(0, Math.floor(standIndex));
  const row = Math.floor(safeIdx / MARKET_STANDS_PER_ROW);
  const col = safeIdx % MARKET_STANDS_PER_ROW;
  const x = MARKET_PLAZA_PADDING_X + col * (MARKET_STAND_W + MARKET_STAND_GAP_X);
  const y = MARKET_PLAZA_TOP_Y + row * (MARKET_STAND_H + MARKET_STAND_GAP_Y);
  return {
    standIndex: safeIdx,
    x,
    y,
    w: MARKET_STAND_W,
    h: MARKET_STAND_H,
    behindRect: { x: x + 18, y: y + 16, w: MARKET_STAND_W - 36, h: 74 },
    counterRect: { x: x + 14, y: y + 90, w: MARKET_STAND_W - 28, h: 32 },
    frontRect: { x: x + 12, y: y + 122, w: MARKET_STAND_W - 24, h: 66 },
  };
}

export function getMarketWorldSize(maxStandIndex: number): { width: number; height: number } {
  const rowCount = Math.max(2, Math.floor(Math.max(0, maxStandIndex) / MARKET_STANDS_PER_ROW) + 1);
  const width =
    MARKET_PLAZA_PADDING_X * 2 +
    MARKET_STANDS_PER_ROW * MARKET_STAND_W +
    (MARKET_STANDS_PER_ROW - 1) * MARKET_STAND_GAP_X;
  const height =
    MARKET_PLAZA_TOP_Y +
    rowCount * MARKET_STAND_H +
    Math.max(0, rowCount - 1) * MARKET_STAND_GAP_Y +
    150;
  return { width, height };
}

function parseListingsJson(raw: unknown): MarketPetListing[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.petId === 'string' && Boolean(getPetById(item.petId)))
      .map((item) => ({
        listingId: String(item.listingId || ''),
        instanceId: String(item.instanceId || ''),
        petId: String(item.petId),
        price: Math.max(1, Math.floor(Number(item.price || 1))),
        listedAt: String(item.listedAt || ''),
        acquiredAt: String(item.acquiredAt || ''),
        source:
          item.source === 'starter' ||
          item.source === 'gift' ||
          item.source === 'cubio_grant' ||
          item.source === 'shacks' ||
          item.source === 'market'
            ? item.source
            : 'egg',
        ...(item.giftedBy ? { giftedBy: String(item.giftedBy) } : {}),
      }))
      .filter((item) => Boolean(item.listingId && item.instanceId));
  } catch {
    return [];
  }
}

function parseAvatarJson(raw: unknown, fallbackName: string): AvatarConfig {
  const fallback: AvatarConfig = {
    name: fallbackName || 'Trader',
    color: '#38bdf8',
    eyeStyle: 'normal',
    hat: 'none',
    trail: 'none',
  };
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        ...fallback,
        ...parsed,
        name: String(parsed.name || fallback.name),
      };
    }
  } catch {}
  return fallback;
}

function hydrateStandDoc(docId: string, data: Record<string, any>): MarketStand {
  const ownerName = String(data.ownerName || 'Trader').slice(0, 32) || 'Trader';
  return {
    ownerId: String(data.ownerId || docId),
    ownerName,
    ownerAvatar: parseAvatarJson(data.ownerAvatarJson, ownerName),
    standIndex: Math.max(0, Math.floor(Number(data.standIndex || 0))),
    listings: parseListingsJson(data.listingsJson),
    updatedAt: String(data.updatedAt || ''),
  };
}

export async function ensureMyMarketStand(avatar: AvatarConfig): Promise<MarketStand> {
  const profile = getMyProfile();
  const ownerId = profile.id;
  const ownerName = (avatar.name || profile.name || 'Trader').trim().slice(0, 32) || 'Trader';
  const cleanAvatar = stripLocalSkinFromAvatar({ ...avatar, name: ownerName });
  const avatarJson = JSON.stringify(cleanAvatar);
  const standRef = doc(db, 'market_stands', ownerId);
  const nowIso = new Date().toISOString();

  try {
    const existingSnap = await getDoc(standRef);
    if (existingSnap.exists()) {
      const stand = hydrateStandDoc(existingSnap.id, existingSnap.data());
      if (
        stand.ownerName !== ownerName ||
        JSON.stringify(stand.ownerAvatar) !== avatarJson
      ) {
        await setDoc(
          standRef,
          {
            ownerName,
            ownerAvatarJson: avatarJson,
            updatedAt: nowIso,
          },
          { merge: true }
        );
        return {
          ...stand,
          ownerName,
          ownerAvatar: cleanAvatar,
          updatedAt: nowIso,
        };
      }
      return stand;
    }

    const allSnap = await getDocs(collection(db, 'market_stands'));
    const usedSlots = new Set<number>();
    allSnap.forEach((d) => {
      const s = Number(d.data()?.standIndex);
      if (Number.isFinite(s) && s >= 0) {
        usedSlots.add(Math.floor(s));
      }
    });

    let nextSlot = 0;
    while (usedSlots.has(nextSlot)) {
      nextSlot += 1;
    }

    const freshStand: MarketStand = {
      ownerId,
      ownerName,
      ownerAvatar: cleanAvatar,
      standIndex: nextSlot,
      listings: [],
      updatedAt: nowIso,
    };

    await setDoc(standRef, {
      ownerId,
      ownerName,
      ownerAvatarJson: avatarJson,
      standIndex: nextSlot,
      listingsJson: '[]',
      updatedAt: nowIso,
    });

    return freshStand;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `market_stands/${ownerId}`);
    return {
      ownerId,
      ownerName,
      ownerAvatar: cleanAvatar,
      standIndex: 0,
      listings: [],
      updatedAt: nowIso,
    };
  }
}

export function subscribeAllMarketStands(
  onStands: (stands: MarketStand[]) => void,
  onError?: (errText: string) => void
): () => void {
  return onSnapshot(
    collection(db, 'market_stands'),
    (snap) => {
      const stands: MarketStand[] = [];
      snap.forEach((d) => {
        stands.push(hydrateStandDoc(d.id, d.data()));
      });
      stands.sort((a, b) => a.standIndex - b.standIndex);
      onStands(stands);
    },
    (err) => {
      const info = handleFirestoreError(err, OperationType.LIST, 'market_stands');
      onError?.(info.error);
    }
  );
}

export function subscribeIncomingMarketSales(
  onCoinSale: (deltaCoins: number, newTotalCoins: number) => void
): () => void {
  const profile = getMyProfile();
  if (!profile.id) return () => {};
  return onSnapshot(
    doc(db, 'profiles', profile.id),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const cloudCoins = Math.max(0, Math.floor(Number(data.coins || 0)));
      const cloudUpdatedAt = String(data.updatedAt || '');
      const res = applyIncomingSaleCoinsLocally(cloudCoins, cloudUpdatedAt);
      if (res.coinDelta > 0) {
        onCoinSale(res.coinDelta, res.wallet.coins);
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `profiles/${profile.id}`);
    }
  );
}

async function ensureProfileDocExistsForWallet(profileId: string): Promise<void> {
  const profileRef = doc(db, 'profiles', profileId);
  const snap = await getDoc(profileRef);
  if (!snap.exists()) {
    const localWallet = getPetWallet();
    await persistWalletToCloud(profileId, localWallet);
  }
}

export async function listPetOnMyStand(
  instanceId: string,
  rawPrice: number,
  avatar: AvatarConfig
): Promise<{ ok: boolean; error?: string; listing?: MarketPetListing }> {
  const price = Math.floor(Number(rawPrice));
  if (!Number.isFinite(price) || price < 1 || price > 999_999_999) {
    return { ok: false, error: 'Enter a valid coin price of at least 1.' };
  }

  const profile = getMyProfile();
  const wallet = getPetWallet();
  const petInstance = wallet.ownedPets.find((p) => p.instanceId === instanceId);
  if (!petInstance) {
    return { ok: false, error: 'Pet not found in your storage.' };
  }
  if (!getPetById(petInstance.petId)) {
    return { ok: false, error: 'Invalid pet type.' };
  }

  // Ensure cloud profile & stand exist before running atomic transfer
  await ensureProfileDocExistsForWallet(profile.id);
  const stand = await ensureMyMarketStand(avatar);

  const nowIso = new Date().toISOString();
  const listing: MarketPetListing = {
    listingId: `lst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    instanceId: petInstance.instanceId,
    petId: petInstance.petId,
    price,
    listedAt: nowIso,
    acquiredAt: petInstance.acquiredAt || nowIso,
    source: petInstance.source,
    ...(petInstance.giftedBy ? { giftedBy: petInstance.giftedBy } : {}),
  };

  try {
    await runTransaction(db, async (tx) => {
      const profileRef = doc(db, 'profiles', profile.id);
      const standRef = doc(db, 'market_stands', profile.id);

      const [profSnap, standSnap] = await Promise.all([tx.get(profileRef), tx.get(standRef)]);
      let cloudPets: OwnedPetInstance[] = [];
      let cloudEquipped: string[] = [];

      if (profSnap.exists()) {
        const pData = profSnap.data();
        try {
          const parsed = JSON.parse(String(pData.petsJson || '[]'));
          if (Array.isArray(parsed)) cloudPets = parsed;
        } catch {}
        try {
          const parsedEq = JSON.parse(String(pData.equippedPetIdsJson || '[]'));
          if (Array.isArray(parsedEq)) cloudEquipped = parsedEq;
        } catch {}
      } else {
        cloudPets = [...wallet.ownedPets];
        cloudEquipped = [...wallet.equippedPetIds];
      }

      const idxInCloud = cloudPets.findIndex((p) => p && p.instanceId === instanceId);
      const nextCloudPets =
        idxInCloud >= 0
          ? cloudPets.filter((p) => p.instanceId !== instanceId)
          : cloudPets;
      const nextCloudEquipped = cloudEquipped.filter((id) => id !== instanceId);

      const currentListings = standSnap.exists()
        ? parseListingsJson(standSnap.data()?.listingsJson)
        : stand.listings;

      if (currentListings.some((l) => l.instanceId === instanceId)) {
        throw new Error('This pet is already listed on your stand.');
      }

      const nextListings = [listing, ...currentListings];

      tx.set(
        profileRef,
        {
          petsJson: JSON.stringify(nextCloudPets),
          equippedPetIdsJson: JSON.stringify(nextCloudEquipped),
          updatedAt: nowIso,
        },
        { merge: true }
      );

      tx.set(
        standRef,
        {
          ownerId: profile.id,
          ownerName: (avatar.name || profile.name || 'Trader').trim().slice(0, 32) || 'Trader',
          ownerAvatarJson: JSON.stringify(avatar),
          standIndex: stand.standIndex,
          listingsJson: JSON.stringify(nextListings),
          updatedAt: nowIso,
        },
        { merge: true }
      );
    });

    applyEscrowListingRemovalLocally(instanceId);
    return { ok: true, listing };
  } catch (err: any) {
    const info = handleFirestoreError(err, OperationType.WRITE, `market_stands/${profile.id}`);
    return { ok: false, error: err?.message || info.error || 'Could not list pet on stand.' };
  }
}

export async function unlistPetFromMyStand(
  listingId: string
): Promise<{ ok: boolean; error?: string; restoredPet?: OwnedPetInstance }> {
  const profile = getMyProfile();
  const nowIso = new Date().toISOString();

  try {
    await ensureProfileDocExistsForWallet(profile.id);
    let restored: OwnedPetInstance | undefined;

    await runTransaction(db, async (tx) => {
      const standRef = doc(db, 'market_stands', profile.id);
      const profileRef = doc(db, 'profiles', profile.id);
      const [standSnap, profSnap] = await Promise.all([tx.get(standRef), tx.get(profileRef)]);

      if (!standSnap.exists()) {
        throw new Error('Stand not found.');
      }
      const currentListings = parseListingsJson(standSnap.data()?.listingsJson);
      const target = currentListings.find((l) => l.listingId === listingId);
      if (!target) {
        throw new Error('Pet listing is no longer available.');
      }

      const nextListings = currentListings.filter((l) => l.listingId !== listingId);

      let cloudPets: OwnedPetInstance[] = [];
      if (profSnap.exists()) {
        try {
          const parsed = JSON.parse(String(profSnap.data()?.petsJson || '[]'));
          if (Array.isArray(parsed)) cloudPets = parsed;
        } catch {}
      }

      const petBack: OwnedPetInstance = {
        instanceId: target.instanceId,
        petId: target.petId,
        acquiredAt: target.acquiredAt || nowIso,
        source: target.source,
        ...(target.giftedBy ? { giftedBy: target.giftedBy } : {}),
      };
      restored = petBack;

      if (!cloudPets.some((p) => p.instanceId === petBack.instanceId)) {
        cloudPets = [petBack, ...cloudPets];
      }

      tx.set(
        standRef,
        {
          listingsJson: JSON.stringify(nextListings),
          updatedAt: nowIso,
        },
        { merge: true }
      );
      tx.set(
        profileRef,
        {
          petsJson: JSON.stringify(cloudPets),
          updatedAt: nowIso,
        },
        { merge: true }
      );
    });

    if (restored) {
      applyEscrowUnlistRestoreLocally(restored);
    }
    return { ok: true, restoredPet: restored };
  } catch (err: any) {
    const info = handleFirestoreError(err, OperationType.UPDATE, `market_stands/${profile.id}`);
    return { ok: false, error: err?.message || info.error || 'Could not remove listing.' };
  }
}

export async function buyPetFromStand(
  sellerId: string,
  listingId: string
): Promise<{
  ok: boolean;
  error?: string;
  price?: number;
  petName?: string;
  sellerName?: string;
}> {
  const buyerProfile = getMyProfile();
  if (!sellerId || sellerId === buyerProfile.id) {
    return { ok: false, error: 'You cannot buy from your own stand. Delist the pet instead.' };
  }

  const localBuyerWallet = getPetWallet();
  await ensureProfileDocExistsForWallet(buyerProfile.id);

  const nowIso = new Date().toISOString();
  let boughtListing: MarketPetListing | null = null;
  let acquiredPet: OwnedPetInstance | null = null;
  let resolvedSellerName = 'Seller';

  try {
    await runTransaction(db, async (tx) => {
      const standRef = doc(db, 'market_stands', sellerId);
      const buyerRef = doc(db, 'profiles', buyerProfile.id);
      const sellerRef = doc(db, 'profiles', sellerId);

      const [standSnap, buyerSnap, sellerSnap] = await Promise.all([
        tx.get(standRef),
        tx.get(buyerRef),
        tx.get(sellerRef),
      ]);

      if (!standSnap.exists()) {
        throw new Error('Stand not found.');
      }

      const standData = standSnap.data();
      resolvedSellerName = String(standData.ownerName || 'Seller');
      const listings = parseListingsJson(standData.listingsJson);
      const target = listings.find((l) => l.listingId === listingId);
      if (!target) {
        throw new Error('This pet was already bought or removed from the stand.');
      }
      boughtListing = target;

      const buyerCloudCoins = buyerSnap.exists()
        ? Math.max(0, Math.floor(Number(buyerSnap.data()?.coins || 0)))
        : localBuyerWallet.coins;
      const effectiveBuyerCoins = Math.max(buyerCloudCoins, localBuyerWallet.coins);

      if (effectiveBuyerCoins < target.price) {
        throw new Error(`Need ${target.price - effectiveBuyerCoins} more coins to buy this pet.`);
      }

      let buyerPets: OwnedPetInstance[] = [];
      if (buyerSnap.exists()) {
        try {
          const parsed = JSON.parse(String(buyerSnap.data()?.petsJson || '[]'));
          if (Array.isArray(parsed)) buyerPets = parsed;
        } catch {}
      } else {
        buyerPets = [...localBuyerWallet.ownedPets];
      }

      const newInstance: OwnedPetInstance = {
        instanceId: `mkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        petId: target.petId,
        acquiredAt: nowIso,
        source: 'market',
        giftedBy: resolvedSellerName,
      };
      acquiredPet = newInstance;

      const sellerCloudCoins = sellerSnap.exists()
        ? Math.max(0, Math.floor(Number(sellerSnap.data()?.coins || 0)))
        : 0;

      const nextListings = listings.filter((l) => l.listingId !== listingId);

      tx.set(
        standRef,
        {
          listingsJson: JSON.stringify(nextListings),
          updatedAt: nowIso,
        },
        { merge: true }
      );

      tx.set(
        buyerRef,
        {
          coins: effectiveBuyerCoins - target.price,
          petsJson: JSON.stringify([newInstance, ...buyerPets]),
          updatedAt: nowIso,
        },
        { merge: true }
      );

      tx.set(
        sellerRef,
        {
          coins: sellerCloudCoins + target.price,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    });

    if (boughtListing && acquiredPet) {
      applyMarketPurchaseLocally((boughtListing as MarketPetListing).price, acquiredPet);
      const def = getPetById((boughtListing as MarketPetListing).petId);
      return {
        ok: true,
        price: (boughtListing as MarketPetListing).price,
        petName: def?.name || 'Pet',
        sellerName: resolvedSellerName,
      };
    }
    return { ok: false, error: 'Purchase could not complete.' };
  } catch (err: any) {
    const info = handleFirestoreError(err, OperationType.WRITE, `market_stands/${sellerId}`);
    return {
      ok: false,
      error: err?.message || info.error || 'Could not complete pet purchase.',
    };
  }
}

export interface MarketPeerState {
  playerId: string;
  name: string;
  avatar: AvatarConfig;
  standIndex: number;
  equippedPetIds: string[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  faceRight: boolean;
  updatedAt: number;
}

export interface MarketSaleEvent {
  sellerId: string;
  buyerId: string;
  buyerName: string;
  petName: string;
  price: number;
}

export class MarketWsClient {
  private ws: WebSocket | null = null;
  private disposed = false;
  private reconnectTimer: number | null = null;
  private joinPayload: {
    playerId: string;
    name: string;
    avatar: AvatarConfig;
    standIndex: number;
    equippedPetIds: string[];
    x: number;
    y: number;
    faceRight: boolean;
  };
  private callbacks: {
    onState: (players: MarketPeerState[]) => void;
    onPeerJoin: (player: MarketPeerState) => void;
    onPeerPos: (player: MarketPeerState) => void;
    onPeerLeave: (playerId: string) => void;
    onSale: (sale: MarketSaleEvent) => void;
    onStatusChange?: (connected: boolean) => void;
  };

  constructor(
    joinPayload: MarketWsClient['joinPayload'],
    callbacks: MarketWsClient['callbacks']
  ) {
    this.joinPayload = joinPayload;
    this.callbacks = callbacks;
    this.connect();
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws/pet-market`;
  }

  private connect() {
    if (this.disposed) return;
    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        if (this.disposed) {
          ws.close();
          return;
        }
        this.callbacks.onStatusChange?.(true);
        ws.send(
          JSON.stringify({
            type: 'market_join',
            ...this.joinPayload,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data || ''));
          if (!msg || typeof msg.type !== 'string') return;
          if (msg.type === 'market_state' && Array.isArray(msg.players)) {
            this.callbacks.onState(msg.players);
          } else if (msg.type === 'market_peer_join' && msg.player) {
            this.callbacks.onPeerJoin(msg.player);
          } else if (msg.type === 'market_peer_pos' && msg.player) {
            this.callbacks.onPeerPos(msg.player);
          } else if (msg.type === 'market_peer_leave' && msg.playerId) {
            this.callbacks.onPeerLeave(String(msg.playerId));
          } else if (msg.type === 'market_sale') {
            this.callbacks.onSale({
              sellerId: String(msg.sellerId || ''),
              buyerId: String(msg.buyerId || ''),
              buyerName: String(msg.buyerName || 'Buyer'),
              petName: String(msg.petName || 'Pet'),
              price: Number(msg.price || 0),
            });
          }
        } catch {}
      };

      ws.onclose = () => {
        this.callbacks.onStatusChange?.(false);
        if (!this.disposed) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
        }
      };

      ws.onerror = () => {
        this.callbacks.onStatusChange?.(false);
      };
    } catch {
      this.callbacks.onStatusChange?.(false);
    }
  }

  sendPosition(pos: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    faceRight: boolean;
    standIndex: number;
    equippedPetIds: string[];
  }) {
    this.joinPayload = {
      ...this.joinPayload,
      ...pos,
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'market_pos',
          ...pos,
        })
      );
    }
  }

  notifySale(sellerId: string, buyerName: string, petName: string, price: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'market_sale_notify',
          sellerId,
          buyerName,
          petName,
          price,
        })
      );
    }
  }

  dispose() {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'market_leave' }));
        }
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}
