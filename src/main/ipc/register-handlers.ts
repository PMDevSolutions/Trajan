import { BrowserWindow, dialog, ipcMain, shell, type OpenDialogOptions } from 'electron';
import { isAbsolute, relative, resolve } from 'node:path';
import { IPC } from '../../shared/ipc-channels';
import type { ProductManifest, ScreenId } from '../../shared/product/manifest';
import {
  PRODUCTS,
  getScreen,
  getStep,
  initModuleDir,
  isProductId,
  soleStep,
  supportsInitForm,
} from '../../shared/product';
import { stepVars } from '../../shared/product/step-inputs';
import type { DockerCommand, DockerService } from '../../shared/types/docker';
import type { InitInput, InitResult } from '../../shared/types/init';
import type { PipelineInput, PipelineResult } from '../../shared/types/pipeline';
import type { PrereqReport } from '../../shared/types/prerequisites';
import type { QaArtifacts } from '../../shared/types/qa';
import type { ProjectRef } from '../../shared/types/project';
import type { SiteCommand, WixSiteStatus } from '../../shared/types/site';
import type { TaskSnapshot } from '../../shared/types/task';
import type { TaskManager } from '../../core/task/task-manager';
import { ChildProcessRunner } from '../../core/process/process-runner';
import { CommandBuilder } from '../../core/shell/command-builder';
import { DefaultShellResolver } from '../../core/shell/shell-resolver';
import { collectOutput } from '../../core/process/collect';
import { buildCommandSpec } from '../../core/product/command-spec';
import { streamResultParser } from '../../core/product/parsers';
import { createPrereqRun } from '../../core/prerequisites/run-prerequisites';
import { createInitRun } from '../../core/init/run-init';
import { createPipelineRun } from '../../core/pipelines/pipeline-run';
import { parseComposePs } from '../../core/docker/docker-status';
import { listPlanDirs } from '../../core/project/list-plans';
import { listThemeDirs } from '../../core/project/list-themes';
import { validateRepoRoot } from '../../core/project/locate-root';
import { discoverQaArtifacts } from '../../core/qa/discover';
import { readImageDataUrl, readTextArtifact } from '../../core/fs/read-artifact';
import { readSiteStatus } from '../../core/wix/site-status';
import {
  requireProduct,
  switchRefusal,
  withProduct,
  withProject,
  type ProductContext,
} from '../product-selection';
import { updateSettings } from '../settings';
import { resolveRunnableStep } from './runnable-step';
import { siteVars } from './site-vars';
import type { TaskBridge } from './task-bridge';

export { resolveRunnableStep, siteVars };

/** Mutable holder so the user can switch the active project at runtime. */
export interface ProjectContext {
  current: ProjectRef;
}

export interface HandlerDeps {
  taskManager: TaskManager;
  project: ProjectContext;
  bridge: TaskBridge;
  /**
   * The toolkit in use, or none yet. Its manifest is the ONLY source of product-specific
   * knowledge, and every handler reads it live, so the user can change toolkit at run time.
   */
  product: ProductContext;
  /** The project to open for a toolkit: its remembered folder, or one found nearby. */
  resolveProject: (manifest: ProductManifest) => Promise<ProjectRef>;
}

/**
 * Wires the typed IPC surface to core. Every product specific — which script a step
 * runs, how its output is parsed, the project-detection copy — is read from the chosen
 * toolkit's manifest; this file is generic engine. Another toolkit is driven by choosing
 * it (productSelect below), not by editing this file.
 */
