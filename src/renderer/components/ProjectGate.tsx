import { Fragment } from 'react';
import { APP_NAME } from '../../shared/product';

export function ProjectGate({
  productName,
  markers,
  reason,
  onChoose,
}: {
  productName: string;
  /** The files that make a folder this toolkit's project (the manifest's project.markers). */
  markers: readonly string[];
  reason?: string;
  onChoose: () => void;
}) {
  return (
    <div className="gate">
      <div className="gate-card">
        <h1>Open a {productName} project</h1>
        <p>
          Point {APP_NAME} at your project folder: the directory that contains{' '}
          {markers.map((marker, i) => (
            <Fragment key={marker}>
              {i > 0 && (i === markers.length - 1 ? ' and ' : ', ')}
              <code>{marker}</code>
            </Fragment>
          ))}
          . The app reads and writes that folder, so it must be a real {productName} checkout.
        </p>
        {reason && (
          <div className="banner banner-warn">
            <span>{reason}</span>
          </div>
        )}
        <button type="button" onClick={onChoose}>
          Choose folder…
        </button>
      </div>
    </div>
  );
}
