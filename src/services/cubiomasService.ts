import { getMyProfile, saveMyProfile } from './profileService';
import { getPetWallet, grantCubiomas2026Rewards, isCosmeticKeyUnlocked } from './petService';

const CUBIOMAS_2026_STORAGE_KEY = 'cag_cubiomas_2026_completed';

export function hasCompletedCubiomas2026(): boolean {
  try {
    if (localStorage.getItem(CUBIOMAS_2026_STORAGE_KEY) === '1') {
      return true;
    }
  } catch {}
  const profile = getMyProfile();
  if (profile.cubiomas2026Completed) {
    return true;
  }
  const wallet = getPetWallet();
  if (
    isCosmeticKeyUnlocked('hat', 'cubiomas2026', wallet) ||
    wallet.ownedPets.some((p) => p.petId === 'cubiomas_spirit')
  ) {
    return true;
  }
  return false;
}

export async function claimCubiomas2026Rewards(): Promise<{
  ok: boolean;
  alreadyCompleted: boolean;
}> {
  const alreadyCompleted = hasCompletedCubiomas2026();
  try {
    localStorage.setItem(CUBIOMAS_2026_STORAGE_KEY, '1');
  } catch {}

  try {
    await saveMyProfile({ cubiomas2026Completed: true });
  } catch {}

  await grantCubiomas2026Rewards();

  try {
    window.dispatchEvent(new CustomEvent('cag_cubiomas_update'));
  } catch {}

  return {
    ok: true,
    alreadyCompleted,
  };
}
