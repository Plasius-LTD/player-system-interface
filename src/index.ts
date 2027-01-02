export * from "./companion.js";
export * from "./companion-critical-cue.js";

export interface PackageDescriptor {
  readonly packageName: string;
  readonly featureFlagId: string;
  readonly envPrefix: string;
  readonly summary: string;
}

export type OverlayKeyboardPath = "sequential" | "direct-hotkey" | "read-only";

export interface OverlayAccessibilityContract {
  readonly keyboardPath: OverlayKeyboardPath;
  readonly focusRestorationTarget: "trigger" | "pane-heading" | "nearest-anchor";
  readonly liveRegionMode: "polite" | "assertive" | "off";
  readonly requiresAccessibleName: boolean;
}

export interface InterfaceFrameBudget {
  readonly targetFps: number;
  readonly maxFrameMs: number;
  readonly maxInteractivePanelsPerFrame: number;
}

export type OverlayHostKind =
  | "dom-overlay"
  | "native-overlay"
  | "headless-snapshot";

export type OverlayAdapterCapability =
  | "focus-restoration"
  | "live-region"
  | "anchor-registry";

export interface OverlayHostAdapterContract {
  readonly supportedHosts: readonly OverlayHostKind[];
  readonly requiredCapabilities: readonly OverlayAdapterCapability[];
  readonly forbiddenAssumptions: readonly string[];
}

export interface OverlayCompositionScaleContract {
  readonly maxWorldPanels: number;
  readonly maxFocusPanes: number;
  readonly maxAlertMarkers: number;
  readonly maxInteractivePanelsPerFrame: number;
}

export interface PlayerSystemInterfaceContract {
  readonly featureFlagId: string;
  readonly accessibility: OverlayAccessibilityContract;
  readonly frameBudget: InterfaceFrameBudget;
}

export interface PlayerSystemInterfacePortabilityContract {
  readonly featureFlagId: string;
  readonly hostAdapters: OverlayHostAdapterContract;
  readonly compositionScale: OverlayCompositionScaleContract;
}

export interface PlayerSystemInterfaceContractInput {
  readonly featureFlagId?: string;
  readonly accessibility?: Partial<OverlayAccessibilityContract>;
  readonly frameBudget?: Partial<InterfaceFrameBudget>;
}

export interface PlayerSystemInterfacePortabilityContractInput {
  readonly featureFlagId?: string;
  readonly hostAdapters?: Partial<OverlayHostAdapterContract>;
  readonly compositionScale?: Partial<OverlayCompositionScaleContract>;
}

export type PlayerSystemInterfaceMode = "ambient" | "focused" | "combat-safe";

export type PlayerSystemPaneId =
  | "identity"
  | "missions"
  | "guild-quests"
  | "logs"
  | "mcc"
  | "tutorial"
  | "points-store";

export type InterfaceShellOwner = "player-system" | "party-system";
export type InterfaceShellSurfaceKind =
  | "world-panel"
  | "focus-pane"
  | "target-popup"
  | "alert-marker"
  | "identity-overlay";
export type InterfaceCombatBehavior = "persist" | "reduce" | "suspend";

export type IdentityProjectionRelation =
  | "self"
  | "allied"
  | "neutral"
  | "unknown"
  | "unfriendly";
export type IdentityProjectionInvocation =
  | "self-state"
  | "identity-sweep"
  | "spell-targeting";
export type IdentityProjectionReadConfidence =
  | "complete"
  | "partial"
  | "fuzzy"
  | "withheld";
export type IdentityProjectionPresentation = "full" | "condensed";
export type IdentityProjectionFact =
  | "display-name"
  | "relation"
  | "health-band"
  | "status-summary"
  | "threat-band"
  | "targeting-affordance";

export interface IdentityStatusOverlayBaseDefinition {
  readonly overlayId: string;
  readonly surfaceId: string;
  readonly readConfidence: IdentityProjectionReadConfidence;
  readonly perceivableFacts: readonly IdentityProjectionFact[];
  readonly readableFacts: readonly IdentityProjectionFact[];
  readonly presentation: IdentityProjectionPresentation;
}

