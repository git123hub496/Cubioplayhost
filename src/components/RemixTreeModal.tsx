import React, { useEffect, useMemo, useState } from 'react';
import { GitFork, Heart, Play, RotateCw, User } from 'lucide-react';
import { GameMap } from '../types';
import { fetchMapById } from '../services/mapStorage';
import { sounds } from '../services/sound';
import { FullScreenGlassShell } from './FullScreenGlassShell';

interface RemixTreeModalProps {
  targetMap: GameMap;
  allMaps: GameMap[];
  onPlayMap: (map: GameMap) => void;
  onRemixMap?: (map: GameMap) => void;
  onClose: () => void;
}

interface TreeNodeEntry {
  id: string;
  title: string;
  authorName: string;
  map: GameMap | null;
  isMissingPlaceholder: boolean;
  children: TreeNodeEntry[];
}

export const RemixTreeModal: React.FC<RemixTreeModalProps> = ({
  targetMap,
  allMaps,
  onPlayMap,
  onRemixMap,
  onClose,
}) => {
  const [hydratedMaps, setHydratedMaps] = useState<Map<string, GameMap>>(() => {
    const initial = new Map<string, GameMap>();
    allMaps.forEach((m) => initial.set(m.id, m));
    initial.set(targetMap.id, targetMap);
    return initial;
  });
  const [missingAncestors, setMissingAncestors] = useState<
    Map<string, { id: string; title: string; authorName: string }>
  >(new Map());
  const [loadingAncestry, setLoadingAncestry] = useState(false);

  // Sync any updates to allMaps / targetMap into hydratedMaps
  useEffect(() => {
    setHydratedMaps((prev) => {
      const next = new Map<string, GameMap>(prev);
      allMaps.forEach((m) => next.set(m.id, m));
      next.set(targetMap.id, targetMap);
      return next;
    });
  }, [allMaps, targetMap]);

  // Walk upward from targetMap.remixedFrom?.id to fetch any missing ancestors from cloud/local
  useEffect(() => {
    let cancelled = false;
    const walkAncestors = async () => {
      const localPool = new Map<string, GameMap>();
      allMaps.forEach((m) => localPool.set(m.id, m));
      localPool.set(targetMap.id, targetMap);

      const missing = new Map<string, { id: string; title: string; authorName: string }>();
      const visited = new Set<string>([targetMap.id]);

      let cursor: GameMap | undefined = targetMap;
      let steps = 0;

      const needsFetch = (() => {
        let probe: GameMap | undefined = targetMap;
        let depth = 0;
        const seen = new Set<string>([targetMap.id]);
        while (probe?.remixedFrom?.id && depth < 16) {
          const parentId = probe.remixedFrom.id;
          if (seen.has(parentId)) break;
          seen.add(parentId);
          const found = localPool.get(parentId);
          if (!found) return true;
          probe = found;
          depth++;
        }
        return Boolean(targetMap.remixRootId && !localPool.has(targetMap.remixRootId));
      })();

      if (needsFetch) {
        setLoadingAncestry(true);
      }

      try {
        while (cursor?.remixedFrom?.id && steps < 16) {
          const parentRef: NonNullable<GameMap['remixedFrom']> = cursor.remixedFrom;
          if (visited.has(parentRef.id)) break;
          visited.add(parentRef.id);

          let parentMap: GameMap | null = localPool.get(parentRef.id) || null;
          if (!parentMap) {
            try {
              parentMap = await fetchMapById(parentRef.id);
            } catch {
              parentMap = null;
            }
          }

          if (parentMap) {
            localPool.set(parentMap.id, parentMap);
            cursor = parentMap;
          } else {
            missing.set(parentRef.id, {
              id: parentRef.id,
              title: parentRef.title || 'Unavailable Map',
              authorName: parentRef.authorName || 'Creator',
            });
            break;
          }
          steps++;
        }

        // Also try hydrating remixRootId if set and still not loaded
        if (targetMap.remixRootId && !localPool.has(targetMap.remixRootId) && !missing.has(targetMap.remixRootId)) {
          try {
            const rootMap = await fetchMapById(targetMap.remixRootId);
            if (rootMap) {
              localPool.set(rootMap.id, rootMap);
            }
          } catch {}
        }
      } finally {
        if (!cancelled) {
          setHydratedMaps(localPool);
          setMissingAncestors(missing);
          setLoadingAncestry(false);
        }
      }
    };

    walkAncestors();
    return () => {
      cancelled = true;
    };
  }, [targetMap, allMaps]);

  const { rootNode, totalNodes, maxDepth } = useMemo(() => {
    const pool = new Map<string, GameMap>(hydratedMaps);

    // Determine the root ID by walking upward from targetMap
    let rootId = targetMap.id;
    const walked = new Set<string>([targetMap.id]);
    let curr: GameMap | undefined = targetMap;
    let guard = 0;

    while (curr?.remixedFrom?.id && guard < 24) {
      const parentId = curr.remixedFrom.id;
      if (walked.has(parentId)) break;
      walked.add(parentId);
      rootId = parentId;
      const parentObj = pool.get(parentId);
      if (!parentObj) break;
      curr = parentObj;
      guard++;
    }

    if (!pool.has(rootId) && !missingAncestors.has(rootId) && targetMap.remixRootId) {
      if (pool.has(targetMap.remixRootId)) {
        rootId = targetMap.remixRootId;
      }
    }

    // Collect every map belonging to this remix lineage
    const lineageMaps = new Map<string, GameMap>();
    if (pool.has(rootId)) {
      lineageMaps.set(rootId, pool.get(rootId)!);
    }

    // Add all maps sharing remixRootId === rootId
    pool.forEach((m) => {
      if (m.id === rootId || m.remixRootId === rootId || m.id === targetMap.id) {
        lineageMaps.set(m.id, m);
      }
    });

    // Iteratively pull in any map whose ancestor is already in lineageMaps or missingAncestors
    let added = true;
    let expandGuard = 0;
    while (added && expandGuard < 24) {
      added = false;
      expandGuard++;
      pool.forEach((m) => {
        if (lineageMaps.has(m.id)) return;
        const parentId = m.remixedFrom?.id;
        if (parentId && (lineageMaps.has(parentId) || parentId === rootId || missingAncestors.has(parentId))) {
          lineageMaps.set(m.id, m);
          added = true;
        }
      });
    }

    // Also include all walked ancestors
    walked.forEach((id) => {
      const m = pool.get(id);
      if (m) lineageMaps.set(id, m);
    });

    // Build parent -> children map
    const childrenMap = new Map<string, TreeNodeEntry[]>();
    const nodeMap = new Map<string, TreeNodeEntry>();

    const getOrCreateNode = (id: string): TreeNodeEntry => {
      const existing = nodeMap.get(id);
      if (existing) return existing;

      const m = lineageMaps.get(id) || pool.get(id) || null;
      if (m) {
        const entry: TreeNodeEntry = {
          id: m.id,
          title: m.title,
          authorName: m.authorName || 'Creator',
          map: m,
          isMissingPlaceholder: false,
          children: [],
        };
        nodeMap.set(id, entry);
        return entry;
      }

      const missingMeta = missingAncestors.get(id);
      const entry: TreeNodeEntry = {
        id,
        title: missingMeta?.title || 'Original Map',
        authorName: missingMeta?.authorName || 'Creator',
        map: null,
        isMissingPlaceholder: true,
        children: [],
      };
      nodeMap.set(id, entry);
      return entry;
    };

    const ensureChildSlot = (parentId: string, childEntry: TreeNodeEntry) => {
      if (parentId === childEntry.id) return;
      const list = childrenMap.get(parentId) || [];
      if (!list.some((x) => x.id === childEntry.id)) {
        list.push(childEntry);
        childrenMap.set(parentId, list);
      }
    };

    // Ensure root node exists
    const root = getOrCreateNode(rootId);

    // Link every lineage map to its parent (or directly to root if direct parent missing)
    lineageMaps.forEach((m) => {
      if (m.id === rootId) return;
      const childEntry = getOrCreateNode(m.id);
      const directParentId = m.remixedFrom?.id;

      if (directParentId) {
        // Make sure missing direct parent node is created if it's the root or known missing
        if (!lineageMaps.has(directParentId) && !missingAncestors.has(directParentId) && directParentId !== rootId) {
          // If direct parent isn't available anywhere, attach under rootId unless it is rootId
          ensureChildSlot(rootId, childEntry);
        } else {
          getOrCreateNode(directParentId);
          ensureChildSlot(directParentId, childEntry);
        }
      } else {
        ensureChildSlot(rootId, childEntry);
      }
    });

    // Attach missing intermediate ancestors cleanly if any map points to them
    missingAncestors.forEach((_meta, missingId) => {
      if (missingId === rootId) return;
      const entry = getOrCreateNode(missingId);
      ensureChildSlot(rootId, entry);
    });

    // Sort children chronologically and compute depth stats with cycle guard
    const sortChildren = (a: TreeNodeEntry, b: TreeNodeEntry) => {
      const aTime = a.map?.createdAt ? new Date(a.map.createdAt).getTime() : 0;
      const bTime = b.map?.createdAt ? new Date(b.map.createdAt).getTime() : 0;
      return aTime - bTime;
    };

    let count = 0;
    let deepest = 0;
    const attached = new Set<string>();

    const assembleTree = (entry: TreeNodeEntry, depth: number) => {
      if (attached.has(entry.id)) return;
      attached.add(entry.id);
      count++;
      if (depth > deepest) deepest = depth;

      const rawChildren = (childrenMap.get(entry.id) || []).slice().sort(sortChildren);
      entry.children = rawChildren.filter((c) => !attached.has(c.id));
      entry.children.forEach((c) => assembleTree(c, depth + 1));
    };

    assembleTree(root, 0);

    return { rootNode: root, totalNodes: count, maxDepth: deepest };
  }, [hydratedMaps, missingAncestors, targetMap]);

  const renderNode = (node: TreeNodeEntry, depth: number, isLastChild: boolean) => {
    const isTarget = node.id === targetMap.id;
    const m = node.map;
    const genLabel = depth === 0 ? 'Original' : `Gen ${depth}`;

    return (
      <div key={node.id} className="relative">
        {/* Connector lines for non-root nodes */}
        {depth > 0 && (
          <>
            <div
              className="absolute -left-5 top-0 w-px bg-white/75 dark:bg-white/25"
              style={{ height: isLastChild ? '28px' : '100%' }}
            />
            <div className="absolute -left-5 top-7 w-5 h-px bg-white/75 dark:bg-white/25" />
          </>
        )}

        <div
          className={`rounded-3xl p-4 sm:p-5 backdrop-blur-2xl border transition shadow-lg mb-3 ${
            isTarget
              ? 'bg-white/75 dark:bg-white/[0.15] border-amber-400/80 ring-2 ring-amber-400/50 shadow-xl'
              : node.isMissingPlaceholder
              ? 'bg-white/40 dark:bg-white/[0.04] border-white/60 dark:border-white/15 opacity-80'
              : 'bg-white/60 hover:bg-white/75 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] border-white/85 dark:border-white/20'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border backdrop-blur-md ${
                    depth === 0
                      ? 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-200 border-indigo-400/45'
                      : 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-400/45'
                  }`}
                >
                  {genLabel}
                </span>

                {isTarget && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/50 text-[10px] font-black uppercase tracking-wider">
                    Viewing
                  </span>
                )}

                <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg backdrop-blur-md bg-white/60 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-white/75 dark:border-white/15">
                  {node.id}
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {node.title}
              </h3>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1 font-semibold">
                  <User className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  By {node.authorName}
                </span>

                {m ? (
                  <>
                    <span className="px-2 py-0.5 rounded-full bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {m.theme}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {m.difficulty}
                    </span>
                    <span className="tabular-nums text-[11px] font-semibold">
                      Plays: {m.playCount || 0}
                    </span>
                    <span className="flex items-center gap-1 tabular-nums text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                      <Heart className="w-3 h-3" />
                      {m.likesCount || 0}
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] italic text-slate-500 dark:text-slate-400">
                    Map removed or unavailable from cloud
                  </span>
                )}
              </div>
            </div>

            {m && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onClose();
                    onPlayMap(m);
                  }}
                  className="px-3.5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Play</span>
                </button>

                {onRemixMap && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onClose();
                      onRemixMap(m);
                    }}
                    className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-amber-500/20 dark:bg-white/10 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-white/85 dark:border-white/20 hover:border-amber-400/50 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <GitFork className="w-3.5 h-3.5" />
                    <span>Remix</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {node.children.length > 0 && (
          <div className="pl-7 sm:pl-9 relative">
            {node.children.map((child, idx) =>
              renderNode(child, depth + 1, idx === node.children.length - 1)
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <FullScreenGlassShell
      title="Remix Tree"
      subtitle={`Lineage for "${targetMap.title}"`}
      badge={`${totalNodes} ${totalNodes === 1 ? 'Map' : 'Maps'}`}
      icon={<GitFork className="w-5 h-5 text-amber-600 dark:text-amber-300" />}
      onBack={onClose}
      backLabel="Close"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Summary Glass Header Card */}
        <div className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/60 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl backdrop-blur-md bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300">
              <GitFork className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                Complete Remix Lineage
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Root original to all descendant branches ({maxDepth} {maxDepth === 1 ? 'generation' : 'generations'} deep)
              </div>
            </div>
          </div>

          {loadingAncestry && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <RotateCw className="w-3.5 h-3.5 animate-spin text-amber-500" />
              <span>Tracing ancestors...</span>
            </div>
          )}
        </div>

        {/* Recursive Tree View */}
        <div className="p-4 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.05] border border-white/80 dark:border-white/15 shadow-xl">
          {renderNode(rootNode, 0, true)}
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
