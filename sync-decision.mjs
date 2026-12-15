// Pure sync decision module: no network access or personal data. Decisions never mutate data.
export function decideSync(s) {
  if (!s.online) return 'offline';
  if (!s.remoteKnown || !s.localHash) return 'stop';
  const {localHash, remoteHash, remoteRevision, baseline, localHasData}=s;
  if (remoteRevision===null) return baseline?.revision ? 'missing-remote' : 'confirm-first-upload';
  if (!remoteRevision || !remoteHash) return 'stop';
  if (localHash===remoteHash) return 'mark-synced';
  if (!baseline?.revision || !baseline?.hash) return localHasData ? 'conflict' : 'confirm-first-restore';
  if (baseline.revision===remoteRevision && baseline.hash!==remoteHash) return 'inconsistent-remote';
  const localChanged=localHash!==baseline.hash, remoteChanged=remoteHash!==baseline.hash;
  if (localChanged && remoteChanged) return 'conflict';
  if (localChanged) return 'upload-conditional';
  if (remoteChanged) return 'restore-clean';
  return 'mark-synced';
}
