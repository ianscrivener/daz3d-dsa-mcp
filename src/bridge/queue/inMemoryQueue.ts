import type { BridgeCommand } from "../../domain/commands/types";

export class InMemoryQueue {
  private readonly queue: BridgeCommand[] = [];

  enqueue(command: BridgeCommand): void {
    this.queue.push(command);
  }

  dequeue(): BridgeCommand | undefined {
    return this.queue.shift();
  }

  size(): number {
    return this.queue.length;
  }
}