export interface IdentitySelfStateOverlayDefinition
  extends IdentityStatusOverlayBaseDefinition {
  readonly targetKind: "self";
  readonly relation: "self";
  readonly invocation: "self-state";
  readonly requiresLineOfSight: false;
  readonly targetId?: never;
}

export interface IdentityTargetProjectionOverlayDefinition
  extends IdentityStatusOverlayBaseDefinition {
  readonly targetKind: "external";
  readonly targetId: string;
  readonly relation: Exclude<IdentityProjectionRelation, "self">;
  readonly invocation: Exclude<IdentityProjectionInvocation, "self-state">;
  readonly requiresLineOfSight: true;
}

export type IdentityStatusOverlayDefinition =
  | IdentitySelfStateOverlayDefinition
  | IdentityTargetProjectionOverlayDefinition;

export interface InterfaceShellSurfaceDefinition {
  readonly surfaceId: string;
  readonly owner: InterfaceShellOwner;
  readonly kind: InterfaceShellSurfaceKind;
  readonly anchorId: string;
  readonly interactive: boolean;
  readonly priority: number;
  readonly combatBehavior: InterfaceCombatBehavior;
}

export interface FocusPaneShellDefinition {
  readonly panelId: string;
  readonly owner: InterfaceShellOwner;
  readonly pane: PlayerSystemPaneId;
  readonly anchorId: string;
  readonly heading: string;
  readonly interactive: boolean;
  readonly combatBehavior: InterfaceCombatBehavior;
}

export interface LineOfSightTargetPopupDefinition {
  readonly popupId: string;
  readonly owner: InterfaceShellOwner;
  readonly anchorId: string;
  readonly targetId: string;
  readonly summary: string;
  readonly requiresLineOfSight: boolean;
  readonly actionLabel?: string;
}

export interface ReducedCombatOverlayPolicy {
  readonly featureFlagId: string;
  readonly mode: "combat-safe";
  readonly retainedSurfaceKinds: readonly InterfaceShellSurfaceKind[];
  readonly maxInteractiveSurfaces: number;
}

export interface InterfaceShellDefinition {
  readonly featureFlagId: string;
  readonly surfaces: readonly InterfaceShellSurfaceDefinition[];
  readonly focusPane?: FocusPaneShellDefinition;
  readonly targetPopups: readonly LineOfSightTargetPopupDefinition[];
  readonly identityOverlays: readonly IdentityStatusOverlayDefinition[];
  readonly paneHosts: readonly ThreeDPaneHostDefinition[];
  readonly ambientAlerts: readonly LocalizedAmbientAlertDefinition[];
  readonly reducedCombat: ReducedCombatOverlayPolicy;
}

export interface InterfaceShellDefinitionInput {
  readonly featureFlagId?: string;
  readonly surfaces?: readonly InterfaceShellSurfaceDefinition[];
  readonly focusPane?: FocusPaneShellDefinition;
  readonly targetPopups?: readonly LineOfSightTargetPopupDefinition[];
  readonly identityOverlays?: readonly IdentityStatusOverlayDefinition[];
  readonly paneHosts?: readonly ThreeDPaneHostDefinition[];
  readonly ambientAlerts?: readonly LocalizedAmbientAlertDefinition[];
  readonly reducedCombat?: Partial<ReducedCombatOverlayPolicy>;
}

export type InterfaceFocusShiftReason =
  | "keyboard"
  | "direct-hotkey"
  | "restore"
  | "system";

export interface InterfaceFocusShift {
  readonly fromSurfaceId?: string;
  readonly toSurfaceId: string;
  readonly reason: InterfaceFocusShiftReason;
}

export interface InterfaceShellStateDefinition {
  readonly featureFlagId: string;
  readonly mode: PlayerSystemInterfaceMode;
  readonly focusedSurfaceId?: string;
  readonly visibleSurfaceIds: readonly string[];
  readonly focusShift?: InterfaceFocusShift;
}

export interface InterfaceShellStateInput {
  readonly mode: PlayerSystemInterfaceMode;
  readonly focusedSurfaceId?: string;
}

export interface ThreeDPaneHostDefinition {
  readonly hostId: string;
  readonly owner: InterfaceShellOwner;
  readonly pane: PlayerSystemPaneId;
  readonly surfaceId: string;
  readonly anchorId: string;
  readonly supportedHosts: readonly OverlayHostKind[];
}

