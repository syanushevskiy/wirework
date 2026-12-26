/** @wirework/engine — the framework-free widget engine (README.md). Building blocks stay module-internal; tests import them from their modules. */
export { createRegistry } from "./registry";
export type { WidgetRegistry } from "./registry";
export { createContracts } from "./contracts";
export type { ContractRegistry } from "./contracts";
export { createActions } from "./actions";
export type { ActionRegistry } from "./actions";
export {
  STANDARD_PREDICATES,
  createPredicates,
  holds,
  literalText,
  parsedExpression,
  testText,
  whenPaths,
  whenProblems,
  whenText,
} from "./predicates";
export type { PredicateRegistry } from "./predicates";
export { STANDARD_APPEARANCES, appearanceProblems, createAppearances } from "./appearances";
export type { AppearanceRegistry } from "./appearances";
export type { ConditionNode, ParsedExpression } from "./expressions";
export { createLayoutEngines, resolveTemplate } from "./layout-engines";
export type { LayoutEngineRegistry, TemplateResolution } from "./layout-engines";
export { layoutEngineProblems } from "./layout-engine-checks";
export { resolveCells, resolvePage, shownLayers, shownView, widgetTemplates } from "./resolve";
export type { CellProblem, ResolvedCell, ResolvedCellOk, ResolvedPage, ResolveInput, ResolveLayers } from "./resolve";
export { foldViewCells, overlayLayers, viewLayers } from "./layers";
export type { Overlays } from "./layers";
export {
  MAX_LAYOUT_DEPTH,
  cellsWithin,
  chainSteps,
  innerCellKey,
  innerOverlay,
  innerOverlays,
  innerOverlaysAt,
  layoutChain,
  layoutPathAt,
  layoutsOf,
  locateLayoutAt,
  updateUserLayoutAt,
} from "./nesting";
export type { ChainStep, HeldLayout, LocatedLayout } from "./nesting";
export { describeCatalog } from "./catalog";
export type {
  Catalog,
  CatalogAction,
  CatalogEvent,
  CatalogExtension,
  CatalogField,
  CatalogInput,
  CatalogLayoutEngine,
  CatalogPort,
  CatalogPredicate,
  CatalogWidget,
} from "./catalog";
export { aiInstructions } from "./ai-instructions";
export type { AiInstructionsInput, ViewOnScreen } from "./ai-instructions";
export { viewLayoutCells } from "./view-layouts";
export type { ViewLayouts, ViewLayoutsInput } from "./view-layouts";
export {
  exportPageFile,
  mergePageFiles,
  pageFile,
  pageFileModels,
  pageFileName,
  pageFolder,
  pageFromFolder,
  parsePageFile,
} from "./pages-file";
export type { MergedPages, PageFileInput } from "./pages-file";
export { importPageFile } from "./page-import";
export type { PageImport, PageImportInput } from "./page-import";
export {
  createMigrations,
  defineMigration,
  mapValue,
  pinDefault,
  remove,
  rename,
  renameAction,
  renameWidget,
  stampProblem,
  stamped,
  upgradeTrees,
} from "./migrations";
export type {
  Migration,
  Migrations,
  MigrationsOptions,
  SettingsStep,
  UpgradeInput,
  UpgradeOptions,
  Upgraded,
} from "./migrations";
export {
  actionsOf,
  collectPieces,
  defineAppearance,
  definePieces,
  definePredicate,
  defineWidgetPiece,
  only,
  registerPieces,
} from "./pieces";
export type {
  ActionPiece,
  CollectOptions,
  PieceList,
  PieceNames,
  PieceRegistries,
  TemplatePiece,
  WidgetPiece,
} from "./pieces";
export { cellProblemMessage, validateViewModels } from "./validate";
export type { ValidateInput, ValidationProblem, ValidationReport } from "./validate";
export { createEmitter } from "./emitter";
export { readableStore } from "./readable";
export { bindCellReactions, bindReactions, defaultReaction, sameReaction, withDefaultReactions } from "./reactions";
export { emitPageLoad } from "./page-events";
export { boundPaths, compatibleStorePaths, suggestedInputPaths } from "./paths";
export { errorText, issuesText, problemText } from "./messages";
export {
  holdsUserCellSettings,
  resetUserCellSettings,
  pageTemplates,
  putPageTemplate,
  putUserPageTemplate,
  putUserViewCells,
  removeUserCell,
  removeUserPageTemplate,
  renameUserPageTemplate,
  selectUserCellView,
  selectUserPageView,
  updatePageTemplate,
  updateRole,
  updateUserCellSettings,
  updateUserPageTemplate,
  updateWidgetTemplate,
} from "./trees";