export function registerHandlers(deps: HandlerDeps): void {
  const runner = new ChildProcessRunner();
  const commands = new CommandBuilder(new DefaultShellResolver());
  const active = (): ProductManifest => requireProduct(deps.product);
  const root = (): string => deps.project.current.root;
  // Results keyed by task id, awaited by the matching get*Result handler.
  const prereqResults = new Map<string, Promise<PrereqReport>>();
  const initResults = new Map<string, Promise<InitResult>>();
  const pipelineResults = new Map<string, Promise<PipelineResult>>();

  // Open a native dialog parented to the active window (or window-less if none).
  const showOpen = (options: OpenDialogOptions) => {
    const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    return win ? dialog.showOpenDialog(win, options) : dialog.showOpenDialog(options);
  };

  // Synchronous on purpose: the preload asks once, before any renderer module loads.
  ipcMain.on(IPC.productGet, (event) => {
    event.returnValue = deps.product.current?.id ?? null;
  });

  ipcMain.handle(IPC.productSelect, async (event, productId: unknown): Promise<void> => {
    if (!isProductId(productId)) throw new Error('That is not a toolkit this app knows.');
    const refusal = switchRefusal(deps.taskManager.list());
    if (refusal) throw new Error(refusal);

    const next = PRODUCTS[productId];
    deps.product.current = next;
    deps.project.current = await deps.resolveProject(next);
    await updateSettings((settings) => withProduct(settings, productId));
    // The renderer reads its toolkit once, as it loads: start it again on the new one.
    event.sender.reload();
  });

  ipcMain.handle(IPC.projectGet, (): ProjectRef => deps.project.current);

  ipcMain.handle(IPC.projectSelect, async (): Promise<ProjectRef> => {
    const result = await showOpen({
      title: active().project.selectTitle,
      message: active().project.selectMessage,
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return deps.project.current;

    const ref = await validateRepoRoot(result.filePaths[0], active().project);
    if (ref.valid) {
      deps.project.current = ref;
      const { id } = active();
      await updateSettings((settings) => withProject(settings, id, ref.root));
    }
    return ref; // invalid refs carry a reason for the renderer to surface
  });

  ipcMain.handle(IPC.dialogDirectory, async (): Promise<string | null> => {
    const result = await showOpen({ properties: ['openDirectory'] });
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  ipcMain.handle(IPC.dialogFile, async (_event, extensions: string[]): Promise<string | null> => {
    const result = await showOpen({
      properties: ['openFile'],
      filters: [{ name: 'Supported files', extensions }],
    });
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  ipcMain.handle(IPC.prereqRun, async (): Promise<{ taskId: string }> => {
    const step = soleStep(active(), 'prereq');
    const spec = await buildCommandSpec(commands, root(), step.command);
    const prereq = createPrereqRun({ runner, spec, parse: streamResultParser(step.parser) });
    const task = deps.taskManager.create({
      kind: step.taskKind,
      run: prereq.run,
      // Exit 1 ("requirements missing") is a valid result, not a task failure.
      isSuccess: (result) => (step.successExitCodes ?? [0]).includes(result.code ?? -1),
    });
    deps.bridge.attach(task);
    prereqResults.set(task.id, prereq.result);
    task.start();
    return { taskId: task.id };
  });

  ipcMain.handle(IPC.prereqResult, async (_event, taskId: string): Promise<PrereqReport> => {
    const result = prereqResults.get(taskId);
    if (!result) throw new Error(`Unknown prereq task: ${taskId}`);
    return result;
  });

  ipcMain.handle(IPC.initRun, async (_event, input: InitInput): Promise<{ taskId: string }> => {
    if (!supportsInitForm(active())) {
      throw new Error(`The setup for ${active().displayName} cannot be run through the init form.`);
    }
    // createInitRun validates via resolveDefaults and throws on bad input — that
    // rejection surfaces to the renderer before any task is created.
    const init = await createInitRun({
      repoRoot: root(),
      moduleDir: initModuleDir(active()),
      input,
    });
    const task = deps.taskManager.create({ kind: soleStep(active(), 'wizard').taskKind, run: init.run });
    deps.bridge.attach(task);
    initResults.set(task.id, init.result);
    task.start();
    return { taskId: task.id };
  });

  ipcMain.handle(IPC.initResult, async (_event, taskId: string): Promise<InitResult> => {
    const result = initResults.get(taskId);
    if (!result) throw new Error(`Unknown init task: ${taskId}`);
    return result;
  });

  ipcMain.handle(
    IPC.stepRun,
    async (
      _event,
      screenId: ScreenId,
      stepId: string,
      vars?: Record<string, string>,
    ): Promise<{ taskId: string }> => {
      const step = resolveRunnableStep(active(), screenId, stepId);
      const spec = await buildCommandSpec(commands, root(), step.command, stepVars(step, vars ?? {}));
      const task = deps.taskManager.create({
        kind: step.taskKind,
        run: (onEvent) => runner.run(spec, onEvent),
        isSuccess: (result) => (step.successExitCodes ?? [0]).includes(result.code ?? -1),
      });
      deps.bridge.attach(task);
      task.start();
      return { taskId: task.id };
    },
  );

  ipcMain.handle(
    IPC.dockerRun,
    async (_event, command: DockerCommand, arg?: string): Promise<{ taskId: string }> => {
      const step = getStep(getScreen(active(), 'docker'), command);
      const spec = await buildCommandSpec(commands, root(), step.command, arg !== undefined ? { theme: arg } : {});
      const task = deps.taskManager.create({
        kind: step.taskKind,
        run: (onEvent) => runner.run(spec, onEvent),
      });
      deps.bridge.attach(task);
      task.start();
      return { taskId: task.id };
    },
  );

  ipcMain.handle(IPC.dockerStatus, async (): Promise<DockerService[]> => {
    const spec = await commands.dockerCompose(['ps', '--format', 'json'], root());
    const { stdout } = await collectOutput(runner, spec);
    return parseComposePs(stdout);
  });

  ipcMain.handle(IPC.listThemes, (): Promise<string[]> => listThemeDirs(root()));

  ipcMain.handle(
    IPC.siteRun,
    async (_event, command: SiteCommand, arg?: string): Promise<{ taskId: string }> => {
      const step = getStep(getScreen(active(), 'site'), command);
      const spec = await buildCommandSpec(commands, root(), step.command, siteVars(command, arg));
      const task = deps.taskManager.create({
        kind: step.taskKind,
        run: (onEvent) => runner.run(spec, onEvent),
      });
      deps.bridge.attach(task);
      task.start();
      return { taskId: task.id };
    },
  );

  ipcMain.handle(IPC.siteStatus, (): Promise<WixSiteStatus> => readSiteStatus(root()));

  ipcMain.handle(IPC.listPlans, (): Promise<string[]> => listPlanDirs(root()));

  ipcMain.handle(IPC.pipelineRun, async (_event, input: PipelineInput): Promise<{ taskId: string }> => {
    const step = getStep(getScreen(active(), 'pipeline'), input.kind);
    const pipeline = await createPipelineRun({
      repoRoot: root(),
      manifest: active(),
      input,
      runner,
      commands,
    });
    const task = deps.taskManager.create({ kind: step.taskKind, run: pipeline.run });
    deps.bridge.attach(task);
    pipelineResults.set(task.id, pipeline.result);
    task.start();
    return { taskId: task.id };
  });

  ipcMain.handle(IPC.pipelineResult, async (_event, taskId: string): Promise<PipelineResult> => {
    const result = pipelineResults.get(taskId);
    if (!result) throw new Error(`Unknown pipeline task: ${taskId}`);
    return result;
  });

  ipcMain.handle(
    IPC.qaArtifacts,
    (): Promise<QaArtifacts> => discoverQaArtifacts(root(), getScreen(active(), 'qa').extras),
  );

  ipcMain.handle(IPC.qaImage, (_event, relPath: string): Promise<string | null> =>
    readImageDataUrl(root(), relPath),
  );

  ipcMain.handle(IPC.qaText, (_event, relPath: string): Promise<string | null> =>
    readTextArtifact(root(), relPath),
  );

  ipcMain.handle(IPC.openExternal, async (_event, url: string): Promise<void> => {
    if (/^https?:\/\//i.test(url)) await shell.openExternal(url);
  });

  ipcMain.handle(IPC.openPath, async (_event, relPath: string): Promise<string> => {
    // Open a project-relative doc; refuse traversal and non-text targets.
    const target = resolve(root(), relPath);
    const rel = relative(root(), target).replace(/\\/g, '/');
    if (rel === '' || rel.startsWith('../') || isAbsolute(rel) || !/\.(md|txt)$/i.test(rel)) {
      return 'Path not allowed';
    }
    return shell.openPath(target);
  });

  ipcMain.handle(IPC.taskSnapshot, (_event, taskId: string): TaskSnapshot | null =>
    deps.taskManager.snapshot(taskId),
  );

  ipcMain.handle(IPC.taskCancel, (_event, taskId: string): void => {
    deps.taskManager.cancel(taskId);
  });
}