export type AmbientAlertSeverity = "info" | "warning" | "danger";

export interface LocalizedAmbientAlertDefinition {
  readonly alertId: string;
  readonly owner: InterfaceShellOwner;
  readonly severity: AmbientAlertSeverity;
  readonly anchorId: string;
  readonly messageKey: string;
  readonly localizedMessages: Readonly<Record<string, string>>;
  readonly liveRegionMode: "polite" | "assertive";
}

export interface WorldSpacePanelDefinition {
  readonly panelId: string;
  readonly pane: PlayerSystemPaneId;
  readonly anchorId: string;
  readonly interactive: boolean;
  readonly accessibilityLabel?: string;
  readonly focusOrder?: number;
}

export interface OverlayAlertMarker {
  readonly markerId: string;
  readonly severity: AmbientAlertSeverity;
  readonly anchorId: string;
}

export interface WorldSpaceCompositionSample {
  readonly panelCount: number;
  readonly focusPaneCount: number;
  readonly alertMarkerCount: number;
  readonly interactivePanelCount: number;
}

export interface InterfaceContractAssessment {
  readonly accepted: boolean;
  readonly violations: readonly string[];
}

export const PLAYER_SYSTEM_INTERFACE_PACKAGE = "@plasius/player-system-interface";
export const PLAYER_SYSTEM_INTERFACE_ENV_PREFIX = "PLAYER_SYSTEM_INTERFACE";
export const PLAYER_SYSTEM_INTERFACE_FEATURE_FLAG_ID =
  "harmony.player-system.interface.enabled";
export const PLAYER_SYSTEM_PACKAGES_FEATURE_FLAG_ID =
  PLAYER_SYSTEM_INTERFACE_FEATURE_FLAG_ID;
export const PLAYER_SYSTEM_RUNTIME_NFR_FEATURE_FLAG_ID =
  PLAYER_SYSTEM_INTERFACE_FEATURE_FLAG_ID;
export const PLAYER_SYSTEM_RUNTIME_PORTABILITY_FEATURE_FLAG_ID =
  PLAYER_SYSTEM_INTERFACE_FEATURE_FLAG_ID;
export const PLAYER_SYSTEM_IDENTITY_FEATURE_FLAG_ID =
  "harmony.player-system.identity.enabled";

export const packageDescriptor: PackageDescriptor = Object.freeze({
  packageName: PLAYER_SYSTEM_INTERFACE_PACKAGE,
  featureFlagId: PLAYER_SYSTEM_PACKAGES_FEATURE_FLAG_ID,
  envPrefix: PLAYER_SYSTEM_INTERFACE_ENV_PREFIX,
  summary:
    "World-space Player System overlays, focus panes, and target-surface contracts for Plasius game experiences.",
});

export const defaultPlayerSystemInterfaceContract: PlayerSystemInterfaceContract =
  Object.freeze({
    featureFlagId: PLAYER_SYSTEM_RUNTIME_NFR_FEATURE_FLAG_ID,
    accessibility: Object.freeze({
      keyboardPath: "sequential",
      focusRestorationTarget: "trigger",
      liveRegionMode: "polite",
      requiresAccessibleName: true,
    }),
    frameBudget: Object.freeze({
      targetFps: 60,
      maxFrameMs: 16,
      maxInteractivePanelsPerFrame: 2,
    }),
  });

export const defaultPlayerSystemInterfacePortabilityContract: PlayerSystemInterfacePortabilityContract =
  Object.freeze({
    featureFlagId: PLAYER_SYSTEM_RUNTIME_PORTABILITY_FEATURE_FLAG_ID,
    hostAdapters: Object.freeze({
      supportedHosts: Object.freeze([
        "dom-overlay",
        "native-overlay",
        "headless-snapshot",
      ] satisfies OverlayHostKind[]),
      requiredCapabilities: Object.freeze([
        "focus-restoration",
        "live-region",
        "anchor-registry",
      ] satisfies OverlayAdapterCapability[]),
      forbiddenAssumptions: Object.freeze([
        "window-global",
        "single-pane-layout",
        "absolute-scene-coordinates",
      ]),
    }),
    compositionScale: Object.freeze({
      maxWorldPanels: 6,
      maxFocusPanes: 3,
      maxAlertMarkers: 8,
      maxInteractivePanelsPerFrame: 2,
    }),
  });

