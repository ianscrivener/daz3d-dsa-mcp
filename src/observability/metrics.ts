export interface MetricsSnapshot {
  queuedRequests: number;
  completedRequests: number;
  failedRequests: number;
}

export class Metrics {
  private queuedRequests = 0;
  private completedRequests = 0;
  private failedRequests = 0;

  incrementQueued(): void {
    this.queuedRequests += 1;
  }

  incrementCompleted(): void {
    this.completedRequests += 1;
  }

  incrementFailed(): void {
    this.failedRequests += 1;
  }

  snapshot(): MetricsSnapshot {
    return {
      queuedRequests: this.queuedRequests,
      completedRequests: this.completedRequests,
      failedRequests: this.failedRequests,
    };
  }
}
