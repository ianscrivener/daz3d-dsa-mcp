import { BridgeCoordinator } from "./bridge/coordinator";

export interface AppContext {
  bridgeCoordinator: BridgeCoordinator;
}

export function createAppContext(): AppContext {
  return {
    bridgeCoordinator: new BridgeCoordinator(),
  };
}