export const defaultReducedCombatOverlayPolicy: ReducedCombatOverlayPolicy =
  Object.freeze({
    featureFlagId: PLAYER_SYSTEM_INTERFACE_FEATURE_FLAG_ID,
    mode: "combat-safe",
    retainedSurfaceKinds: Object.freeze([
      "alert-marker",
      "target-popup",
      "focus-pane",
      "identity-overlay",
    ] satisfies InterfaceShellSurfaceKind[]),
    maxInteractiveSurfaces: 1,
  });

export function isPlayerSystemInterfaceMode(
  value: string
): value is PlayerSystemInterfaceMode {
  return value === "ambient" || value === "focused" || value === "combat-safe";
}

export function createWorldSpacePanelDefinition(
  input: WorldSpacePanelDefinition
): WorldSpacePanelDefinition {
  return Object.freeze({ ...input });
}

export function createPlayerSystemInterfaceContract(
  input: PlayerSystemInterfaceContractInput = {}
): PlayerSystemInterfaceContract {
  return Object.freeze({
    featureFlagId:
      input.featureFlagId ?? defaultPlayerSystemInterfaceContract.featureFlagId,
    accessibility: Object.freeze({
      ...defaultPlayerSystemInterfaceContract.accessibility,
      ...input.accessibility,
    }),
    frameBudget: Object.freeze({
      ...defaultPlayerSystemInterfaceContract.frameBudget,
      ...input.frameBudget,
    }),
  });
}

export function createPlayerSystemInterfacePortabilityContract(
  input: PlayerSystemInterfacePortabilityContractInput = {}
): PlayerSystemInterfacePortabilityContract {
  return Object.freeze({
    featureFlagId:
      input.featureFlagId ??
      defaultPlayerSystemInterfacePortabilityContract.featureFlagId,
    hostAdapters: Object.freeze({
      ...defaultPlayerSystemInterfacePortabilityContract.hostAdapters,
      ...input.hostAdapters,
      supportedHosts: Object.freeze([
        ...(input.hostAdapters?.supportedHosts ??
          defaultPlayerSystemInterfacePortabilityContract.hostAdapters
            .supportedHosts),
      ]),
      requiredCapabilities: Object.freeze([
        ...(input.hostAdapters?.requiredCapabilities ??
          defaultPlayerSystemInterfacePortabilityContract.hostAdapters
            .requiredCapabilities),
      ]),
      forbiddenAssumptions: Object.freeze([
        ...(input.hostAdapters?.forbiddenAssumptions ??
          defaultPlayerSystemInterfacePortabilityContract.hostAdapters
            .forbiddenAssumptions),
      ]),
    }),
    compositionScale: Object.freeze({
      ...defaultPlayerSystemInterfacePortabilityContract.compositionScale,
      ...input.compositionScale,
    }),
  });
}

export function createInterfaceShellSurfaceDefinition(
  input: InterfaceShellSurfaceDefinition
): InterfaceShellSurfaceDefinition {
  return Object.freeze({ ...input });
}

export function createFocusPaneShellDefinition(
  input: FocusPaneShellDefinition
): FocusPaneShellDefinition {
  return Object.freeze({ ...input });
}

export function createLineOfSightTargetPopupDefinition(
  input: LineOfSightTargetPopupDefinition
): LineOfSightTargetPopupDefinition {
  return Object.freeze({ ...input });
}

export function createIdentityStatusOverlayDefinition(
  input: IdentityStatusOverlayDefinition
): IdentityStatusOverlayDefinition {
  return Object.freeze({
    ...input,
    perceivableFacts: Object.freeze([...input.perceivableFacts]),
    readableFacts: Object.freeze([...input.readableFacts]),
  });
}

export function createThreeDPaneHostDefinition(
  input: ThreeDPaneHostDefinition
): ThreeDPaneHostDefinition {
  return Object.freeze({
    ...input,
    supportedHosts: Object.freeze([...input.supportedHosts]),
  });
}

