function expandWeightedItems(items) {
  const expanded = [];
  for (const item of items) {
    const count = Math.max(1, Math.min(10, Math.round(Number(item.weight) || 1)));
    for (let i = 0; i < count; i += 1) {
      expanded.push(item);
    }
  }
  return expanded;
}

function reduceAdjacentRepeats(bag, lastPickedId) {
  if (bag.length <= 1) return bag;
  if (lastPickedId && bag[0].id === lastPickedId) {
    const swapIdx = bag.findIndex((item) => item.id !== lastPickedId);
    if (swapIdx > 0) {
      [bag[0], bag[swapIdx]] = [bag[swapIdx], bag[0]];
    }
  }
  for (let i = 1; i < bag.length; i += 1) {
    if (bag[i].id === bag[i - 1].id) {
      const swapIdx = bag.findIndex((item, idx) => idx > i && item.id !== bag[i].id);
      if (swapIdx > i) {
        [bag[i], bag[swapIdx]] = [bag[swapIdx], bag[i]];
      }
    }
  }
  return bag;
}

export function createShuffleBag(items, lastPickedId = null, rng = Math.random) {
  const bag = expandWeightedItems(items);
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return reduceAdjacentRepeats(bag, lastPickedId);
}

export class MessageScheduler {
  constructor(profile = null, rng = Math.random) {
    this.rng = rng;
    this.spawnCount = 0;
    this.randomize = false;
    this.allEnabled = [];
    this.poolItems = [];
    this.cadenceItems = [];
    this.bag = [];
    this.dueQueue = [];
    this.lastPoolId = null;
    this.fallbackIndex = 0;

    if (profile) {
      this.configure(profile);
    }
  }

  configure(profile) {
    const enabled = (profile?.messages || []).filter(
      (msg) => msg.enabled && msg.text.trim().length > 0,
    );
    this.randomize = Boolean(profile?.randomizeMessages);
    this.allEnabled = enabled;
    this.cadenceItems = enabled.filter((msg) => msg.cadenceEvery >= 2);
    this.poolItems = enabled.filter((msg) => !msg.cadenceEvery || msg.cadenceEvery < 2);
    this.spawnCount = 0;
    this.bag = [];
    this.dueQueue = [];
    this.fallbackIndex = 0;
  }

  hasMessages() {
    return this.allEnabled.length > 0;
  }

  _enqueueDueCadence(slotNumber) {
    for (const item of this.cadenceItems) {
      if (slotNumber % item.cadenceEvery === 0) {
        const alreadyQueued = this.dueQueue.some((q) => q.id === item.id);
        if (!alreadyQueued) {
          this.dueQueue.push(item);
        }
      }
    }
  }

  _nextFromPool() {
    if (this.poolItems.length === 0) {
      const item = this.allEnabled[this.fallbackIndex % this.allEnabled.length];
      this.fallbackIndex += 1;
      return item;
    }
    if (this.bag.length === 0) {
      this.bag = this.randomize
        ? createShuffleBag(this.poolItems, this.lastPoolId, this.rng)
        : [...this.poolItems];
    }
    const picked = this.bag.shift();
    this.lastPoolId = picked.id;
    return picked;
  }

  nextMessage() {
    if (!this.hasMessages()) {
      return null;
    }
    this.spawnCount += 1;
    this._enqueueDueCadence(this.spawnCount);
    if (this.dueQueue.length > 0) {
      return this.dueQueue.shift();
    }
    return this._nextFromPool();
  }
}
