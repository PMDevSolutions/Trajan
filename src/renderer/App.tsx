import { useCallback, useEffect, useState } from 'react';
import { APP_NAME, type ScreenId } from '../shared/product';
import type { ProjectRef } from '../shared/types/project';
import { activeManifest, chosenProductId } from './active-product';
import { bridge } from './api/bridge';
import { ProductPicker } from './components/ProductPicker';
import { ProjectGate } from './components/ProjectGate';
import { SCREEN_PANELS } from './screen-panels';

// The shell is generic: the nav comes from the chosen toolkit's manifest, and SCREEN_PANELS
// maps each screen id to its panel. Until a toolkit is chosen there is only the picker.
const chooseProduct = (productId: string): Promise<void> => bridge().selectProduct(productId);

type View = ScreenId;

const VIEWS: { id: View; label: string }[] = activeManifest.screens.map((s) => ({
  id: s.id,
  label: s.navLabel,
}));

export function App() {
  return chosenProductId === null ? (
    <ProductPicker current={null} onChoose={chooseProduct} />
  ) : (
    <Shell productId={chosenProductId} />
  );
}

function Shell({ productId }: { productId: string }) {
  const [choosingToolkit, setChoosingToolkit] = useState(false);
  const [project, setProject] = useState<ProjectRef | null>(null);
  const [view, setView] = useState<View>(VIEWS[0]?.id ?? 'prereq');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    bridge()
      .getProject()
      .then(setProject)
      .catch(() => setProject(null))
      .finally(() => setLoading(false));
  }, []);

  const chooseProject = useCallback(() => {
    bridge()
      .selectProject()
      .then((ref) => setProject(ref))
      .catch(() => {});
  }, []);

  if (loading) {
    return <div className="app-loading">Loading…</div>;
  }

  const valid = project?.valid ?? false;
  const projectName =
    valid && project ? (project.root.split(/[\\/]/).pop() ?? project.root) : null;

  const Panel = SCREEN_PANELS[view];

  // The picker covers the shell instead of replacing it: the panel stays mounted, so a task
  // that is running keeps its output and its Cancel button when the user comes back.
  return (
    <>
      {choosingToolkit && (
        <ProductPicker
          current={productId}
          onChoose={chooseProduct}
          onCancel={() => setChoosingToolkit(false)}
        />
      )}
      <div className="app" hidden={choosingToolkit}>
        <nav className="sidebar">
          <div className="brand">{APP_NAME}</div>
          <div className="toolkit-info">
            <span>
              Toolkit: <strong className="toolkit-name">{activeManifest.displayName}</strong>
            </span>
            <button type="button" className="link-btn" onClick={() => setChoosingToolkit(true)}>
              Change…
            </button>
          </div>
          <ul className="nav">
            {VIEWS.map((v) => (
              <li
                key={v.id}
                className={`nav-item${view === v.id ? ' active' : ''}${valid ? '' : ' disabled'}`}
                onClick={() => valid && setView(v.id)}
              >
                {v.label}
              </li>
            ))}
          </ul>
          <div className="project-info">
            {valid && project ? (
              <>
                <span title={project.root}>Project: {projectName}</span>
                <button type="button" className="link-btn" onClick={chooseProject}>
                  Change…
                </button>
              </>
            ) : (
              <button type="button" className="link-btn" onClick={chooseProject}>
                Choose project…
              </button>
            )}
          </div>
        </nav>
        <main className="content" key={project?.root ?? 'none'}>
          {!valid ? (
            <ProjectGate
              productName={activeManifest.displayName}
              markers={activeManifest.project.markers}
              reason={project?.reason}
              onChoose={chooseProject}
            />
          ) : (
            <Panel />
          )}
        </main>
      </div>
    </>
  );
}