export function createLocalizedAmbientAlertDefinition(
  input: LocalizedAmbientAlertDefinition
): LocalizedAmbientAlertDefinition {
  return Object.freeze({
    ...input,
    localizedMessages: Object.freeze({ ...input.localizedMessages }),
  });
}

export function createInterfaceShellDefinition(
  input: InterfaceShellDefinitionInput = {}
): InterfaceShellDefinition {
  return Object.freeze({
    featureFlagId: input.featureFlagId ?? PLAYER_SYSTEM_INTERFACE_FEATURE_FLAG_ID,
    surfaces: Object.freeze([...(input.surfaces ?? [])]),
    focusPane: input.focusPane ? Object.freeze({ ...input.focusPane }) : undefined,
    targetPopups: Object.freeze([...(input.targetPopups ?? [])]),
    identityOverlays: Object.freeze([...(input.identityOverlays ?? [])]),
    paneHosts: Object.freeze([...(input.paneHosts ?? [])]),
    ambientAlerts: Object.freeze([...(input.ambientAlerts ?? [])]),
    reducedCombat: Object.freeze({
      ...defaultReducedCombatOverlayPolicy,
      ...input.reducedCombat,
      retainedSurfaceKinds: Object.freeze([
        ...(input.reducedCombat?.retainedSurfaceKinds ??
          defaultReducedCombatOverlayPolicy.retainedSurfaceKinds),
      ]),
    }),
  });
}

export function createInterfaceShellState(
  shell: InterfaceShellDefinition,
  input: InterfaceShellStateInput
): InterfaceShellStateDefinition {
  const retainedSurfaceKinds = new Set(
    shell.reducedCombat.retainedSurfaceKinds
  );
  const visibleSurfaceIds = shell.surfaces
    .filter(
      (surface) =>
        input.mode !== "combat-safe" ||
        (surface.combatBehavior !== "suspend" &&
          retainedSurfaceKinds.has(surface.kind))
    )
    .map((surface) => surface.surfaceId);

  if (
    input.focusedSurfaceId &&
    !visibleSurfaceIds.includes(input.focusedSurfaceId)
  ) {
    throw new RangeError(
      `Focused surface '${input.focusedSurfaceId}' is not visible in ${input.mode} mode`
    );
  }

  return Object.freeze({
    featureFlagId: shell.featureFlagId,
    mode: input.mode,
    focusedSurfaceId:
      input.mode === "focused" ? input.focusedSurfaceId : undefined,
    visibleSurfaceIds: Object.freeze(visibleSurfaceIds),
  });
}

export function applyInterfaceShellFocusShift(
  state: InterfaceShellStateDefinition,
  focusShift: InterfaceFocusShift
): InterfaceShellStateDefinition {
  if (!state.visibleSurfaceIds.includes(focusShift.toSurfaceId)) {
    throw new RangeError(
      `Focused surface '${focusShift.toSurfaceId}' is not visible in ${state.mode} mode`
    );
  }

  return Object.freeze({
    ...state,
    mode: "focused",
    focusedSurfaceId: focusShift.toSurfaceId,
    focusShift: Object.freeze({ ...focusShift }),
  });
}

export function resolveLocalizedAmbientAlertMessage(
  alert: LocalizedAmbientAlertDefinition,
  locale: string,
  fallbackLocale = "en-GB"
): string | undefined {
  return alert.localizedMessages[locale] ?? alert.localizedMessages[fallbackLocale];
}

export function assessIdentityStatusOverlayDefinition(
  overlay: IdentityStatusOverlayDefinition
): InterfaceContractAssessment {
  const violations: string[] = [];
  const perceivableFacts = new Set(overlay.perceivableFacts);

  if (overlay.readableFacts.some((fact) => !perceivableFacts.has(fact))) {
    violations.push("readableFacts");
  }

  if (overlay.readConfidence === "withheld" && overlay.readableFacts.length > 0) {
    violations.push("withheldRead");
  }

  if (overlay.targetKind === "self") {
    if (overlay.relation !== "self") {
      violations.push("selfRelation");
    }
    if (overlay.invocation !== "self-state") {
      violations.push("selfInvocation");
    }
    if (overlay.requiresLineOfSight) {
      violations.push("selfLineOfSight");
    }
  } else {
    if (overlay.targetId.length === 0) {
      violations.push("targetId");
    }
    if (!overlay.requiresLineOfSight) {
      violations.push("lineOfSight");
    }
  }

  return Object.freeze({
    accepted: violations.length === 0,
    violations: Object.freeze(violations),
  });
}

