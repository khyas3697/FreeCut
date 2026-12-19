import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { GeoTagLocation, RecentExport } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const MAX_ID_LEN = 128;
const MAX_FILENAME_LEN = 180;
const MAX_META_LEN = 40;
const MAX_FILTER_NAME_LEN = 40;
const MAX_GEO_LABEL_LEN = 60;
const MAX_GEO_PLACE_ID_LEN = 200;
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, MAX_ID_LEN);
  return cleaned && ID_PATTERN.test(cleaned) ? cleaned : `exp_${Date.now()}`;
}

export interface SyncedExportDoc {
  id: string;
  filename: string;
  kind: 'image' | 'video';
  beforeBytes: number;
  afterBytes: number;
  beforeMeta: string;
  afterMeta: string;
  filterName: string;
  filterIntensity: number;
  driveFileId?: string;
  geoLat?: number;
  geoLng?: number;
  geoLabel?: string;
  geoPlaceId?: string;
}

/** Loads bounded cloud export metadata belonging strictly to the signed-in user. */
export async function listCloudExports(uid: string): Promise<SyncedExportDoc[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const colPath = `users/${uid}/exports`;
  try {
    const q = query(
      collection(db, colPath),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        filename: String(data.filename ?? ''),
        kind: data.kind === 'video' ? 'video' : 'image',
        beforeBytes: Number(data.beforeBytes ?? 0),
        afterBytes: Number(data.afterBytes ?? 0),
        beforeMeta: String(data.beforeMeta ?? ''),
        afterMeta: String(data.afterMeta ?? ''),
        filterName: String(data.filterName ?? 'Original'),
        filterIntensity: Number(data.filterIntensity ?? 100),
        driveFileId: typeof data.driveFileId === 'string' ? data.driveFileId : undefined,
        geoLat: typeof data.geoLat === 'number' ? data.geoLat : undefined,
        geoLng: typeof data.geoLng === 'number' ? data.geoLng : undefined,
        geoLabel: typeof data.geoLabel === 'string' ? data.geoLabel : undefined,
        geoPlaceId: typeof data.geoPlaceId === 'string' ? data.geoPlaceId : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

/** Creates a sanitized export metadata record adhering strictly to firebase-blueprint.json. */
export async function saveCloudExport(
  uid: string,
  item: RecentExport,
  driveFileId?: string
): Promise<string> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in with Google to sync exports to the cloud.');
  }
  const safeId = sanitizeId(item.id);
  const path = `users/${uid}/exports/${safeId}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    filename: item.filename.trim().slice(0, MAX_FILENAME_LEN) || 'export',
    kind: item.kind === 'video' ? 'video' : 'image',
    beforeBytes: Math.max(0, Math.round(item.beforeBytes || 0)),
    afterBytes: Math.max(0, Math.round(item.afterBytes || 0)),
    beforeMeta: (item.beforeMeta || '—').slice(0, MAX_META_LEN),
    afterMeta: (item.afterMeta || '—').slice(0, MAX_META_LEN),
    filterName: (item.filterName || 'Original').slice(0, MAX_FILTER_NAME_LEN),
    filterIntensity: Math.max(0, Math.min(100, Math.round(item.filterIntensity ?? 100))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (driveFileId) {
    payload.driveFileId = driveFileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_ID_LEN);
  }
  if (item.geoTag) {
    payload.geoLat = Math.max(-90, Math.min(90, item.geoTag.lat));
    payload.geoLng = Math.max(-180, Math.min(180, item.geoTag.lng));
    payload.geoLabel = item.geoTag.label.trim().slice(0, MAX_GEO_LABEL_LEN);
    if (item.geoTag.placeId) {
      payload.geoPlaceId = item.geoTag.placeId.slice(0, MAX_GEO_PLACE_ID_LEN);
    }
  }

  try {
    await setDoc(doc(db, 'users', uid, 'exports', safeId), payload);
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudExportGeoTag(
  uid: string,
  exportId: string,
  geoTag: GeoTagLocation
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeId(exportId);
  const path = `users/${uid}/exports/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'exports', safeId), {
      geoLat: Math.max(-90, Math.min(90, geoTag.lat)),
      geoLng: Math.max(-180, Math.min(180, geoTag.lng)),
      geoLabel: geoTag.label.trim().slice(0, MAX_GEO_LABEL_LEN),
      geoPlaceId: (geoTag.placeId ?? '').slice(0, MAX_GEO_PLACE_ID_LEN),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudExport(uid: string, exportId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeId(exportId);
  const path = `users/${uid}/exports/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'exports', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserThemePreference(
  uid: string,
  theme: 'dark' | 'light'
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}/private/preferences`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'preferences'),
      {
        ownerId: uid,
        theme,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