export function assessPlayerSystemInterfaceComposition(
  sample: WorldSpaceCompositionSample,
  contract: PlayerSystemInterfacePortabilityContract = defaultPlayerSystemInterfacePortabilityContract
): InterfaceContractAssessment {
  const violations: string[] = [];

  if (sample.panelCount > contract.compositionScale.maxWorldPanels) {
    violations.push("panelCount");
  }

  if (sample.focusPaneCount > contract.compositionScale.maxFocusPanes) {
    violations.push("focusPaneCount");
  }

  if (sample.alertMarkerCount > contract.compositionScale.maxAlertMarkers) {
    violations.push("alertMarkerCount");
  }

  if (
    sample.interactivePanelCount >
    contract.compositionScale.maxInteractivePanelsPerFrame
  ) {
    violations.push("interactivePanelCount");
  }

  return Object.freeze({
    accepted: violations.length === 0,
    violations: Object.freeze(violations),
  });
}

export function assessInterfaceShellDefinition(
  shell: InterfaceShellDefinition
): InterfaceContractAssessment {
  const violations: string[] = [];
  const ownerSet = new Set(shell.surfaces.map((surface) => surface.owner));
  const retainedSurfaceKinds = new Set(shell.reducedCombat.retainedSurfaceKinds);
  const interactiveSurfaceCount = shell.surfaces.filter(
    (surface) => surface.interactive && retainedSurfaceKinds.has(surface.kind)
  ).length;
  const focusPane = shell.focusPane;

  if (shell.surfaces.length === 0) {
    violations.push("surfaces");
  }

  if (focusPane && !ownerSet.has(focusPane.owner)) {
    violations.push("focusPaneOwner");
  }

  if (focusPane) {
    const matchingSurface = shell.surfaces.find(
      (surface) =>
        surface.kind === "focus-pane" &&
        surface.anchorId === focusPane.anchorId &&
        surface.owner === focusPane.owner
    );
    if (!matchingSurface) {
      violations.push("focusPaneSurface");
    }
  }

  if (
    interactiveSurfaceCount > shell.reducedCombat.maxInteractiveSurfaces
  ) {
    violations.push("interactiveSurfaceCount");
  }

  for (const popup of shell.targetPopups) {
    if (popup.requiresLineOfSight && popup.anchorId.length === 0) {
      violations.push(`popup:${popup.popupId}`);
    }
  }

  for (const overlay of shell.identityOverlays) {
    const identityAssessment = assessIdentityStatusOverlayDefinition(overlay);
    for (const violation of identityAssessment.violations) {
      violations.push(`identityOverlay:${overlay.overlayId}:${violation}`);
    }

    const matchingSurface = shell.surfaces.find(
      (surface) =>
        surface.surfaceId === overlay.surfaceId &&
        surface.kind === "identity-overlay"
    );
    if (!matchingSurface) {
      violations.push(`identityOverlaySurface:${overlay.overlayId}`);
    }
  }

  for (const paneHost of shell.paneHosts) {
    const matchingSurface = shell.surfaces.find(
      (surface) =>
        surface.surfaceId === paneHost.surfaceId &&
        surface.owner === paneHost.owner &&
        surface.anchorId === paneHost.anchorId
    );
    if (!matchingSurface) {
      violations.push(`paneHost:${paneHost.hostId}`);
    }
  }

  for (const alert of shell.ambientAlerts) {
    if (Object.keys(alert.localizedMessages).length === 0) {
      violations.push(`alert:${alert.alertId}`);
    }
  }

  if (
    ownerSet.has("player-system") &&
    ownerSet.has("party-system") &&
    shell.reducedCombat.retainedSurfaceKinds.length === 0
  ) {
    violations.push("reducedCombat");
  }

  return Object.freeze({
    accepted: violations.length === 0,
    violations: Object.freeze(violations),
  });
}
export * from "./spatial-focus.js";

export * from "./spatial-voice-intent.js";
